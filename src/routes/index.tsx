import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  generateReelScript,
  synthElevenLabs,
  synthMiniMax,
  synthSarvam,
  synthStyleTTS2,
  synthXTTSv2,
  synthMeloTTS,
  synthAuto,
} from "@/lib/api/reels.functions";
import { CATEGORIES, TEMPLATES, VOICE_STYLES, type Category, type ReelScript, type TemplateId, type VoiceStyle, type AudioEngine } from "@/lib/types";
import { deleteScript, loadScripts, upsertScript } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ReelRenderer } from "@/components/reel/reel-renderer";
import { toast, Toaster } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "InsightTrove AI — Telugu Reels Studio" },
      { name: "description", content: "AI-powered Telugu tech reel studio for AWS, Python, DevOps, GenAI, Cloud & Career. Generate scripts, voice, and reels." },
      { property: "og:title", content: "InsightTrove AI — Telugu Reels Studio" },
      { property: "og:description", content: "The #1 Telugu tech learning creator toolkit. Script → Voice → Reel in 2 minutes." },
    ],
  }),
  component: Studio,
});

type Tab = "generate" | "library" | "schedule";

function Studio() {
  const [tab, setTab] = useState<Tab>("generate");
  const [scripts, setScripts] = useState<ReelScript[]>([]);
  const [renderTarget, setRenderTarget] = useState<ReelScript | null>(null);

  useEffect(() => { setScripts(loadScripts()); }, []);
  const refresh = () => setScripts(loadScripts());

  return (
    <div className="min-h-screen">
      <Toaster theme="dark" position="top-right" richColors />
      <header className="border-b border-border/50 backdrop-blur-md sticky top-0 z-30 bg-background/80">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-xl brand-gradient grid place-items-center font-black text-lg shadow-lg shadow-primary/30">IT</div>
            <div>
              <h1 className="text-xl font-black tracking-tight">InsightTrove <span className="brand-gradient-text">AI</span></h1>
              <p className="text-xs text-muted-foreground">Telugu Tech Mentor · @insighttrove.ai</p>
            </div>
          </div>
          <nav className="flex gap-1 bg-card/60 rounded-xl p-1 border border-border/60">
            {(["generate", "library", "schedule"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 text-sm font-semibold rounded-lg capitalize transition ${
                  tab === t ? "brand-gradient text-white shadow" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {tab === "generate" && <GenerateTab onCreated={refresh} />}
        {tab === "library" && <LibraryTab scripts={scripts} onChange={refresh} onRender={setRenderTarget} />}
        {tab === "schedule" && <ScheduleTab scripts={scripts} />}
      </main>

      {renderTarget && (
        <ReelRenderer
          script={renderTarget}
          onClose={() => { setRenderTarget(null); refresh(); }}
        />
      )}
    </div>
  );
}

// =================== GENERATE ===================
function GenerateTab({ onCreated }: { onCreated: () => void }) {
  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState<Category>("AWS");
  const [voiceStyle, setVoiceStyle] = useState<VoiceStyle>("energetic");
  const [loading, setLoading] = useState(false);
  const gen = useServerFn(generateReelScript);

  const handleGen = async () => {
    if (!topic.trim()) return toast.error("Enter a topic");
    setLoading(true);
    try {
      const r = await gen({ data: { topic, category, voiceStyle } });
      const script: ReelScript = {
        id: crypto.randomUUID(),
        topic, category, voiceStyle,
        title: r.title, hook: r.hook, problem: r.problem,
        explanation: r.explanation, example: r.example, tip: r.tip, cta: r.cta,
        caption: r.caption, hashtags: r.hashtags, thumbnailHook: r.thumbnailHook,
        pronunciationScript: r.pronunciationScript,
        voiceoverScript: r.voiceoverScript,
        createdAt: new Date().toISOString(),
        templateId: "saffron-indigo",
      };
      upsertScript(script);
      onCreated();
      toast.success("Script ready! Check Library.");
      setTopic("");
    } catch (e: any) {
      toast.error(e?.message ?? "Generation failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-8">
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-black mb-2">Generate a Reel Script</h2>
          <p className="text-muted-foreground">Tanglish script · caption · hashtags · voiceover-ready in ~10s</p>
        </div>

        <div className="space-y-4 p-6 rounded-2xl bg-card/60 border border-border/60 backdrop-blur">
          <div>
            <label className="text-sm font-semibold mb-2 block">Topic</label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. AWS Lambda cold start ela fix cheyyali"
              className="text-base"
            />
          </div>

          <div>
            <label className="text-sm font-semibold mb-2 block">Category</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                    category === c ? "brand-gradient text-white" : "bg-muted hover:bg-muted/70 text-foreground"
                  }`}
                >{c}</button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold mb-2 block">Voice style</label>
            <div className="grid grid-cols-2 gap-2">
              {VOICE_STYLES.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setVoiceStyle(v.id)}
                  className={`p-3 rounded-lg text-left transition border ${
                    voiceStyle === v.id ? "border-accent bg-accent/10" : "border-border bg-muted/40 hover:bg-muted"
                  }`}
                >
                  <div className="font-bold text-sm">{v.label}</div>
                  <div className="text-xs text-muted-foreground">{v.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <Button onClick={handleGen} disabled={loading} className="w-full brand-gradient text-white font-bold text-base py-6">
            {loading ? "Generating with Gemini 2.5 Pro…" : "✨ Generate script"}
          </Button>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="p-5 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/10 border border-accent/30">
          <h3 className="font-bold mb-2">Brand DNA</h3>
          <ul className="text-sm text-muted-foreground space-y-1.5">
            <li>• Telugu mentor "anna" tone</li>
            <li>• Beginner-friendly, no fake hype</li>
            <li>• Tanglish + real examples</li>
            <li>• 60-sec reel arc baked in</li>
          </ul>
        </div>
        <div className="p-5 rounded-2xl bg-card/60 border border-border/60">
          <h3 className="font-bold mb-2 text-sm">8 reel design templates</h3>
          <div className="grid grid-cols-4 gap-1.5">
            {TEMPLATES.map((t) => (
              <div key={t.id} className="aspect-[9/16] rounded text-[7px] grid place-items-end p-1 text-white font-bold" style={{ background: t.preview.bg }}>
                {t.name.split(" ")[0]}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

// =================== LIBRARY ===================
function LibraryTab({ scripts, onChange, onRender }: { scripts: ReelScript[]; onChange: () => void; onRender: (s: ReelScript) => void }) {
  if (scripts.length === 0) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold mb-2">No scripts yet</h2>
        <p className="text-muted-foreground">Generate your first reel script in the Generate tab.</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <h2 className="text-3xl font-black mb-4">Library <span className="text-muted-foreground text-lg font-normal">· {scripts.length}</span></h2>
      <div className="space-y-3">
        {scripts.map((s) => <ScriptCard key={s.id} script={s} onChange={onChange} onRender={onRender} />)}
      </div>
    </div>
  );
}

function ScriptCard({ script, onChange, onRender }: { script: ReelScript; onChange: () => void; onRender: (s: ReelScript) => void }) {
  const [open, setOpen] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState<"" | "elevenlabs" | "sarvam" | "parler">("");
  const eleven = useServerFn(synthElevenLabs);
  const sarvam = useServerFn(synthSarvam);
  const [voiceLoading, setVoiceLoading] = useState<AudioEngine | "auto" | "">("");
  const eleven = useServerFn(synthElevenLabs);
  const minimax = useServerFn(synthMiniMax);
  const sarvam = useServerFn(synthSarvam);
  const styletts2 = useServerFn(synthStyleTTS2);
  const xtts = useServerFn(synthXTTSv2);
  const melo = useServerFn(synthMeloTTS);
  const auto = useServerFn(synthAuto);

  const ENGINE_LABEL: Record<AudioEngine, string> = {
    elevenlabs: "🎙 ElevenLabs v3",
    minimax: "✨ MiniMax HD",
    sarvam: "🇮🇳 Sarvam TE+",
    styletts2: "🪶 StyleTTS2",
    xtts: "🧬 XTTS v2",
    melotts: "⚡ MeloTTS",
  };

  const handleVoice = async (engine: AudioEngine) => {
    setVoiceLoading(engine);
    try {
      const text = engine === "sarvam" ? script.pronunciationScript : script.voiceoverScript;
      const fn = engine === "elevenlabs" ? eleven
        : engine === "minimax" ? minimax
        : engine === "sarvam" ? sarvam
        : engine === "styletts2" ? styletts2
        : engine === "xtts" ? xtts
        : melo;
      const r = await fn({ data: { text, voiceStyle: script.voiceStyle } });
      upsertScript({ ...script, audioDataUrl: r.dataUrl, audioEngine: engine });
      onChange();
      toast.success(`${ENGINE_LABEL[engine]} audio ready`);
    } catch (e: any) {
      toast.error(e?.message ?? "Voice generation failed");
    } finally { setVoiceLoading(""); }
  };

  const handleAuto = async () => {
    setVoiceLoading("auto");
    try {
      const r = await auto({ data: {
        voiceoverScript: script.voiceoverScript,
        pronunciationScript: script.pronunciationScript,
        voiceStyle: script.voiceStyle,
        preferTelugu: script.voiceStyle === "telugu_mentor",
      } });
      upsertScript({ ...script, audioDataUrl: r.dataUrl, audioEngine: r.engine as AudioEngine });
      onChange();
      toast.success(`Auto picked ${r.engine}`);
    } catch (e: any) {
      toast.error(e?.message ?? "All engines failed");
    } finally { setVoiceLoading(""); }
  };

  const schedule = () => {
    const v = prompt("Schedule date+time (YYYY-MM-DD HH:mm)", new Date().toISOString().slice(0, 16).replace("T", " "));
    if (!v) return;
    const d = new Date(v.replace(" ", "T"));
    if (isNaN(d.getTime())) return toast.error("Invalid date");
    upsertScript({ ...script, scheduledAt: d.toISOString() });
    onChange();
    toast.success("Scheduled");
  };

  const remove = () => {
    if (!confirm("Delete this script?")) return;
    deleteScript(script.id);
    onChange();
  };

  const copy = (label: string, text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  const fullCaption = `${script.caption}\n\n${script.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}`;

  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden">
      <div className="p-5 flex items-start gap-4 flex-wrap">
        <div className="flex-1 min-w-[240px]">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <span className="px-2 py-0.5 rounded brand-gradient text-white font-semibold">{script.category}</span>
            <span>{script.voiceStyle}</span>
            {script.audioEngine && <span className="px-2 py-0.5 rounded bg-accent/20 text-accent">🔊 {script.audioEngine}</span>}
            {script.scheduledAt && <span>· 📅 {new Date(script.scheduledAt).toLocaleString()}</span>}
          </div>
          <h3 className="font-bold text-lg">{script.title}</h3>
          <p className="text-sm text-muted-foreground line-clamp-1">{script.hook}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="brand-gradient text-white" onClick={handleAuto} disabled={!!voiceLoading} title="Auto-pick best available engine (preferred order)">
            {voiceLoading === "auto" ? "…" : "⚡ Auto best"}
          </Button>
          {(Object.keys(ENGINE_LABEL) as AudioEngine[]).map((e) => (
            <Button key={e} size="sm" variant="secondary" onClick={() => handleVoice(e)} disabled={!!voiceLoading} title={e}>
              {voiceLoading === e ? "…" : ENGINE_LABEL[e]}
            </Button>
          ))}
          <Button size="sm" className="brand-gradient text-white" onClick={() => onRender(script)}>🎬 Render reel</Button>
          <Button size="sm" variant="ghost" onClick={() => setOpen((x) => !x)}>{open ? "Hide" : "Open"}</Button>
        </div>
      </div>

      {open && (
        <div className="px-5 pb-5 space-y-3 border-t border-border/40 pt-4">
          {script.audioDataUrl && (
            <audio controls src={script.audioDataUrl} className="w-full" />
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <Section label="Hook" text={script.hook} onCopy={copy} />
            <Section label="Problem" text={script.problem} onCopy={copy} />
            <Section label="Explanation" text={script.explanation} onCopy={copy} />
            <Section label="Example" text={script.example} onCopy={copy} />
            <Section label="Pro Tip" text={script.tip} onCopy={copy} />
            <Section label="CTA" text={script.cta} onCopy={copy} />
          </div>

          <Section label="Thumbnail Hook" text={script.thumbnailHook} onCopy={copy} />
          <Section label="Caption + Hashtags (paste in Instagram)" text={fullCaption} onCopy={copy} multiline />
          <Section label="Voiceover script (ElevenLabs v3 with tags)" text={script.voiceoverScript} onCopy={copy} multiline />
          <Section label="Pronunciation script (Telugu for Sarvam)" text={script.pronunciationScript} onCopy={copy} multiline />

          <div className="flex gap-2 pt-2">
            <Button size="sm" variant="secondary" onClick={schedule}>📅 Schedule</Button>
            <Button size="sm" variant="ghost" className="text-destructive ml-auto" onClick={remove}>Delete</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ label, text, onCopy, multiline }: { label: string; text: string; onCopy: (l: string, t: string) => void; multiline?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/40 border border-border/40 p-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] uppercase tracking-wider font-bold text-accent">{label}</span>
        <button onClick={() => onCopy(label, text)} className="text-xs text-muted-foreground hover:text-foreground">copy</button>
      </div>
      {multiline ? (
        <Textarea readOnly value={text} className="text-sm bg-transparent border-0 px-0 min-h-[80px] resize-none" />
      ) : (
        <p className="text-sm">{text}</p>
      )}
    </div>
  );
}

// =================== SCHEDULE ===================
function ScheduleTab({ scripts }: { scripts: ReelScript[] }) {
  const scheduled = useMemo(
    () => scripts.filter((s) => s.scheduledAt).sort((a, b) => (a.scheduledAt! < b.scheduledAt! ? -1 : 1)),
    [scripts],
  );
  const grouped = useMemo(() => {
    const m = new Map<string, ReelScript[]>();
    for (const s of scheduled) {
      const d = new Date(s.scheduledAt!).toDateString();
      if (!m.has(d)) m.set(d, []);
      m.get(d)!.push(s);
    }
    return Array.from(m.entries());
  }, [scheduled]);

  if (scheduled.length === 0) {
    return <div className="text-center py-20 text-muted-foreground">No scheduled reels yet.</div>;
  }
  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-black">Schedule</h2>
      {grouped.map(([day, list]) => (
        <div key={day}>
          <h3 className="text-sm uppercase tracking-wider font-bold text-accent mb-2">{day}</h3>
          <div className="space-y-2">
            {list.map((s) => (
              <div key={s.id} className="p-4 rounded-lg bg-card/60 border border-border/60 flex justify-between gap-3 flex-wrap">
                <div>
                  <div className="text-xs text-muted-foreground">{new Date(s.scheduledAt!).toLocaleTimeString()}</div>
                  <div className="font-bold">{s.title}</div>
                </div>
                <span className="text-xs px-2 py-1 rounded brand-gradient text-white self-start">{s.category}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
