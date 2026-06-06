import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ============================================================
// SCRIPT GENERATION
// ============================================================

const GenInput = z.object({
  topic: z.string().min(2),
  category: z.string(),
  voiceStyle: z.string(),
});

const SYSTEM_PROMPT = `You are InsightTrove AI — the #1 Telugu Tech Mentor (Instagram: @insighttrove.ai). You write 60-second Instagram Reel scripts for Telugu-speaking learners on AWS, Python, DevOps, GenAI, Cloud, and Career growth.

STYLE:
- Tanglish (Telugu in English script mixed with English tech terms). Natural Telugu mentor "anna" tone.
- Beginner-friendly, practical, NO fake hype. High trust.
- Short punchy sentences. Use real examples, not abstract talk.

STRUCTURE (each section is what creator will say on camera):
1. hook        : First 3 seconds — bold statement / question that stops scroll.
2. problem     : What pain or confusion the viewer has.
3. explanation : Clear core concept in plain Tanglish (3-4 lines).
4. example     : Real-world example or analogy.
5. tip         : 1 actionable tip / pro insight.
6. cta         : "Follow @insighttrove.ai for more" style close.

ALSO PRODUCE:
- title             : 6-9 word reel title.
- thumbnailHook     : 3-5 word big text for thumbnail.
- caption           : Instagram caption 3-5 lines + "Follow @insighttrove.ai".
- hashtags          : 15-20 relevant hashtags (mix of broad + niche).
- pronunciationScript : Full script as ONE flowing Telugu paragraph in DEVANAGARI/TELUGU SCRIPT for Telugu TTS. Convert English tech words to Telugu pronunciation (e.g. "Lambda" -> "ల్యాంబ్డా"). Natural pauses with commas.
- voiceoverScript   : Full script as ONE flowing English/Tanglish paragraph with inline UNIVERSAL EXPRESSION TAGS. Use these tags ONLY (lowercase, in square brackets), placed inline before the words they affect:
    [excited]  [pause]  [whisper]  [serious]  [surprised]  [laugh]  [dramatic]  [friendly]  [teacher]  [story]
  Place tags only where they add REAL impact — like a real social-media creator/teacher would deliver. Keep delivery energetic and human.

Return JSON only.`;

export const generateReelScript = createServerFn({ method: "POST" })
  .inputValidator(GenInput)
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const userPrompt = `Topic: ${data.topic}\nCategory: ${data.category}\nVoice style/mode: ${data.voiceStyle}\n\nWrite the full reel script now. Return JSON only with keys: title, hook, problem, explanation, example, tip, cta, caption, hashtags (array of strings without '#'), thumbnailHook, pronunciationScript, voiceoverScript.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      if (res.status === 429) throw new Error("Rate limit exceeded. Wait a minute.");
      if (res.status === 402) throw new Error("AI credits exhausted. Add credits in workspace settings.");
      throw new Error(`AI gateway error ${res.status}: ${txt.slice(0, 200)}`);
    }

    const json = await res.json();
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty AI response");
    return JSON.parse(content) as {
      title: string; hook: string; problem: string; explanation: string;
      example: string; tip: string; cta: string; caption: string;
      hashtags: string[]; thumbnailHook: string;
      pronunciationScript: string; voiceoverScript: string;
    };
  });

// ============================================================
// UNIVERSAL EXPRESSION SYSTEM
// ============================================================
// Tags: [excited] [pause] [whisper] [serious] [surprised] [laugh]
//       [dramatic] [friendly] [teacher] [story]
// ============================================================

export type UniversalTag =
  | "excited" | "pause" | "whisper" | "serious" | "surprised"
  | "laugh" | "dramatic" | "friendly" | "teacher" | "story";

const TAG_RE = /\[(excited|pause|whisper|serious|surprised|laugh|laughs|dramatic|friendly|teacher|story|hype|calm|emphasis|long-pause)\]/gi;

function detectDominantMood(text: string): UniversalTag | null {
  const lower = text.toLowerCase();
  const counts: Record<string, number> = {};
  for (const m of lower.matchAll(TAG_RE)) {
    const t = m[1].replace("laughs", "laugh").replace("hype", "excited").replace("calm", "friendly").replace("emphasis", "serious").replace("long-pause", "pause");
    counts[t] = (counts[t] ?? 0) + 1;
  }
  let best: string | null = null; let max = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (k === "pause") continue;
    if (v > max) { max = v; best = k; }
  }
  return best as UniversalTag | null;
}

/** Strip tags into natural prosodic punctuation (for engines that ignore inline tags). */
function humanizeTags(raw: string): { text: string; mood: UniversalTag | null } {
  const mood = detectDominantMood(raw);
  const text = raw
    .replace(/\[pause\]/gi, ", ... ,")
    .replace(/\[long-pause\]/gi, ". ... .")
    .replace(/\[laughs?\]/gi, "haha,")
    .replace(/\[surprised\]/gi, "!")
    .replace(/\[dramatic\]/gi, "...")
    .replace(TAG_RE, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
  return { text, mood };
}

/** Pace/pitch hints from dominant mood — used by Sarvam & similar. */
function moodToProsody(mood: UniversalTag | null): { pace: number; pitch: number } {
  switch (mood) {
    case "excited": return { pace: 1.14, pitch: 0.06 };
    case "whisper": return { pace: 0.9,  pitch: -0.08 };
    case "serious": return { pace: 0.96, pitch: -0.03 };
    case "surprised": return { pace: 1.1, pitch: 0.08 };
    case "laugh":   return { pace: 1.08, pitch: 0.05 };
    case "dramatic":return { pace: 0.92, pitch: 0.02 };
    case "friendly":return { pace: 1.02, pitch: 0.02 };
    case "teacher": return { pace: 0.98, pitch: 0 };
    case "story":   return { pace: 0.95, pitch: 0 };
    default:        return { pace: 1.0,  pitch: 0 };
  }
}

/** Build a Parler/StyleTTS-style natural-language voice description from tags. */
function moodToDescription(mood: UniversalTag | null, baseStyle: string): string {
  const moodPhrase: Record<string, string> = {
    excited:  "very excited, energetic and expressive",
    whisper:  "soft, whispered, intimate delivery",
    serious:  "serious, grounded, authoritative tone",
    surprised:"surprised and reactive",
    laugh:    "with light laughter and warmth",
    dramatic: "dramatic, cinematic delivery with strong pauses",
    friendly: "warm, friendly, conversational",
    teacher:  "clear teacher-like explanatory tone",
    story:    "storytelling, narrative, captivating pace",
  };
  const phrase = mood ? moodPhrase[mood] : "natural and expressive";
  return `${baseStyle} The speaker delivers in a ${phrase} manner with clear, close-mic studio-quality audio.`;
}

// ============================================================
// ENGINE 1 — ElevenLabs v3 (premium, native tag support)
// ============================================================

const ELEVEN_VOICES: Record<string, string> = {
  energetic:      "TX3LPaxmHKxFdv7VOQHJ", // Liam
  mentor:         "JBFqnCBsd6RMkjVDRZzb", // George
  calm:           "EXAVITQu4vr4xnSDxMaL", // Sarah
  hype:           "nPczCjzI2devNBz1zQrb", // Brian
  teacher:        "JBFqnCBsd6RMkjVDRZzb",
  storyteller:    "EXAVITQu4vr4xnSDxMaL",
  news:           "onwK4e9ZLuTAKqWW03F9", // Daniel
  telugu_mentor:  "JBFqnCBsd6RMkjVDRZzb",
};

export const synthElevenLabs = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) throw new Error("ELEVENLABS_API_KEY not configured.");
    const voiceId = ELEVEN_VOICES[data.voiceStyle] ?? ELEVEN_VOICES.energetic;

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: data.text, // keep tags inline — Eleven v3 reads them
          model_id: "eleven_v3",
          voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.65, use_speaker_boost: true },
        }),
      },
    );
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`ElevenLabs ${res.status}: ${txt.slice(0, 200)}`);
    }
    const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
    return { dataUrl: `data:audio/mpeg;base64,${base64}`, engine: "elevenlabs" as const };
  });

// ============================================================
// ENGINE 2 — MiniMax Speech (ultra-natural, emotion-aware)
// ============================================================

const MINIMAX_VOICES: Record<string, string> = {
  energetic:     "male-qn-jingying",
  mentor:        "male-qn-qingse",
  calm:          "female-shaonv",
  hype:          "male-qn-daxuesheng",
  teacher:       "presenter_male",
  storyteller:   "audiobook_male_2",
  news:          "presenter_male",
  telugu_mentor: "male-qn-qingse",
};

const MOOD_TO_MINIMAX_EMOTION: Record<string, string> = {
  excited: "happy", whisper: "calm", serious: "neutral", surprised: "surprised",
  laugh: "happy", dramatic: "sad", friendly: "happy", teacher: "neutral", story: "neutral",
};

async function callMiniMax(rawText: string, voiceStyle: string): Promise<string> {
  const key = (process.env.MINIMAX_API_KEY ?? "").trim();
  const group = (process.env.MINIMAX_GROUP_ID ?? "").trim();
  if (!key || !group) throw new Error("MINIMAX_API_KEY and MINIMAX_GROUP_ID not configured.");

  const { text, mood } = humanizeTags(rawText);
  const voiceId = MINIMAX_VOICES[voiceStyle] ?? MINIMAX_VOICES.energetic;
  const emotion = mood ? MOOD_TO_MINIMAX_EMOTION[mood] : "happy";

  const res = await fetch(
    `https://api.minimaxi.chat/v1/t2a_v2?GroupId=${encodeURIComponent(group)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "speech-02-hd",
        text: text.slice(0, 4000),
        stream: false,
        voice_setting: { voice_id: voiceId, speed: 1.0, vol: 1.0, pitch: 0, emotion },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: "mp3", channel: 1 },
      }),
    },
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`MiniMax HTTP ${res.status}: ${txt.slice(0, 250)}`);
  }
  const json = await res.json();
  const hex = json?.data?.audio;
  if (!hex) {
    const msg = json?.base_resp?.status_msg ?? JSON.stringify(json).slice(0, 250);
    const code = json?.base_resp?.status_code;
    throw new Error(`MiniMax error ${code}: ${msg}`);
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return `data:audio/mpeg;base64,${Buffer.from(bytes).toString("base64")}`;
}

export const synthMiniMax = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const dataUrl = await callMiniMax(data.text, data.voiceStyle);
    return { dataUrl, engine: "minimax" as const };
  });

// ============================================================
// ENGINE 3 — Sarvam AI (Indian + Telugu, humanized tags)
// ============================================================

const SARVAM_VOICES: Record<string, string> = {
  energetic: "anushka", mentor: "abhilash", calm: "vidya", hype: "manisha",
  teacher: "abhilash", storyteller: "vidya", news: "abhilash", telugu_mentor: "abhilash",
};

// Chunk text on sentence boundaries to a max char count (Sarvam ~1500 cap).
function chunkText(text: string, maxLen = 1400): string[] {
  if (text.length <= maxLen) return [text];
  const sentences = text.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + " " + s).trim().length > maxLen) {
      if (cur) chunks.push(cur.trim());
      // sentence itself longer than maxLen -> hard split
      if (s.length > maxLen) {
        for (let i = 0; i < s.length; i += maxLen) chunks.push(s.slice(i, i + maxLen));
        cur = "";
      } else {
        cur = s;
      }
    } else {
      cur = cur ? cur + " " + s : s;
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

// Concatenate multiple base64-encoded PCM WAV files into one WAV data URL.
function concatWavBase64(b64s: string[]): string {
  if (b64s.length === 1) return `data:audio/wav;base64,${b64s[0]}`;
  const buffers = b64s.map((b) => Buffer.from(b, "base64"));
  // Each WAV has a 44-byte header (PCM). Strip headers from all but first.
  const HDR = 44;
  const dataParts: Buffer[] = [buffers[0].subarray(HDR)];
  for (let i = 1; i < buffers.length; i++) dataParts.push(buffers[i].subarray(HDR));
  const pcm = Buffer.concat(dataParts);
  const header = Buffer.from(buffers[0].subarray(0, HDR));
  // Update RIFF chunk size (offset 4) and data subchunk size (offset 40)
  header.writeUInt32LE(36 + pcm.length, 4);
  header.writeUInt32LE(pcm.length, 40);
  const out = Buffer.concat([header, pcm]);
  return `data:audio/wav;base64,${out.toString("base64")}`;
}

async function callSarvamOnce(text: string, speaker: string, pace: number, pitch: number): Promise<string> {
  const key = (process.env.SARVAM_API_KEY ?? "").trim();
  if (!key) throw new Error("SARVAM_API_KEY not configured.");
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text, target_language_code: "te-IN",
      speaker, model: "bulbul:v2",
      pitch, pace, loudness: 1.25, enable_preprocessing: true,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Sarvam ${res.status}: ${txt.slice(0, 200)}`);
  }
  const json = await res.json();
  const b64 = json.audios?.[0];
  if (!b64) throw new Error("Sarvam returned no audio");
  return b64 as string;
}

export const synthSarvam = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const speaker = SARVAM_VOICES[data.voiceStyle] ?? "anushka";
    const { text, mood } = humanizeTags(data.text);
    const { pace, pitch } = moodToProsody(mood);
    const chunks = chunkText(text, 1400);
    const parts: string[] = [];
    for (const c of chunks) parts.push(await callSarvamOnce(c, speaker, pace, pitch));
    return { dataUrl: concatWavBase64(parts), engine: "sarvam" as const };
  });

// ============================================================
// Shared: Replicate runner (community models — resolve latest version)
// ============================================================

const REPLICATE_VERSION_CACHE = new Map<string, string>();

async function resolveReplicateVersion(modelPath: string, token: string): Promise<string> {
  const cached = REPLICATE_VERSION_CACHE.get(modelPath);
  if (cached) return cached;
  const r = await fetch(`https://api.replicate.com/v1/models/${modelPath}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Replicate model lookup ${modelPath} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const version = j?.latest_version?.id;
  if (!version) throw new Error(`Replicate ${modelPath}: no latest_version`);
  REPLICATE_VERSION_CACHE.set(modelPath, version);
  return version;
}

async function runReplicate(modelPath: string, input: Record<string, unknown>): Promise<string> {
  const token = (process.env.REPLICATE_API_TOKEN ?? "").trim();
  if (!token) throw new Error("REPLICATE_API_TOKEN not configured.");
  const version = await resolveReplicateVersion(modelPath, token);
  const start = await fetch(`https://api.replicate.com/v1/predictions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "wait=60",
    },
    body: JSON.stringify({ version, input }),
  });
  if (!start.ok) {
    const txt = await start.text();
    throw new Error(`Replicate ${modelPath} ${start.status}: ${txt.slice(0, 200)}`);
  }
  let pred = await start.json();
  let tries = 0;
  while (pred.status !== "succeeded" && pred.status !== "failed" && pred.status !== "canceled" && tries < 90) {
    await new Promise((r) => setTimeout(r, 2000));
    const r = await fetch(pred.urls.get, { headers: { Authorization: `Bearer ${token}` } });
    pred = await r.json();
    tries++;
  }
  if (pred.status !== "succeeded") throw new Error(`Replicate ${modelPath} ${pred.status}: ${JSON.stringify(pred.error ?? "").slice(0, 200)}`);
  const out = pred.output;
  const url = Array.isArray(out) ? out[0] : typeof out === "string" ? out : out?.audio ?? out?.url;
  if (!url) throw new Error(`Replicate ${modelPath} returned no audio URL`);
  return url as string;
}

async function fetchAudioAsDataUrl(url: string, mime = "audio/wav"): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Failed to fetch audio: ${r.status}`);
  const b64 = Buffer.from(await r.arrayBuffer()).toString("base64");
  return `data:${mime};base64,${b64}`;
}

// ============================================================
// ENGINE 4 — StyleTTS2 (open-source, premium expressive)
// ============================================================

const STYLETTS2_BASE: Record<string, string> = {
  energetic:     "Energetic young creator, fast pace, expressive intonation, bright voice.",
  mentor:        "Warm friendly mentor, mid-30s, calm authoritative explanatory tone.",
  calm:          "Soft calm clear voice, slow pace, gentle delivery.",
  hype:          "High-energy hype motivational speaker, punchy delivery.",
  teacher:       "Professional educator voice, clear articulation, moderate pace.",
  storyteller:   "Captivating narrator, dynamic pitch range, expressive storytelling.",
  news:          "Confident news presenter, neutral professional tone.",
  telugu_mentor: "Warm Indian mentor voice, friendly teacher tone, clear pronunciation.",
};

export const synthStyleTTS2 = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const { text, mood } = humanizeTags(data.text);
    const description = moodToDescription(mood, STYLETTS2_BASE[data.voiceStyle] ?? STYLETTS2_BASE.energetic);
    const url = await runReplicate("adirik/styletts2", {
      text: text.slice(0, 2000),
      reference: description, // some StyleTTS2 wrappers accept a style description
      alpha: 0.3, beta: 0.7, diffusion_steps: 10, embedding_scale: 1.5,
    });
    const dataUrl = await fetchAudioAsDataUrl(url, "audio/wav");
    return { dataUrl, engine: "styletts2" as const };
  });

// ============================================================
// ENGINE 5 — Coqui XTTS v2 (open-source, voice cloning)
// ============================================================

export const synthXTTSv2 = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    text: z.string().min(1), voiceStyle: z.string(),
    cloneSampleUrl: z.string().url().optional(),
    language: z.string().default("en"),
  }))
  .handler(async ({ data }) => {
    const { text } = humanizeTags(data.text);
    const speaker = data.cloneSampleUrl
      ?? "https://replicate.delivery/pbxt/JqzwL5SLDw3hP2k0E1pZ3UY8Ee5pVGYxR0sBlYC0Ud1xUaJl/female.wav";
    const url = await runReplicate("lucataco/xtts-v2", {
      text: text.slice(0, 2000),
      speaker,
      language: data.language || "en",
      cleanup_voice: false,
    });
    const dataUrl = await fetchAudioAsDataUrl(url, "audio/wav");
    return { dataUrl, engine: "xtts" as const };
  });

// ============================================================
// ENGINE 6 — MeloTTS (open-source, lightweight)
// ============================================================

export const synthMeloTTS = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const { text } = humanizeTags(data.text);
    const url = await runReplicate("lucataco/melotts", {
      text: text.slice(0, 2000),
      speaker: "EN-Default",
      speed: 1.0,
      language: "EN",
    });
    const dataUrl = await fetchAudioAsDataUrl(url, "audio/wav");
    return { dataUrl, engine: "melotts" as const };
  });

// ============================================================
// AUTO ENGINE — preferred order with availability fallback
// Order: ElevenLabs → MiniMax → StyleTTS2 → Sarvam → XTTS → MeloTTS
// ============================================================

export const synthAuto = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    voiceoverScript: z.string().min(1),
    pronunciationScript: z.string().min(1),
    voiceStyle: z.string(),
    preferTelugu: z.boolean().default(false),
  }))
  .handler(async ({ data }) => {
    const hasEleven = !!process.env.ELEVENLABS_API_KEY;
    const hasMinimax = !!(process.env.MINIMAX_API_KEY && process.env.MINIMAX_GROUP_ID);
    const hasSarvam = !!process.env.SARVAM_API_KEY;
    const hasReplicate = !!process.env.REPLICATE_API_TOKEN;

    type Attempt = () => Promise<{ dataUrl: string; engine: string }>;
    const tagged = data.voiceoverScript;
    const telugu = data.pronunciationScript;
    const v = data.voiceStyle;

    const order: Array<{ name: string; available: boolean; run: Attempt }> = data.preferTelugu
      ? [
          { name: "sarvam",     available: hasSarvam,    run: () => synthSarvamLocal(telugu, v) },
          { name: "elevenlabs", available: hasEleven,    run: () => synthElevenLocal(tagged, v) },
          { name: "minimax",    available: hasMinimax,   run: () => synthMinimaxLocal(tagged, v) },
          { name: "styletts2",  available: hasReplicate, run: () => synthStyleTTS2Local(tagged, v) },
          { name: "xtts",       available: hasReplicate, run: () => synthXTTSLocal(tagged, v) },
          { name: "melotts",    available: hasReplicate, run: () => synthMeloLocal(tagged, v) },
        ]
      : [
          { name: "elevenlabs", available: hasEleven,    run: () => synthElevenLocal(tagged, v) },
          { name: "minimax",    available: hasMinimax,   run: () => synthMinimaxLocal(tagged, v) },
          { name: "styletts2",  available: hasReplicate, run: () => synthStyleTTS2Local(tagged, v) },
          { name: "sarvam",     available: hasSarvam,    run: () => synthSarvamLocal(telugu, v) },
          { name: "xtts",       available: hasReplicate, run: () => synthXTTSLocal(tagged, v) },
          { name: "melotts",    available: hasReplicate, run: () => synthMeloLocal(tagged, v) },
        ];

    const errors: string[] = [];
    for (const step of order) {
      if (!step.available) { errors.push(`${step.name}: missing API key`); continue; }
      try {
        const r = await step.run();
        return { ...r, fallbackChain: errors };
      } catch (e: any) {
        errors.push(`${step.name}: ${e?.message ?? "failed"}`);
      }
    }
    throw new Error(`All engines failed:\n${errors.join("\n")}`);
  });

// Internal helpers (avoid serverFn-to-serverFn calls — inline the work)
async function synthElevenLocal(text: string, voiceStyle: string) {
  const key = process.env.ELEVENLABS_API_KEY!;
  const voiceId = ELEVEN_VOICES[voiceStyle] ?? ELEVEN_VOICES.energetic;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_v3", voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.65, use_speaker_boost: true } }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}`);
  const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  return { dataUrl: `data:audio/mpeg;base64,${base64}`, engine: "elevenlabs" };
}
async function synthMinimaxLocal(raw: string, voiceStyle: string) {
  const dataUrl = await callMiniMax(raw, voiceStyle);
  return { dataUrl, engine: "minimax" };
}
async function synthSarvamLocal(raw: string, voiceStyle: string) {
  const { text, mood } = humanizeTags(raw); const { pace, pitch } = moodToProsody(mood);
  const speaker = SARVAM_VOICES[voiceStyle] ?? "anushka";
  const chunks = chunkText(text, 1400);
  const parts: string[] = [];
  for (const c of chunks) parts.push(await callSarvamOnce(c, speaker, pace, pitch));
  return { dataUrl: concatWavBase64(parts), engine: "sarvam" };
}
async function synthStyleTTS2Local(raw: string, voiceStyle: string) {
  const { text, mood } = humanizeTags(raw);
  const description = moodToDescription(mood, STYLETTS2_BASE[voiceStyle] ?? STYLETTS2_BASE.energetic);
  const url = await runReplicate("adirik/styletts2", { text: text.slice(0, 2000), reference: description, alpha: 0.3, beta: 0.7, diffusion_steps: 10, embedding_scale: 1.5 });
  return { dataUrl: await fetchAudioAsDataUrl(url, "audio/wav"), engine: "styletts2" };
}
async function synthXTTSLocal(raw: string, _voiceStyle: string) {
  const { text } = humanizeTags(raw);
  const url = await runReplicate("lucataco/xtts-v2", { text: text.slice(0, 2000), speaker: "https://replicate.delivery/pbxt/JqzwL5SLDw3hP2k0E1pZ3UY8Ee5pVGYxR0sBlYC0Ud1xUaJl/female.wav", language: "en", cleanup_voice: false });
  return { dataUrl: await fetchAudioAsDataUrl(url, "audio/wav"), engine: "xtts" };
}
async function synthMeloLocal(raw: string, _voiceStyle: string) {
  const { text } = humanizeTags(raw);
  const url = await runReplicate("lucataco/melotts", { text: text.slice(0, 2000), speaker: "EN-Default", speed: 1.0, language: "EN" });
  return { dataUrl: await fetchAudioAsDataUrl(url, "audio/wav"), engine: "melotts" };
}

// ============================================================
// IMAGE GENERATION (Lovable AI Gateway — Gemini image model)
// Creates a topic-aware background image for the reel renderer.
// ============================================================

export const generateReelImage = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    topic: z.string().min(2),
    category: z.string(),
    style: z.enum(["cinematic", "vibrant", "minimal", "tech-neon"]).default("cinematic"),
  }))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const stylePrompt: Record<string, string> = {
      cinematic: "cinematic, dramatic lighting, shallow depth of field, ultra-detailed, 9:16 vertical composition",
      vibrant:   "vibrant colors, bold contrast, energetic, modern social-media style, 9:16 vertical",
      minimal:   "minimal, clean, lots of negative space, premium editorial look, 9:16 vertical",
      "tech-neon": "futuristic tech, neon glow, dark background, cyberpunk aesthetic, 9:16 vertical",
    };
    const prompt = `Instagram Reel background image about "${data.topic}" (${data.category} category). ${stylePrompt[data.style]}. No text, no watermark, no logos. Visually striking, suitable as a full-bleed phone wallpaper for an educational tech reel.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        prompt,
        size: "1024x1792",
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      if (res.status === 429) throw new Error("Rate limit exceeded. Try again in a minute.");
      if (res.status === 402) throw new Error("AI credits exhausted. Add credits in workspace settings.");
      throw new Error(`Image gen ${res.status}: ${txt.slice(0, 250)}`);
    }
    const json = await res.json();
    const b64 = json?.data?.[0]?.b64_json;
    const url = json?.data?.[0]?.url;
    if (b64) return { dataUrl: `data:image/png;base64,${b64}` };
    if (url) {
      const r = await fetch(url);
      const buf = Buffer.from(await r.arrayBuffer()).toString("base64");
      return { dataUrl: `data:image/png;base64,${buf}` };
    }
    throw new Error("Image gen returned no image");
  });
