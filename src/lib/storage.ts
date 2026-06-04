import type { ReelScript } from "./types";

const KEY = "insighttrove.scripts.v1";

export function loadScripts(): ReelScript[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ReelScript[]) : [];
  } catch {
    return [];
  }
}

export function saveScripts(scripts: ReelScript[]) {
  if (typeof window === "undefined") return;
  // Trim audioDataUrl if quota exceeded
  try {
    localStorage.setItem(KEY, JSON.stringify(scripts));
  } catch {
    // strip audio data and retry
    const trimmed = scripts.map((s) => ({ ...s, audioDataUrl: undefined }));
    try {
      localStorage.setItem(KEY, JSON.stringify(trimmed));
    } catch {
      /* ignore */
    }
  }
}

export function upsertScript(script: ReelScript) {
  const all = loadScripts();
  const idx = all.findIndex((s) => s.id === script.id);
  if (idx >= 0) all[idx] = script;
  else all.unshift(script);
  saveScripts(all);
  return all;
}

export function deleteScript(id: string) {
  const all = loadScripts().filter((s) => s.id !== id);
  saveScripts(all);
  return all;
}
