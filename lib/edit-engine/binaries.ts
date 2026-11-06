// The binary files the squad ships (fonts, starter-kit audio, images), checked against
// assets/checksums.json. Shared by `cli.ts doctor` and `cli.ts setup`. Bun only.
// A kit music file (AAC transcode) counts as present when the original it was made from is here
// or in the library cache with the sha256 of the index: that is how `setup` repairs it.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { musicIndex, trackFile, type Track } from "./library.ts";
import { SQUAD_ROOT } from "./spec.ts";

export const CHECKSUMS = join(SQUAD_ROOT, "assets", "checksums.json");
export const sha256File = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");

export function readChecksums(): { about: string; files: Record<string, string> } | null {
  try { return JSON.parse(readFileSync(CHECKSUMS, "utf8")); } catch { return null; }
}

/** Sets one entry of assets/checksums.json (a file adopted from its source or generated on this machine). */
export function writeChecksum(file: string, hash: string): void {
  const c = readChecksums();
  if (!c) return;
  c.files[file] = hash;
  writeFileSync(CHECKSUMS, JSON.stringify(c, null, 2) + "\n");
}

/** The track whose kit transcode is `file` (path relative to the squad), or null. */
export function kitTrack(file: string): { id: string; track: Track } | null {
  const mi = musicIndex();
  for (const [id, t] of Object.entries(mi?.tracks ?? {})) if (t.kit && `assets/music/${t.kit.file}` === file) return { id, track: t };
  return null;
}

/** The original of a kit track, in the squad or in the cache, with the sha256 of the index. */
export function originalOk(t: Track): boolean {
  const f = trackFile(t);
  return !!f && f.where !== "kit" && sha256File(f.path) === t.sha256;
}

export interface BinaryCheck { total: number; broken: string[]; replaced: string[]; missingSums: boolean }

export function checkBinaries(): BinaryCheck {
  const c = readChecksums();
  if (!c) return { total: 0, broken: [], replaced: [], missingSums: true };
  const broken: string[] = [], replaced: string[] = [];
  for (const [f, h] of Object.entries(c.files)) {
    const p = join(SQUAD_ROOT, f);
    if (existsSync(p) && sha256File(p) === h) continue;
    const k = kitTrack(f);
    if (k && originalOk(k.track)) { replaced.push(f); continue; }
    broken.push(f);
  }
  return { total: Object.keys(c.files).length, broken, replaced, missingSums: false };
}
