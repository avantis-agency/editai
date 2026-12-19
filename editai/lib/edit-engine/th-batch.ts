// Talking-head batch: N sets of takes + script -> N edited videos, each with its
// spec, measured QA and a review preview checked to open. Bun only.
//   bun lib/edit-engine/cli.ts th-batch <batch.json> [--no-preview-check]
//
// batch.json:
// {
//   "out_dir": "out",                       relative to the batch file
//   "concurrency": 1,                       renders in parallel (each render is already multi-threaded)
//   "defaults": { <talking-head-captions slots> },
//   "items": [{
//     "id": "habits-talking-head-v2",
//     "hook_lines": ["healthy girl habits", "that survive a bad week"],
//     "takes": [{ "src": "${MEDIA}/clip-b.mp4", "in": 1.2063, "duration": 1.6, "framing": "selfie-medium" }, ...],
//     "words": [{ "word": "If", "start": 0.084, "end": 0.214 }, ...],     timeline seconds; or
//     "words_files": { "clip-b.mp4": "clip-b.words.json" },               source seconds per clip (cli.ts transcribe); or
//                                                                          neither: the clips are transcribed (local transcriber, optional)
//     "script": "If your week just fell apart, ...",                      optional: fixes the spelling of the words
//     "emphasis": ["water", "ten minutes"],                               optional: keywords painted in the caption
//     "cut_whoosh": true,                                                 optional: low whoosh on clip changes (only with music)
//     "style": "editai/styles/ref.style.json",                             optional: reference style profile (cli.ts style-extract)
//     "slots": { <overrides> },
//     "template": "talking-head-broll",                                   optional (2.1.0): talking head with automatic B-roll
//     "broll_marks": [5.7, 21.0],                                        optional: "põe um card aqui" points (suggest_visuals marks)
//     "cut": "editai/cut/<name>/cut.json",                                optional (2.2.0): takes, words and kept pauses from cli.ts cut
//     "reframe": { "mode": "follow-face", "layout": "band" }              optional (2.2.0): a 16:9 source reframed into 9:16 following the face
//     "cut": "none",                                                      optional (2.3.0): continuous, the takes whole (in defaults to 0, duration to the
//                                                                          whole source); or a cut.json from cli.ts cut --continuous
//     "canvas": "same-as-source" | "1920x1080" | "1080x1920",             optional (2.3.0): output size (default the template's 1080x1920)
//     "hook_lines": [],                                                   empty (2.3.0): no headline
//   }],
//   "canvas": "same-as-source",               optional (2.3.0): the same for every item (an item's own canvas wins)
//   "fonts": { "dir": "fonts" },              optional (2.3.0): the person's .ttf/.otf, outside the squad (license recorded as "fornecida pelo usuário")
//   "reframe": { "mode": "follow-face" },     optional: the same for every item (an item's own reframe wins)
//   "template": "talking-head-broll",        optional: the same for every item (default talking-head-captions)
//   "broll_project": "..",                    optional: project folder with editai/broll/ media and the card cache (default: the batch folder)
//   "style": "editai/styles/ref.style.json"   optional: the same for every item (an item's own style wins)
// }
// Slot precedence: defaults < style profile < item.slots.
// Paths accept ${VAR} from the environment and are relative to the batch file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { render } from "./ffmpeg.ts";
import { runQa, type QaReport } from "./qa.ts";
import { expandPath, expandSlotPaths, fillTemplate, loadTemplate } from "./template.ts";
import { transcribe } from "./transcribe.ts";
import { startPreview } from "./preview-server.ts";
import type { EditSpec, MediaLayer } from "./spec.ts";
import { applyStyleToSpec, loadStyle, styleSlots, type StyleProfile } from "./style.ts";
import { suggestBroll } from "./broll.ts";
import { loadCut } from "./cut.ts";
import { exportSubtitles } from "./subtitles.ts";
import type { ReframeSpec } from "./reframe.ts";
import type { Canvas, CanvasName, UserFonts } from "./spec.ts";
import { draftSize, isLandscape, landscapeCaptionY, resolveCanvas } from "./canvas.ts";
import { resolveContinuous } from "./continuous.ts";
import { probe } from "./measure.ts";
import { platformOrientation } from "./safezones.ts";

type Word = { word: string; start: number; end: number; emphasis?: boolean; filler?: boolean; filler_why?: string };
export interface Take { src: string; in: number; duration: number; framing?: string; audio_src?: string }  // cut "none": in and duration may be left out (the whole source)
export interface ThItem {
  id: string; hook_lines: string[]; takes: Take[]; words?: Word[]; words_files?: Record<string, string>;
  script?: string; emphasis?: string[]; cut_whoosh?: boolean; cut_whoosh_gain_db?: number; style?: string; slots?: Record<string, unknown>;
  template?: string; broll_marks?: number[]; cut?: string; reframe?: ReframeSpec; canvas?: CanvasName | Canvas; fonts?: UserFonts;
}
export interface ThBatch { out_dir: string; concurrency?: number; defaults?: Record<string, unknown>; style?: string; template?: string; broll_project?: string; reframe?: ReframeSpec;
  canvas?: CanvasName | Canvas; fonts?: UserFonts; items: ThItem[] }
export interface ThResult {
  id: string; ok: boolean; error?: string; mp4?: string; spec?: string; qa?: QaReport; render_s?: number;
  words_from?: string; script_check?: string; preview?: string; preview_command?: string; style?: string; style_log?: string[]; draft?: string;
  broll?: string; subtitles?: string;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const norm = (w: string) => w.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9']/g, "");

/** Source-time words of one clip, cut to the take window and moved to the timeline (clamped inside the take). */
function shiftWords(words: Word[], take: Take, at: number): Word[] {
  const a = take.in, b = take.in + take.duration;
  // a word belongs to the take that holds its midpoint (a transcriber start can sit a few frames before the cut)
  return words.filter((w) => (w.start + w.end) / 2 >= a && (w.start + w.end) / 2 < b)
    .map((w) => ({ word: w.word, start: r3(Math.max(at, w.start - a + at)), end: r3(Math.min(at + take.duration, w.end - a + at)),
      ...(w.filler !== undefined ? { filler: w.filler, ...(w.filler_why ? { filler_why: w.filler_why } : {}) } : {}) })); // 2.4.0: the filler decision travels with the word
}

/** Words for the item: given on the timeline, from per-clip files, or transcribed (cached next to the output). */
function wordsFor(item: ThItem, takes: Take[], base: string, outDir: string): { words: Word[]; from: string } {
  if (item.words?.length) return { words: item.words, from: "item.words (timeline seconds)" };
  const perClip = new Map<string, Word[]>();
  const load = (src: string): Word[] => {
    if (perClip.has(src)) return perClip.get(src)!;
    const name = basename(src);
    const given = item.words_files?.[name] ?? item.words_files?.[src];
    let file = given ? expandPath(given, base) : join(outDir, ".words", `${name}.words.json`);
    if (!given && !existsSync(file)) {
      mkdirSync(dirname(file), { recursive: true });
      const r = transcribe(src, file);
      if (!r.ok) throw new Error(`no word timings for ${name}: ${r.reason}. Give "words" or "words_files" (cli.ts transcribe or another transcriber)`);
    }
    const w = (JSON.parse(readFileSync(file, "utf8")).words ?? []) as Word[];
    perClip.set(src, w);
    return w;
  };
  const out: Word[] = [];
  let at = 0;
  for (const t of takes) { out.push(...shiftWords(load(t.src), t, at)); at += t.duration; }
  return { words: out, from: item.words_files ? "words_files (source seconds, shifted per take)" : "transcribed per clip (local transcriber), shifted per take" };
}

/** Script spelling over the transcribed timing, only when the word counts match; otherwise reports the difference. */
function applyScript(words: Word[], script?: string): string {
  if (!script) return "no script given";
  const toks = script.split(/\s+/).filter((t) => norm(t));
  if (toks.length !== words.length) return `script has ${toks.length} words, captions ${words.length}: spelling kept as transcribed, check by hand`;
  let changed = 0;
  toks.forEach((t, i) => { if (words[i].word !== t) { words[i].word = t; changed++; } });
  return changed ? `script spelling applied to ${changed} word(s)` : "captions equal the script";
}

function markEmphasis(words: Word[], phrases?: string[]): void {
  for (const p of phrases ?? []) {
    const k = p.split(/\s+/).map(norm).filter(Boolean);
    for (let i = 0; i + k.length <= words.length; i++) {
      if (k.every((x, j) => norm(words[i + j].word) === x)) for (let j = 0; j < k.length; j++) words[i + j].emphasis = true;
    }
  }
}

export function buildItemSpec(item: ThItem, defaults: Record<string, unknown>, base: string, outDir: string, style?: StyleProfile): { spec: EditSpec; words_from: string; script_check: string; style_log: string[] } {
  const template = loadTemplate(item.template ?? "talking-head-captions");
  if (!item.id || !/^[a-z0-9][a-z0-9._-]*$/i.test(item.id)) throw new Error(`item id must be a filename-safe slug: ${item.id}`);
  // a measured cut (2.2.0): its takes, its words (source seconds) and the pauses it kept on purpose
  const cut = item.cut && item.cut !== "none" ? loadCut(expandPath(item.cut, base)) : undefined;
  if (cut) item = { ...item, takes: item.takes?.length ? item.takes : cut.takes.map((t) => ({ src: t.src, in: t.in, duration: t.duration, framing: t.framing, audio_src: t.audio_src })), words_files: item.words_files ?? cut.words_files };
  // continuous (2.3.0): "cut": "none", a cut.json of cli.ts cut --continuous, or a style that asks for no cuts
  const continuous = item.cut === "none" || cut?.mode === "none" || style?.apply.cut.mode === "none";
  if (!item.takes?.length) throw new Error(`${item.id}: takes is empty`);
  const takes = item.takes.map((t) => ({ ...t, src: expandPath(t.src, base) }));
  for (const t of takes) if (!existsSync(t.src)) throw new Error(`${item.id}: clip not found: ${t.src}`);
  if (continuous) for (const t of takes) { t.in ??= 0; t.duration ??= r3(probe(t.src).duration); }
  const duration = takes.reduce((s, t) => s + t.duration, 0); // not rounded: the last take must end exactly on it
  const { words, from } = wordsFor(item, takes, base, outDir);
  const script_check = applyScript(words, item.script);
  markEmphasis(words, item.emphasis);
  const slots = expandSlotPaths(template, {
    ...defaults, ...(style ? styleSlots(style) : {}), ...(item.slots ?? {}),
    id: item.id, video: takes[0].src, video_in: takes[0].in, words, hook_lines: item.hook_lines, duration,
  }, base);
  const headline = !!item.hook_lines?.length;
  slots.alignment_text ??= headline ? `headline "${item.hook_lines.join(" / ")}"; captions are the speaker's own words` : "no headline; captions are the speaker's own words";
  const spec = fillTemplate(template, slots);
  if (!headline) {
    // "hook_lines": [] (2.3.0): no headline, and none of its hooks
    spec.texts = spec.texts.filter((t) => t.role !== "hook");
    spec.hooks_applied = spec.hooks_applied.filter((h) => !["text_pop_in", "headline_fixed", "word_highlight"].includes(h.hook));
  }
  const framing = (t: Take) => t.framing ?? "talking-head";
  let at = 0;
  spec.layers = takes.map((t, i): MediaLayer => {
    const l: MediaLayer = { id: `t${i + 1}`, src: t.src, kind: "video", in: t.in, start: at, duration: t.duration, fit: "cover", audio: true, framing: framing(t) };
    if (t.audio_src) l.audio_src = expandPath(t.audio_src, base);
    at += t.duration;
    return l;
  });
  if (takes.length > 1) {
    // several takes: the alternating punch-in of `transitions` replaces the template's fixed one
    spec.camera = spec.camera.filter((m) => m.type !== "punch_in");
    spec.hooks_applied = spec.hooks_applied.filter((h) => h.hook !== "punch_in_cut");
    const cuts = spec.layers.slice(1).map((l) => r3(l.start));
    spec.hooks_applied.push(
      { hook: "hard_cut", at: cuts[0], why: `${takes.length} takes, silences and dead frames out` },
      { hook: "smooth_take_cut", at: cuts[0], why: "every cut: audio leads 2 frames, 60 ms audio crossfade, scale alternates 100/107% on the cut frame; no image dissolve" });
  }
  if (cut && !continuous) {
    spec.cut = { file: expandPath(item.cut!, base), pace: cut.pace, holds: cut.holds, end_hold_s: cut.end_hold_s, verify: { inside_words: cut.verify.inside_words, clicks: cut.verify.clicks, speech_equal: cut.audit.speech_equal } };
    spec.notes = [...(spec.notes ?? []), `measured cut ${cut.name}: ${cut.duration.raw.toFixed(1)} s raw -> ${cut.duration.final.toFixed(1)} s, pace ${cut.pace}, ${cut.removed.length} block(s) out (CORTE.md)`];
  }
  if (item.reframe) { spec.reframe = structuredClone(item.reframe); if (spec.reframe.project) spec.reframe.project = expandPath(spec.reframe.project, base); }
  if (item.fonts) spec.fonts = { ...item.fonts, dir: item.fonts.dir ? expandPath(item.fonts.dir, base) : undefined, files: item.fonts.files?.map((x) => expandPath(x, base)) };
  const style_log = style ? applyStyleToSpec(spec, style) : [];
  // canvas (2.3.0): by name or same-as-source; a horizontal canvas moves the text to its own layout
  const canvasReq = item.canvas ?? style?.apply.canvas;
  if (canvasReq) {
    spec.canvas = canvasReq as Canvas;
    resolveCanvas(spec);
    if (typeof spec.canvas !== "object") throw new Error(`${item.id}: canvas ${JSON.stringify(canvasReq)} unknown`);
    if (isLandscape(spec.canvas)) style_log.push(...toLandscape(spec, item.slots ?? {}));
  }
  if (continuous) {
    spec.cut = { mode: "none", ...(cut ? { file: expandPath(item.cut!, base) } : {}), holds: [] };
    delete spec.transitions; // one picture from start to end: no J-cut, no alternating zoom
    resolveContinuous(spec);
    style_log.push("continuous (cut none): the takes play whole, no punch-in, zoom, flash or reframe");
  }
  const cutWhoosh = continuous ? false : style ? style.apply.sfx.cut_whoosh : item.cut_whoosh;
  const whooshDb = item.cut_whoosh_gain_db ?? (style ? style.apply.sfx.gain_db : -30);
  if (takes.length > 1) {
    if (cutWhoosh) {
      // a very low whoosh where the clip (not just the take) changes, only under a music bed
      spec.layers.forEach((l, i) => {
        if (i === 0 || l.src === spec.layers[i - 1].src) return;
        spec.audio.sfx.push({ src: "@sfx:whoosh", at: r3(l.start), gain_db: whooshDb, hook: "whoosh", anchor: true, only_with_music: true });
        spec.hooks_applied.push({ hook: "whoosh", at: r3(l.start), why: `very low whoosh on the turn to ${basename(l.src)}, only with the music bed` });
      });
    }
  }
  if (spec.audio.music) {
    const m = spec.audio.music;
    spec.hooks_applied.push({ hook: "music_duck", at: m.start ?? 0, why: `${m.mood ? `library mood ${m.mood}` : basename(String(m.path))}, ${m.below_voice_db ?? 22} LU under the voice, ducked up to ${m.duck_db ?? 8} dB under speech` });
  }
  return { spec, words_from: from, script_check, style_log };
}

/**
 * A 9:16 template on a horizontal canvas (2.3.0): positions scale from 1080x1920, the captions go to the lower
 * third (unless the item gave caption_y), and 9:16 platforms become the 16:9 ones. Returns the log lines.
 */
function toLandscape(spec: EditSpec, slots: Record<string, unknown>): string[] {
  const { width: W, height: H } = spec.canvas, sx = W / 1080, sy = H / 1920, log: string[] = [];
  for (const t of spec.texts) { t.x = Math.round(t.x * sx); t.y = Math.round(t.y * sy); if (t.max_width_px) t.max_width_px = Math.round(Math.min(t.max_width_px * sx, W * 0.6)); }
  if (spec.captions) {
    spec.captions.y = typeof slots.caption_y === "number" ? slots.caption_y : landscapeCaptionY(H);
    if (spec.captions.max_width_px) spec.captions.max_width_px = Math.round(Math.min(spec.captions.max_width_px * sx, W * 0.6));
  }
  const kept = spec.platforms.filter((p) => platformOrientation(p) === "landscape");
  if (kept.length !== spec.platforms.length) {
    log.push(`platforms ${spec.platforms.join(", ")} -> ${kept.length ? kept.join(", ") : "youtube_16x9, screen_16x9"} (16:9 canvas)`);
    spec.platforms = kept.length ? kept : ["youtube_16x9", "screen_16x9"];
  }
  if (spec.protect_regions?.length && slots.protect_regions === undefined) { spec.protect_regions = []; log.push("protect_regions of the 9:16 layout dropped: the face is measured on the 16:9 picture"); }
  log.push(`canvas ${W}x${H}${spec.canvas_request ? ` (${spec.canvas_request})` : ""}: captions ${spec.captions?.position === "center" ? "in the centre (position center)" : `at y ${spec.captions?.y ?? "-"}, lower third`}`);
  return log;
}

async function checkPreview(specPath: string): Promise<string> {
  // opens the review server on a free port, reads its state over HTTP like the page does, then stops it
  const p = await startPreview(specPath, { port: 4870 });
  try {
    const r = await fetch(`${p.url}/api/state`);
    const j = (await r.json()) as { spec?: { takes?: unknown[] }; video?: { sha256?: string } };
    return r.ok && j.spec?.takes?.length ? `ok (${j.spec.takes.length} takes, video ${String(j.video?.sha256).slice(0, 12)})` : `failed (HTTP ${r.status})`;
  } finally {
    await p.stop();
  }
}

export async function runThBatch(batchPath: string, opts: { previewCheck?: boolean; draft?: boolean; style?: string } = {}): Promise<ThResult[]> {
  const batch: ThBatch = JSON.parse(readFileSync(batchPath, "utf8"));
  const base = dirname(resolve(batchPath));
  const outDir = expandPath(batch.out_dir ?? ".", base);
  mkdirSync(outDir, { recursive: true });
  const cli = resolve(import.meta.dir, "cli.ts").replace(/\\/g, "/");
  const results: ThResult[] = [];
  const queue = [...batch.items];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const res: ThResult = { id: item.id, ok: false };
      try {
        const stylePath = opts.style ? resolve(opts.style) : (item.style ?? batch.style);
        const style = stylePath ? loadStyle(expandPath(stylePath, base)) : undefined;
        const { spec, words_from, script_check, style_log } = buildItemSpec({ template: batch.template, reframe: batch.reframe, canvas: batch.canvas, fonts: batch.fonts, ...item }, batch.defaults ?? {}, base, outDir, style);
        if (spec.broll && spec.broll.mode === "auto" && !spec.broll.items?.length) {
          // automatic B-roll (2.1.0): the client media of the project and the animated cards, before the render
          if (item.broll_marks?.length) spec.broll.marks = item.broll_marks.map((at) => ({ at }));
          const r = suggestBroll(spec, batch.broll_project ? expandPath(batch.broll_project, base) : base);
          res.broll = `${spec.broll.items.length} item(ns)${r.exitCode === 3 ? " (sem o transcritor local: só mídia do cliente)" : ""}`;
          console.log(`[th-batch] ${spec.id}: B-roll ${res.broll}`);
        }
        res.words_from = words_from;
        res.script_check = script_check;
        if (style) { res.style = style.name; res.style_log = style_log; }
        writeFileSync(join(outDir, `${spec.id}.plan.spec.json`), JSON.stringify(spec, null, 2));
        if (opts.draft) {
          // quick look first: half size (540x960 for 9:16), veryfast, the same draft the mini editor makes
          const d = await render(structuredClone(spec), join(outDir, `${spec.id}-draft.mp4`), { draft: { ...draftSize(spec.canvas), preset: "veryfast", crf: 26 } });
          res.draft = d.out;
          console.log(`[th-batch] ${spec.id}: quick draft ${d.seconds.toFixed(1)}s -> ${d.out}`);
        }
        const r = await render(spec, join(outDir, `${spec.id}.mp4`));
        res.qa = runQa(spec, r.out, { reportDir: outDir, expectedText: { hook: item.hook_lines } });
        Object.assign(res, { mp4: r.out, spec: r.resolved_spec, render_s: r.seconds, ok: res.qa.verdict !== "FAIL" });
        if (spec.captions?.words.length) {
          // SRT and VTT from the same caption words (2.2.0)
          const sub = exportSubtitles(spec);
          writeFileSync(join(outDir, `${spec.id}.srt`), sub.srt);
          writeFileSync(join(outDir, `${spec.id}.vtt`), sub.vtt);
          res.subtitles = join(outDir, `${spec.id}.srt`);
        }
        res.preview_command = `bun "${cli}" preview "${r.resolved_spec.replace(/\\/g, "/")}" --open`;
        console.log(`[th-batch] ${spec.id}: render ${r.seconds.toFixed(1)}s, QA ${res.qa.verdict}`);
      } catch (e) {
        res.error = String((e as Error).message).split("\n").slice(0, 6).join(" | ");
        console.error(`[th-batch] ${item.id}: ${res.error}`);
      }
      results.push(res);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, batch.concurrency ?? 1) }, worker));
  // previews one at a time, after the renders (each binds a port)
  if (opts.previewCheck !== false) {
    for (const r of results) if (r.spec) {
      try { r.preview = await checkPreview(r.spec); } catch (e) { r.preview = `failed: ${(e as Error).message}`; r.ok = false; }
    }
  }
  results.sort((a, b) => a.id.localeCompare(b.id));
  const md = [
    "# Lote de talking head", "",
    "| Vídeo | QA | Render | Palavras | Roteiro | Prévia |", "|---|---|---|---|---|---|",
    ...results.map((r) => r.error ? `| \`${r.id}\` | ERRO | | | | ${r.error.replace(/\|/g, "/")} |`
      : `| \`${r.id}.mp4\` | ${r.qa!.verdict} | ${r.render_s!.toFixed(1)} s | ${r.words_from} | ${r.script_check} | ${r.preview ?? "não conferida"} |`),
    "", "## Abrir a prévia de revisão", "",
    ...results.filter((r) => r.preview_command).flatMap((r) => [`- \`${r.id}\`:`, "", "  ```bash", `  ${r.preview_command}`, "  ```", ""]),
    "Cada vídeo tem ao lado o `.plan.spec.json` (o que o lote montou), o `.spec.json` resolvido, o `.qa.md` e o `.png`.", "",
    ...results.filter((r) => r.style).flatMap((r) => [`## Estilo de \`${r.id}\`: ${r.style}`, "", ...(r.style_log ?? []).map((x) => `- ${x}`), ""]),
  ].join("\n");
  writeFileSync(join(outDir, "th-batch-report.md"), md);
  writeFileSync(join(outDir, "th-batch-report.json"), JSON.stringify(results.map(({ qa, ...r }) => ({ ...r, verdict: qa?.verdict ?? "ERROR" })), null, 2));
  return results;
}
