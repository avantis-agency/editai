// First command after installing the squad: repairs the binary files, prepares the local
// transcriber and ends with the doctor. Bun only.
//   bun lib/edit-engine/cli.ts setup [--no-transcriber] [--no-model]
// 1. Binary files: every file of assets/checksums.json that is missing or has another sha256
//    (squads add 0.3.x saves binaries as text) comes back first from the pack's own public
//    repository at the tag of this version (config/setup.json `pack`), else from its public source, pinned and
//    checked by sha256 (config/setup.json, config/library.json), and is written as bytes. Kit
//    music comes back as the original track, into the library cache; the generated files
//    (synthesized effects, placeholder screen) are drawn again by ffmpeg. Idempotent: when
//    everything matches, nothing is downloaded.
// 2. Local transcriber (captions, style meter, B-roll cards, measured cut): checks it, or
//    installs the pinned version where it always lives, plus its speech model. It never installs
//    system programs and never changes system settings: when Python, ffmpeg, uv or git is
//    missing, or Developer Mode is off on Windows, it says how to fix it and stops there.
// 3. Runs the doctor and prints a summary (PT-BR, then EN).
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, chmodSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { checkBinaries, kitTrack, originalOk, readChecksums, sha256File, writeChecksum } from "./binaries.ts";
import { doctor, FFMPEG_FIX, printDoctor } from "./doctor.ts";
import { editonnyStatus, PINNED_VERSION } from "./editonny.ts";
import { cacheDir, libraryConfig, pullLibrary, sfxIndex, trackFile } from "./library.ts";
import { run } from "./measure.ts";
import { placeholderScreen } from "./placeholder.ts";
import { synthAll } from "./sfx-synth.ts";
import { SQUAD_ROOT } from "./spec.ts";

interface FontSource { source: string; url: string; sha256: string; archive_sha256?: string; entry?: string }
interface SetupConfig { pack?: { source: string; raw_base: string }; fonts: Record<string, FontSource>; generated: Record<string, "sfx-synth" | "placeholder-screen">; transcriber: { version: string; repo: string; commit: string; model: string; model_size: string } }

const config = (): SetupConfig => JSON.parse(readFileSync(join(SQUAD_ROOT, "config", "setup.json"), "utf8"));

/** The installed version, read from squad.yaml (the tag of the pack's public repository is v<version>). */
function packVersion(): string | null {
  try { return readFileSync(join(SQUAD_ROOT, "squad.yaml"), "utf8").match(/^version:\s*["']?([0-9][0-9A-Za-z.+-]*)/m)?.[1] ?? null; } catch { return null; }
}
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

async function download(url: string): Promise<Uint8Array> {
  const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
  return new Uint8Array(await r.arrayBuffer());
}

/** Writes bytes as bytes (never through a string), through a .part file. */
function writeBinary(dest: string, body: Uint8Array): void {
  mkdirSync(dirname(dest), { recursive: true });
  const tmp = `${dest}.part`;
  writeFileSync(tmp, body);
  rmSync(dest, { force: true });
  renameSync(tmp, dest);
}

/** One file of a .zip (stored or deflated), read through the central directory. */
function unzipEntry(zip: Uint8Array, name: string): Uint8Array {
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("zip sem diretório central");
  let p = dv.getUint32(eocd + 16, true);
  const n = dv.getUint16(eocd + 10, true), dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("zip com diretório central inválido");
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), local = dv.getUint32(p + 42, true);
    if (dec.decode(zip.subarray(p + 46, p + 46 + nl)) === name) {
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const data = zip.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return new Uint8Array(inflateRawSync(data));
      throw new Error(`zip: método ${method} não suportado`);
    }
    p += 46 + nl + el + cl;
  }
  throw new Error(`${name} não está no zip`);
}

export interface RepairResult { checked: number; broken: string[]; repaired: { file: string; how: string }[]; adopted: string[]; failed: { file: string; reason: string }[]; downloads: number }

export async function repairBinaries(): Promise<RepairResult> {
  const before = checkBinaries();
  const res: RepairResult = { checked: before.total, broken: before.broken, repaired: [], adopted: [], failed: [], downloads: 0 };
  if (before.missingSums) { res.failed.push({ file: "assets/checksums.json", reason: "ausente: reinstale o squad" }); return res; }
  if (!before.broken.length) return res;
  const cfg = config(), lib = libraryConfig(), si = sfxIndex(), sums = readChecksums()!.files;
  const effects = Object.values(si?.effects ?? {});
  const generated: string[] = [];
  /** After a repair: when the source's bytes differ from the release, the source wins and checksums.json follows it. */
  const settle = (file: string, how: string) => {
    const got = sha256File(join(SQUAD_ROOT, file));
    if (got !== sums[file]) { writeChecksum(file, got); res.adopted.push(file); }
    res.repaired.push({ file, how });
  };
  // first source: the exact bytes of this version in the pack's own public repository (one request
  // per file, written only when the sha256 matches checksums.json); what it cannot serve falls
  // through to the per-file sources below
  const version = packVersion();
  const packBase = cfg.pack && version ? cfg.pack.raw_base.replace("{version}", version) : null;
  for (const file of before.broken) {
    const dest = join(SQUAD_ROOT, file);
    if (packBase) {
      try {
        const body = await download(`${packBase}/${file.split("/").map(encodeURIComponent).join("/")}`);
        res.downloads++;
        if (sha(body) === sums[file]) {
          writeBinary(dest, body);
          res.repaired.push({ file, how: `baixado do repositório público do EditAi (v${version})` });
          continue;
        }
      } catch { /* offline, tag missing or file moved: the per-file sources below */ }
    }
    try {
      const font = cfg.fonts[file];
      const kit = kitTrack(file);
      const fx = effects.find((e) => `assets/sfx/${e.file}` === file);
      if (cfg.generated[file]) { generated.push(file); continue; }
      if (font) {
        const body = await download(font.url);
        res.downloads++;
        let bytes = body;
        if (font.entry) {
          if (font.archive_sha256 && sha(body) !== font.archive_sha256) throw new Error(`o arquivo baixado de ${font.url} tem outro sha256; nada foi gravado`);
          bytes = unzipEntry(body, font.entry);
        }
        if (sha(bytes) !== font.sha256) throw new Error(`a fonte baixada tem outro sha256 (${sha(bytes).slice(0, 12)}…); nada foi gravado`);
        writeBinary(dest, bytes);
        settle(file, `fonte baixada de ${font.source.split(",")[0]}`);
      } else if (fx) {
        if (!lib) throw new Error("config/library.json ausente");
        const body = await download(`${lib.source.raw_base}/${(lib.source as any).sfx_dir}/${fx.file}`);
        res.downloads++;
        if (sha(body) !== fx.sha256) throw new Error(`o efeito baixado tem outro sha256 (${sha(body).slice(0, 12)}…); nada foi gravado`);
        writeBinary(dest, body);
        settle(file, "efeito baixado da biblioteca de efeitos (CC0)");
      } else if (kit) {
        // the kit transcode is not served anywhere: the original track comes back into the cache and replaces it
        const cached = trackFile(kit.track);
        if (cached && cached.where === "cache") rmSync(cached.path, { force: true }); // a cached original with another sha256
        const r = await pullLibrary({ music: true, sfx: false, only: [kit.id] });
        res.downloads += r.done.length;
        if (r.failed.length) throw new Error(r.failed.map((f) => f.reason).join("; "));
        if (!originalOk(kit.track)) throw new Error("a música original não chegou inteira");
        rmSync(dest, { force: true }); // the damaged transcode: the original in the cache is used instead
        res.repaired.push({ file, how: `música original baixada para ${cacheDir()} (CC0), no lugar da versão do kit` });
      } else {
        throw new Error("sem fonte pública conhecida: reinstale o squad");
      }
    } catch (e) {
      rmSync(`${dest}.part`, { force: true });
      res.failed.push({ file, reason: (e as Error).message });
    }
  }
  // generated files last: the placeholder screen is drawn with Inter, repaired above if needed
  for (const file of generated) {
    try {
      if (cfg.generated[file] === "sfx-synth") synthAll(dirname(join(SQUAD_ROOT, file)), [file.split("/").pop()!]);
      else placeholderScreen(join(SQUAD_ROOT, file));
      settle(file, "gerado de novo pelo ffmpeg nesta máquina");
    } catch (e) {
      res.failed.push({ file, reason: (e as Error).message });
    }
  }
  return res;
}

// ---------------------------------------------------------------- local transcriber

const FIX = {
  python: { win32: "instale o Python 3.12 de python.org (marque \"Add python.exe to PATH\") e abra outro terminal", darwin: "brew install python@3.12", linux: "sudo apt install -y python3 python3-venv" },
  uv: { win32: "winget install astral-sh.uv  e abra outro terminal", darwin: "brew install uv", linux: "curl -LsSf https://astral.sh/uv/install.sh | sh" },
  git: { win32: "winget install Git.Git  e abra outro terminal", darwin: "xcode-select --install  (ou brew install git)", linux: "sudo apt install -y git" },
} as Record<string, Record<string, string>>;
const fixFor = (what: string) => FIX[what][process.platform] ?? FIX[what].linux;

/** A Python 3.8+ on PATH to run the installer (uv picks the Python of the transcriber itself); the Microsoft Store shortcut does not count. */
function findPython(): { cmd: string[]; version: string } | null {
  const cands = process.platform === "win32" ? [["python"], ["py", "-3"]] : [["python3"], ["python"]];
  for (const c of cands) {
    let r: { code: number; out: string; err: string };
    try { r = run([...c, "--version"]); } catch { continue; }
    const m = `${r.out}${r.err}`.match(/Python (3)\.(\d+)\.\d+/);
    if (r.code === 0 && m && Number(m[2]) >= 8) return { cmd: c, version: m[0] };
  }
  return null;
}
const has = (cmd: string[]) => { try { return run(cmd).code === 0; } catch { return false; } };

export function developerMode(): boolean {
  const r = run(["reg", "query", "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\AppModelUnlock", "/v", "AllowDevelopmentWithoutDevLicense"]);
  return r.code === 0 && /0x1\b/.test(r.out);
}

function removeTree(dir: string): void {
  try { rmSync(dir, { recursive: true, force: true }); return; } catch { /* read-only git objects on Windows */ }
  const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else chmodSync(p, 0o666); } };
  try { walk(dir); rmSync(dir, { recursive: true, force: true }); } catch { /* a temp folder left behind is harmless */ }
}

const pyEnv = { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1" };

/** The speech model in the local cache; downloads it once when `fetch` is true. */
function speechModel(python: string, model: string, fetch: boolean): boolean {
  const code = `import sys
offline = sys.argv[1] == "1"
try:
    import mlx_whisper  # Apple silicon
    from huggingface_hub import snapshot_download
    snapshot_download("mlx-community/whisper-${model}", local_files_only=offline)
except ImportError:
    from faster_whisper import download_model
    download_model("${model}", local_files_only=offline)
print("ok")`;
  const go = (offline: boolean) => Bun.spawnSync([python, "-B", "-c", code, offline ? "1" : "0"], {
    stdout: "pipe", stderr: offline ? "pipe" : "inherit", env: { ...pyEnv, ...(offline ? { HF_HUB_OFFLINE: "1" } : {}) } }).exitCode === 0;
  if (go(true)) return true;
  return fetch ? go(false) : false;
}

export interface TranscriberResult { state: "pronto" | "instalado" | "bloqueado" | "pulado"; lines: string[] }

export function setupTranscriber(o: { model: boolean }): TranscriberResult {
  const cfg = config().transcriber, os = process.platform, lines: string[] = [];
  let st = editonnyStatus();
  let installed = false;
  if (!st.usable) {
    const missing: string[] = [];
    const py = findPython();
    if (!py) missing.push(`Python 3: ${fixFor("python")}`);
    if (!has(["ffmpeg", "-hide_banner", "-version"])) missing.push(`ffmpeg: ${FFMPEG_FIX[os] ?? FFMPEG_FIX.linux}`);
    if (!has(["uv", "--version"])) missing.push(`uv (gerenciador do Python do transcritor): ${fixFor("uv")}`);
    if (!has(["git", "--version"])) missing.push(`git: ${fixFor("git")}`);
    if (os === "win32" && !developerMode())
      missing.push("Modo de Desenvolvedor do Windows (o instalador cria atalhos que o Windows só permite com ele): Configurações > Privacidade e segurança > Para desenvolvedores > Modo de Desenvolvedor: Ativado. Feche e abra o terminal");
    if (missing.length) {
      lines.push("transcritor local: falta preparar a máquina. Nada foi instalado; resolva e rode o setup de novo:");
      for (const m of missing) lines.push(`  - ${m}`);
      return { state: "bloqueado", lines };
    }
    lines.push(`transcritor local: instalando a versão ${cfg.version} (fixada)${st.version ? `; a ${st.version} atual fica guardada numa pasta de backup` : ""}`);
    const tmp = mkdtempSync(join(tmpdir(), "editai-setup-"));
    try {
      const git = (args: string[]) => { const r = run(["git", "-c", "advice.detachedHead=false", ...args], tmp); if (r.code !== 0) throw new Error(`git ${args[0]}: ${r.err.trim().split("\n").pop()}`); return r.out.trim(); };
      git(["init", "-q"]);
      git(["fetch", "-q", "--depth", "1", cfg.repo, cfg.commit]);
      git(["checkout", "-q", "FETCH_HEAD"]);
      if (git(["rev-parse", "HEAD"]) !== cfg.commit) throw new Error("o código baixado não é o da versão fixada");
      const p = Bun.spawnSync([...py!.cmd, "install.py"], { cwd: tmp, stdout: "pipe", stderr: "pipe", env: pyEnv });
      if (p.exitCode !== 0) throw new Error(`o instalador parou: ${(p.stderr.toString() || p.stdout.toString()).trim().split("\n").slice(-2).join(" | ")}`);
      installed = true;
    } catch (e) {
      lines.push(`transcritor local: não instalou (${(e as Error).message})`);
      return { state: "bloqueado", lines };
    } finally {
      removeTree(tmp);
    }
    st = editonnyStatus();
    if (!st.usable) { lines.push(`transcritor local: instalado, mas ainda indisponível (${st.reason})`); return { state: "bloqueado", lines }; }
  }
  if (!o.model) {
    lines.push(`transcritor local: ${installed ? "instalado" : "pronto"} (versão ${st.version ?? PINNED_VERSION}); o modelo de fala não foi conferido (--no-model)`);
  } else {
    const cached = speechModel(st.python!, cfg.model, false);
    if (!cached) lines.push(`transcritor local: baixando o modelo de fala (${cfg.model_size}, só na primeira vez)...`);
    if (!cached && !speechModel(st.python!, cfg.model, true)) {
      lines.push("transcritor local: o modelo de fala não baixou (internet?). Rode o setup de novo");
      return { state: "bloqueado", lines };
    }
    lines.push(`transcritor local: ${installed ? "instalado" : "pronto"} (versão ${st.version ?? PINNED_VERSION}, modelo de fala no cache local), funciona offline`);
  }
  if (os === "win32" && process.env.PYTHONUTF8 !== "1")
    lines.push("  aviso: PYTHONUTF8 não está em 1. O EditAi liga a variável nas chamadas dele; para comandos Python rodados à mão, rode uma vez  setx PYTHONUTF8 1  e abra outro terminal");
  return { state: installed ? "instalado" : "pronto", lines };
}

// ---------------------------------------------------------------- setup

export async function setup(o: { transcriber: boolean; model: boolean }): Promise<number> {
  console.log("EditAi setup\n");
  console.log("1/3 arquivos binários (fontes, músicas e efeitos do kit, imagens)");
  const r = await repairBinaries();
  if (!r.broken.length && !r.failed.length) console.log(`  ok: os ${r.checked} arquivos conferem com assets/checksums.json; nada a baixar`);
  for (const x of r.repaired) console.log(`  reparado ${x.file}: ${x.how}${r.adopted.includes(x.file) ? " (checksums.json atualizado com o arquivo da fonte)" : ""}`);
  for (const f of r.failed) console.log(`  ERRO     ${f.file}: ${f.reason}`);

  console.log("\n2/3 transcritor local (legendas automáticas, medidor de estilo, cards de B-roll, corte medido)");
  const t: TranscriberResult = o.transcriber ? setupTranscriber({ model: o.model }) : { state: "pulado", lines: ["transcritor local: pulado (--no-transcriber)"] };
  for (const l of t.lines) console.log(`  ${l}`);

  console.log("\n3/3 doctor");
  const d = await doctor();
  console.log(printDoctor(d).split("\n").map((l) => `  ${l}`).join("\n"));

  const pt = {
    bin: r.failed.length ? `${r.failed.length} arquivo(s) sem reparo` : r.repaired.length ? `${r.repaired.length} arquivo(s) reparado(s), ${r.downloads} download(s)` : "íntegros, nada baixado",
    tr: { pronto: "pronto", instalado: "instalado agora", bloqueado: "falta preparar a máquina (veja o passo 2)", pulado: "pulado" }[t.state],
  };
  const en = {
    bin: r.failed.length ? `${r.failed.length} file(s) not repaired` : r.repaired.length ? `${r.repaired.length} file(s) repaired, ${r.downloads} download(s)` : "intact, nothing downloaded",
    tr: { pronto: "ready", instalado: "installed now", bloqueado: "the machine needs a step first (see step 2)", pulado: "skipped" }[t.state],
  };
  console.log(`\nResumo
  arquivos binários: ${pt.bin}
  transcritor local: ${pt.tr}
  doctor: ${d.ok ? "tudo o que é obrigatório está presente" : "falta algo obrigatório (veja FALTA acima)"}
  ${d.ok ? "próximo passo: nrv activate editai, depois peça a edição no chat" : "resolva o que está como FALTA e rode o setup de novo"}

Summary
  binary files: ${en.bin}
  local transcriber: ${en.tr}
  doctor: ${d.ok ? "every required item is present" : "a required item is missing (see FALTA above)"}
  ${d.ok ? "next: nrv activate editai, then ask for the edit in the chat" : "fix the FALTA items and run setup again"}`);
  if (!d.ok || r.failed.length) return 1;
  return t.state === "bloqueado" ? 3 : 0;
}
