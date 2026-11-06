// Checks what this squad needs on this machine and says how to fix what is missing.
//   bun lib/edit-engine/cli.ts doctor            exit 0 when every required item is present
// Required: Bun, ffmpeg + ffprobe with libass and the filters the engine uses, the
// fonts, the binary files intact (assets/checksums.json), the starter kit covering every
// music mood and sound-effect role, the license files, the templates. Optional (reported,
// never a failure): the rest of the library (library pull), the local transcriber, the B-roll cards (transcriber
// version, helpers, face position; on Windows: Developer Mode, python vs python3, PYTHONUTF8) and the Concat API.
// A damaged binary file or a missing transcriber points to `cli.ts setup`, which repairs and installs them.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { effectFile, musicIndex, pickSfx, sfxIndex, trackFile, MUSIC_DIR, SFX_DIR } from "./library.ts";
import { run } from "./measure.ts";
import { SQUAD_ROOT } from "./spec.ts";
import { editonnyEngine } from "./transcribe.ts";
import { editonnyStatus, PINNED_VERSION } from "./editonny.ts";
import { checkBinaries } from "./binaries.ts";
import { loadNiches } from "./briefing.ts";

interface Item { name: string; ok: boolean; required: boolean; detail: string; fix?: string }

const FILTERS = ["ass", "drawtext", "zoompan", "loudnorm", "bbox", "ebur128", "sidechaincompress", "amix", "alimiter", "showwavespic", "blackframe", "tile", "drawbox", "tpad", "overlay"];
export const FFMPEG_FIX = {
  win32: "winget install Gyan.FFmpeg  (or: choco install ffmpeg -y); reopen the terminal",
  darwin: "brew install ffmpeg  (check libass: ffmpeg -filters | grep ' ass '; if missing use a full build, e.g. brew tap homebrew-ffmpeg/ffmpeg && brew install homebrew-ffmpeg/ffmpeg/ffmpeg)",
  linux: "sudo apt install -y ffmpeg  (Debian/Ubuntu builds include libass)",
} as Record<string, string>;

async function concatApi(port: number): Promise<boolean> {
  try {
    const s = await Bun.connect({ hostname: "127.0.0.1", port, socket: { data() {}, error() {} } });
    s.end();
    return true;
  } catch { return false; }
}

export async function doctor(): Promise<{ items: Item[]; ok: boolean }> {
  const items: Item[] = [];
  const add = (i: Item) => items.push(i);
  const os = process.platform;

  add({ name: "bun", ok: true, required: true, detail: `Bun ${Bun.version}` });

  const ff = run(["ffmpeg", "-hide_banner", "-version"]);
  const ffok = ff.code === 0;
  add({ name: "ffmpeg", ok: ffok, required: true, detail: ffok ? ff.out.split("\n")[0].slice(0, 90) : "not found on PATH", fix: FFMPEG_FIX[os] ?? FFMPEG_FIX.linux });
  const fp = run(["ffprobe", "-hide_banner", "-version"]);
  add({ name: "ffprobe", ok: fp.code === 0, required: true, detail: fp.code === 0 ? "present" : "not found on PATH (comes with ffmpeg)", fix: FFMPEG_FIX[os] ?? FFMPEG_FIX.linux });
  if (ffok) {
    const list = run(["ffmpeg", "-hide_banner", "-filters"]).out;
    const missing = FILTERS.filter((f) => !new RegExp(`\\s${f}\\s`).test(list));
    add({ name: "ffmpeg filters", ok: missing.length === 0, required: true,
      detail: missing.length ? `missing: ${missing.join(", ")}${missing.includes("ass") ? " (ass = libass, needed for every text)" : ""}` : `${FILTERS.length} filters present, libass included`,
      fix: "install an ffmpeg build with libass and freetype: " + (FFMPEG_FIX[os] ?? FFMPEG_FIX.linux) });
  }

  const fonts = ["Anton-Regular.ttf", "Inter-Bold.ttf", "OFL-Anton.txt", "LICENSE-Inter.txt"].filter((f) => !existsSync(join(SQUAD_ROOT, "assets", "fonts", f)));
  add({ name: "fonts", ok: fonts.length === 0, required: true, detail: fonts.length ? `missing in assets/fonts: ${fonts.join(", ")}` : "Anton and Inter with their OFL licenses", fix: "reinstall the squad (nrv activate editai)" });

  const bin = checkBinaries();
  const broken = bin.broken;
  add({ name: "binary files", ok: !bin.missingSums && broken.length === 0, required: true,
    detail: bin.missingSums ? "assets/checksums.json missing" : broken.length ? `${broken.length} differ from the release or are missing: ${broken.slice(0, 4).join(", ")}${broken.length > 4 ? ", ..." : ""}` : `${bin.total} fonts, audio and images match assets/checksums.json${bin.replaced.length ? ` (${bin.replaced.length} kit track(s) replaced by the original in the cache)` : ""}`,
    fix: "bun lib/edit-engine/cli.ts setup  (baixa de novo, da fonte pública, cada arquivo estragado ou ausente; squads add 0.3.x grava binários como texto)" });

  const mi = musicIndex();
  const tracks = mi ? Object.values(mi.tracks) : [];
  const where = tracks.map((t) => trackFile(t)?.where);
  const uncovered = mi ? Object.entries(mi.moods).filter(([, ids]) => !ids.some((i) => trackFile(mi.tracks[i]))).map(([m]) => m) : [];
  const originals = where.filter((w) => w === "squad" || w === "cache").length, kit = where.filter((w) => w === "kit").length;
  add({ name: "music library", ok: !!mi && uncovered.length === 0 && existsSync(join(MUSIC_DIR, "LICENSES.md")) && existsSync(join(MUSIC_DIR, "CREDITS.md")), required: true,
    detail: mi ? `${originals + kit} of ${tracks.length} CC0 tracks available (${kit} starter kit AAC 96 kbps, ${originals} original), ${uncovered.length ? `moods without a track: ${uncovered.join(", ")}` : `all ${Object.keys(mi.moods).length} moods covered`}${originals < tracks.length ? `; library pull --music brings the ${tracks.length - originals} original(s) missing` : ""}` : "assets/music/index.json missing",
    fix: "reinstall the squad, or bun lib/edit-engine/cli.ts library pull --music; a spec can always use its own music file with audio.music.path" });
  const si = sfxIndex();
  const effects = si ? Object.values(si.effects) : [];
  const sHere = effects.filter((e) => effectFile(e)).length;
  const synth = ["whoosh-synth.wav", "hit-synth.wav", "riser-synth.wav"].filter((f) => !existsSync(join(SFX_DIR, f)));
  const roles = si ? Object.keys(si.roles).filter((r) => !pickSfx(r)) : [];
  add({ name: "sound effects", ok: !!si && roles.length === 0 && synth.length === 0 && existsSync(join(SFX_DIR, "LICENSES.md")) && existsSync(join(SFX_DIR, "CREDITS.md")), required: true,
    detail: si ? `${sHere} of ${effects.length} CC0 effects available, roles ${roles.length ? `unresolved: ${roles.join(", ")}` : "whoosh, hit and riser resolved"}, synthesized fallbacks ${synth.length ? `missing ${synth.join(", ")}` : "present"}${sHere < effects.length ? `; library pull --sfx brings the other ${effects.length - sHere}` : ""}` : "assets/sfx/index.json missing",
    fix: synth.length ? "bun lib/edit-engine/cli.ts sfx-synth" : "reinstall the squad, or bun lib/edit-engine/cli.ts library pull --sfx" });

  const tdir = join(SQUAD_ROOT, "templates", "edit");
  const bad: string[] = [];
  for (const f of readdirSync(tdir).filter((x) => x.endsWith(".json"))) { try { JSON.parse(readFileSync(join(tdir, f), "utf8")); } catch { bad.push(f); } }
  add({ name: "templates", ok: bad.length === 0, required: true, detail: bad.length ? `unreadable: ${bad.join(", ")}` : "text-only, pov-app-screen, this-vs-that, talking-head-captions, talking-head-broll", fix: "reinstall the squad" });

  const SETUP = "bun lib/edit-engine/cli.ts setup  (instala ou confere o transcritor local; sem mudar configuração do sistema)";
  const eng = editonnyEngine();
  add({ name: "transcriber (optional)", ok: !!eng, required: false,
    detail: eng ? "local transcriber found: cli.ts transcribe works offline" : "local transcriber not installed: talking-head captions need word timings from another transcriber",
    fix: SETUP });
  const measureOk = !!eng && existsSync(join(eng, "helpers", "measure_reference.py"));
  add({ name: "reference style meter (optional)", ok: measureOk, required: false,
    detail: measureOk ? "style meter found: cli.ts style-extract measures pace, text, sound, palette and framing" : "style meter not found: cli.ts style-extract measures cuts and loudness only (ffmpeg)",
    fix: SETUP });
  // B-roll (2.1.0): the transcriber version, its card helpers and, on Windows, what the install needs
  const st = editonnyStatus();
  const win = os === "win32";
  add({ name: "transcriber version (optional)", ok: !!st.engine && (!win || !st.version || st.version === PINNED_VERSION), required: false,
    detail: !st.engine ? "transcritor local não instalado" : `transcritor local ${st.version ?? "(sem VERSION)"}${win ? `; no Windows o EditAi fica na ${PINNED_VERSION}, porque a versão seguinte quebra a transcrição` : ""}`,
    fix: win && st.version && st.version !== PINNED_VERSION
      ? `bun lib/edit-engine/cli.ts setup  (volta para a ${PINNED_VERSION} e guarda a atual numa pasta de backup; veja references/windows-transcritor.md)`
      : SETUP });
  const cards = st.usable && st.helpers.suggest_visuals && st.helpers.render_visuals;
  add({ name: "B-roll cards (optional)", ok: !!cards, required: false,
    detail: cards ? `transcritor local ${st.version}: broll-suggest acha os momentos e broll-render desenha os cards, offline` : `B-roll de cards: indisponível (${st.reason || "o transcritor local não tem os desenhos de cards"}). O B-roll usa só a mídia da pasta <projeto>/editai/broll/, casada por palavra`,
    fix: SETUP });
  add({ name: "B-roll face position (optional)", ok: st.usable && st.helpers.face_layout, required: false,
    detail: st.usable && st.helpers.face_layout ? "face_layout.py (YuNet) mede olhos e boca de cada take" : "sem face_layout.py: o B-roll usa as protect_regions do spec para fugir do rosto",
    fix: "bun lib/edit-engine/cli.ts setup, ou declare protect_regions (olhos e boca) no spec" });
  // measured cut, denoise and reframe (2.2.0): the transcriber helpers cli.ts cut and the reframe call
  const cutHelpers = ["transcribe_batch", "pack_transcripts", "assemble_cut", "waveform_cut", "precise_edges", "render_cut", "verify_cut", "audit_cut", "align_words", "noise_check", "denoise"];
  const missingCut = st.engine ? cutHelpers.filter((h) => !existsSync(join(st.engine!, "helpers", `${h}.py`))) : cutHelpers;
  add({ name: "measured cut (optional)", ok: st.usable && !missingCut.length, required: false,
    detail: st.usable && !missingCut.length ? "cli.ts cut: rascunho, bordas pela forma de onda, verify_cut, audit_cut, align_words, diagnóstico de ruído e denoise, offline" : `corte medido indisponível (${st.reason || `faltam ${missingCut.join(", ")}`}): os takes ficam a cargo do agente; o QA de silêncio e o SRT continuam`,
    fix: SETUP });
  const tf = !!st.engine && existsSync(join(st.engine, "helpers", "track_faces.py"));
  add({ name: "reframe following the face (optional)", ok: st.usable && tf, required: false,
    detail: st.usable && tf ? "reframe follow-face: track_faces.py mede o rosto 10 vezes por segundo" : "sem track_faces.py: o reframe usa o corte central e o QA avisa que o rosto não foi medido",
    fix: SETUP });
  if (win) {
    const dev = run(["reg", "query", "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\AppModelUnlock", "/v", "AllowDevelopmentWithoutDevLicense"]);
    add({ name: "Windows: Modo de Desenvolvedor (optional)", ok: dev.code === 0 && /0x1\b/.test(dev.out), required: false,
      detail: dev.code === 0 && /0x1\b/.test(dev.out) ? "ligado: o setup consegue instalar o transcritor local" : "desligado: o instalador do transcritor local cria links simbólicos, e o Windows só deixa com o modo ligado (ou num terminal de administrador)",
      fix: "Configurações > Privacidade e segurança > Para desenvolvedores > Modo de Desenvolvedor: Ativado; feche e abra o terminal (o EditAi não muda essa configuração por você)" });
    const py = run(["python", "--version"]);
    const py3 = run(["where", "python3"]);
    const store = py3.code === 0 && /WindowsApps/i.test(py3.out);
    add({ name: "Windows: python (optional)", ok: py.code === 0, required: false,
      detail: py.code === 0 ? `${(py.out || py.err).trim()}${store ? "; python3 aqui é o atalho da Microsoft Store: use python" : ""}. Depois de instalado, o transcritor usa o Python próprio, não este` : "python não está no PATH: o setup precisa dele para instalar o transcritor local",
      fix: "instale o Python 3.12 do python.org (marque \"Add python.exe to PATH\") e abra outro terminal" });
    const utf8 = process.env.PYTHONUTF8 === "1";
    add({ name: "Windows: PYTHONUTF8 (optional)", ok: utf8, required: false,
      detail: utf8 ? "PYTHONUTF8=1: o Python lê e escreve UTF-8 (acentos do PT-BR)" : "PYTHONUTF8 não está em 1: o EditAi já liga nas chamadas dele, mas um comando Python rodado à mão pode quebrar acento",
      fix: "setx PYTHONUTF8 1  (e feche e abra o terminal)" });
  }
  const nd = loadNiches().length;
  add({ name: "niche starting profiles", ok: nd >= 4, required: true, detail: `${nd} in templates/niches (guided briefing)`, fix: "reinstall the squad" });
  const ytdlp = (() => { try { return Bun.spawnSync(["yt-dlp", "--version"], { stdout: "ignore", stderr: "ignore" }).exitCode === 0; } catch { return false; } })();
  add({ name: "yt-dlp (optional)", ok: ytdlp, required: false,
    detail: ytdlp ? "present: style-extract accepts TikTok and YouTube links" : "not found: style-extract takes local files only (send the reference video itself)",
    fix: "install yt-dlp (winget install yt-dlp / brew install yt-dlp / pipx install yt-dlp)" });
  add({ name: "Instagram links (optional)", ok: !!(process.env.APIFY_TOKEN || process.env.APIFY_API_TOKEN), required: false,
    detail: process.env.APIFY_TOKEN || process.env.APIFY_API_TOKEN ? "APIFY_TOKEN set: style-extract downloads Instagram reels through Apify" : "APIFY_TOKEN not set: for an Instagram reference, send the video file",
    fix: "set APIFY_TOKEN in the environment (never in a file of the squad)" });
  const port = Number(process.env.CONCAT_PORT ?? 7420);
  const api = await concatApi(port);
  add({ name: "Concat API (optional)", ok: api, required: false,
    detail: api ? `answering on 127.0.0.1:${port}` : `not answering on 127.0.0.1:${port}: only needed for cli.ts concat`,
    fix: "open Concat 0.2.7+ and switch the API on (its Automation screen); keep its token in a file or in CONCAT_TOKEN" });

  return { items, ok: items.every((i) => i.ok || !i.required) };
}

export function printDoctor(r: { items: Item[]; ok: boolean }): string {
  const lines = r.items.map((i) => `${i.ok ? "ok      " : i.required ? "FALTA   " : "opcional"} ${i.name}: ${i.detail}${!i.ok && i.fix ? `\n         como resolver: ${i.fix}` : ""}`);
  lines.push("", r.ok ? "doctor: tudo o que é obrigatório está presente" : "doctor: falta algo obrigatório (veja FALTA acima)");
  return lines.join("\n");
}
