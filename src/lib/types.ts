export type Category = "AWS" | "Python" | "DevOps" | "GenAI" | "Cloud" | "Career";
export type VoiceStyle = "energetic" | "calm" | "mentor" | "hype" | "teacher" | "storyteller" | "news" | "telugu_mentor";
export type AudioEngine = "elevenlabs" | "minimax" | "sarvam" | "styletts2" | "xtts" | "melotts";

export interface ReelScript {
  id: string;
  topic: string;
  category: Category;
  voiceStyle: VoiceStyle;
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
  pronunciationScript: string; // for Sarvam Telugu
  voiceoverScript: string; // for ElevenLabs v3 (with [tags])
  audioDataUrl?: string;
  audioEngine?: AudioEngine;
  imageDataUrl?: string; // AI-generated background image (per topic)
  templateId?: TemplateId;
  scheduledAt?: string;
  createdAt: string;
}

export type TemplateId =
  | "saffron-indigo"
  | "gradient-bold"
  | "minimal-dark"
  | "neon-cyber"
  | "code-editor"
  | "notebook"
  | "glassmorphism"
  | "retro-vhs";

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  tagline: string;
  preview: { bg: string; accent: string; text: string };
}

export const TEMPLATES: TemplateMeta[] = [
  { id: "saffron-indigo", name: "Saffron Indigo", tagline: "InsightTrove brand", preview: { bg: "linear-gradient(135deg,#4338ca,#f59e0b)", accent: "#fbbf24", text: "#ffffff" } },
  { id: "gradient-bold", name: "Gradient Bold", tagline: "Loud & punchy", preview: { bg: "linear-gradient(135deg,#ec4899,#8b5cf6,#3b82f6)", accent: "#fde047", text: "#ffffff" } },
  { id: "minimal-dark", name: "Minimal Dark", tagline: "Apple-style cinema", preview: { bg: "#0a0a0a", accent: "#ffffff", text: "#ffffff" } },
  { id: "neon-cyber", name: "Neon Cyber", tagline: "Synthwave coder", preview: { bg: "#0d0221", accent: "#00f0ff", text: "#ff00e5" } },
  { id: "code-editor", name: "Code Editor", tagline: "VSCode dark+", preview: { bg: "#1e1e1e", accent: "#569cd6", text: "#d4d4d4" } },
  { id: "notebook", name: "Notebook Paper", tagline: "Handwritten study", preview: { bg: "#fef9e7", accent: "#dc2626", text: "#1f2937" } },
  { id: "glassmorphism", name: "Glass Aurora", tagline: "Frosted glass", preview: { bg: "linear-gradient(135deg,#7c3aed,#06b6d4)", accent: "#ffffff", text: "#ffffff" } },
  { id: "retro-vhs", name: "Retro VHS", tagline: "80s nostalgia", preview: { bg: "linear-gradient(180deg,#1a0033,#660066)", accent: "#ffea00", text: "#ff006e" } },
];

export const CATEGORIES: Category[] = ["AWS", "Python", "DevOps", "GenAI", "Cloud", "Career"];
export const VOICE_STYLES: { id: VoiceStyle; label: string; desc: string }[] = [
  { id: "energetic", label: "Energetic", desc: "Loud, hype, fast pace" },
  { id: "mentor", label: "Mentor", desc: "Warm Telugu anna vibe" },
  { id: "calm", label: "Calm", desc: "Soft, clear, educational" },
  { id: "hype", label: "Hype Beast", desc: "Big drops, motivational" },
];
