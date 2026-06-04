import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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
- pronunciationScript : Full script as ONE flowing Telugu paragraph in DEVANAGARI/TELUGU SCRIPT for Sarvam Telugu TTS. Convert English tech words to Telugu pronunciation (e.g. "Lambda" -> "ల్యాంబ్డా"). Natural pauses with commas.
- voiceoverScript   : Full script as ONE flowing English/Tanglish paragraph for ElevenLabs v3, with inline expression tags like [excited], [pause], [whisper], [laughs], [emphasis]. Make it sound like an ENERGETIC SOCIAL MEDIA CREATOR. Tags only where they add real impact.

Return JSON only.`;

export const generateReelScript = createServerFn({ method: "POST" })
  .inputValidator(GenInput)
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const userPrompt = `Topic: ${data.topic}\nCategory: ${data.category}\nVoice style: ${data.voiceStyle}\n\nWrite the full reel script now. Return JSON only with keys: title, hook, problem, explanation, example, tip, cta, caption, hashtags (array of strings without '#'), thumbnailHook, pronunciationScript, voiceoverScript.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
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
    const parsed = JSON.parse(content);
    return parsed as {
      title: string;
      hook: string;
      problem: string;
      explanation: string;
      example: string;
      tip: string;
      cta: string;
      caption: string;
      hashtags: string[];
      thumbnailHook: string;
      pronunciationScript: string;
      voiceoverScript: string;
    };
  });

// ---- ElevenLabs v3 voices (curated for energetic creator) ----
const ELEVEN_VOICES: Record<string, string> = {
  energetic: "TX3LPaxmHKxFdv7VOQHJ", // Liam — energetic creator
  mentor: "JBFqnCBsd6RMkjVDRZzb",    // George — warm mentor
  calm: "EXAVITQu4vr4xnSDxMaL",      // Sarah — calm clear
  hype: "nPczCjzI2devNBz1zQrb",      // Brian — hype motivational
};

export const synthElevenLabs = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) throw new Error("ELEVENLABS_API_KEY not configured. Add it in project secrets.");
    const voiceId = ELEVEN_VOICES[data.voiceStyle] ?? ELEVEN_VOICES.energetic;

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: data.text,
          model_id: "eleven_v3",
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.8,
            style: 0.65,
            use_speaker_boost: true,
          },
        }),
      },
    );
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`ElevenLabs error ${res.status}: ${txt.slice(0, 200)}`);
    }
    const buf = await res.arrayBuffer();
    const base64 = Buffer.from(buf).toString("base64");
    return { dataUrl: `data:audio/mpeg;base64,${base64}`, engine: "elevenlabs" as const };
  });

const SARVAM_VOICES: Record<string, string> = {
  energetic: "anushka",
  mentor: "abhilash",
  calm: "vidya",
  hype: "manisha",
};

// Convert ElevenLabs-style expression tags into natural prosodic punctuation
// + pace/pitch hints so Sarvam sounds human, not robotic.
function humanizeTaggedText(raw: string): { text: string; pace: number; pitch: number } {
  let pace = 1.0;
  let pitch = 0;
  const lower = raw.toLowerCase();
  if (lower.includes("[excited]") || lower.includes("[hype]")) { pace = 1.12; pitch = 0.05; }
  else if (lower.includes("[whisper]") || lower.includes("[calm]")) { pace = 0.92; pitch = -0.05; }
  else if (lower.includes("[emphasis]")) { pace = 1.05; }

  const text = raw
    .replace(/\[pause\]/gi, ", ... ,")
    .replace(/\[long-pause\]/gi, ". ... .")
    .replace(/\[excited\]/gi, "")
    .replace(/\[whisper\]/gi, "")
    .replace(/\[laughs?\]/gi, "haha,")
    .replace(/\[emphasis\]/gi, "")
    .replace(/\[hype\]/gi, "")
    .replace(/\[calm\]/gi, "")
    .replace(/\[[^\]]+\]/g, "") // strip any other unknown tags
    .replace(/\s{2,}/g, " ")
    .trim();
  return { text, pace, pitch };
}

export const synthSarvam = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const key = process.env.SARVAM_API_KEY;
    if (!key) throw new Error("SARVAM_API_KEY not configured. Add it in project secrets.");
    const speaker = SARVAM_VOICES[data.voiceStyle] ?? "anushka";
    const { text, pace, pitch } = humanizeTaggedText(data.text);

    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: text.slice(0, 1500),
        target_language_code: "te-IN",
        speaker,
        model: "bulbul:v2",
        pitch,
        pace,
        loudness: 1.25,
        enable_preprocessing: true,
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Sarvam error ${res.status}: ${txt.slice(0, 200)}`);
    }
    const json = await res.json();
    const b64 = json.audios?.[0];
    if (!b64) throw new Error("Sarvam returned no audio");
    return { dataUrl: `data:audio/wav;base64,${b64}`, engine: "sarvam" as const };
  });

// ---- IndicParler-TTS (AI4Bharat, Apache 2.0 open-source) via HF Inference ----
// Natively accepts a "description" prompt → maps expression tags to real prosody.
const PARLER_DESC: Record<string, string> = {
  energetic: "Anushka speaks with a very excited, energetic and expressive tone, fast pace, high pitch, with clear audio quality and close-mic recording.",
  mentor: "Rohit speaks in a warm, friendly mentor tone, moderate pace, clear pronunciation, very close to the microphone, studio-quality recording.",
  calm: "Divya speaks in a calm, soft and clear tone, slow pace, gentle delivery, close mic, very clean audio.",
  hype: "Aditi speaks with a hyped, motivational, punchy delivery, fast pace, high energy, clear and close-mic studio audio.",
};

function tagsToParlerDescription(base: string, raw: string): string {
  const t = raw.toLowerCase();
  const extras: string[] = [];
  if (t.includes("[excited]")) extras.push("very excited and expressive");
  if (t.includes("[whisper]")) extras.push("with whispered, soft delivery in places");
  if (t.includes("[hype]")) extras.push("with hyped, motivational energy");
  if (t.includes("[emphasis]")) extras.push("emphasising key words strongly");
  if (t.includes("[laughs]") || t.includes("[laugh]")) extras.push("with light laughter");
  return extras.length ? `${base} The speaker is ${extras.join(", ")}.` : base;
}

export const synthIndicParler = createServerFn({ method: "POST" })
  .inputValidator(z.object({ text: z.string().min(1), voiceStyle: z.string() }))
  .handler(async ({ data }) => {
    const key = process.env.HF_TOKEN;
    if (!key) throw new Error("HF_TOKEN not configured. Add it in project secrets (huggingface.co/settings/tokens).");

    const baseDesc = PARLER_DESC[data.voiceStyle] ?? PARLER_DESC.energetic;
    const description = tagsToParlerDescription(baseDesc, data.text);
    // Strip tags from spoken text — Parler reads prompt for prosody separately.
    const spoken = data.text.replace(/\[[^\]]+\]/g, "").replace(/\s{2,}/g, " ").trim().slice(0, 1500);

    const res = await fetch(
      "https://api-inference.huggingface.co/models/ai4bharat/indic-parler-tts",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Accept: "audio/wav",
        },
        body: JSON.stringify({
          inputs: spoken,
          parameters: { description },
        }),
      },
    );
    if (!res.ok) {
      const txt = await res.text();
      if (res.status === 503) throw new Error("IndicParler model is loading on HuggingFace. Wait 20s and retry.");
      throw new Error(`IndicParler error ${res.status}: ${txt.slice(0, 200)}`);
    }
    const buf = await res.arrayBuffer();
    const base64 = Buffer.from(buf).toString("base64");
    return { dataUrl: `data:audio/wav;base64,${base64}`, engine: "parler" as const };
  });
