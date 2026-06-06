import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { ReelScript, TemplateId } from "@/lib/types";
import { TEMPLATES } from "@/lib/types";
import { TEMPLATE_PAINTERS, scriptSections } from "./templates";
import { Button } from "@/components/ui/button";
import { generateReelImage } from "@/lib/api/reels.functions";
import { upsertScript } from "@/lib/storage";
import { toast } from "sonner";

interface Props {
  script: ReelScript;
  onClose: () => void;
}

const W = 1080;
const H = 1920;

export function ReelRenderer({ script: initialScript, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [script, setScript] = useState<ReelScript>(initialScript);
  const [templateId, setTemplateId] = useState<TemplateId>(initialScript.templateId ?? "saffron-indigo");
  const [recording, setRecording] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const genImage = useServerFn(generateReelImage);
  const previewRafRef = useRef<number | null>(null);
  const previewStartRef = useRef<number>(0);

  // load AI background image when present
  useEffect(() => {
    if (!script.imageDataUrl) { bgImageRef.current = null; return; }
    const img = new Image();
    img.onload = () => { bgImageRef.current = img; };
    img.src = script.imageDataUrl;
  }, [script.imageDataUrl]);

  // single-frame preview loop
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const elapsed = now - t0;
      drawFrame(ctx, script, templateId, elapsed, 60_000, bgImageRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [script, templateId]);

  const handleGenerateImage = async () => {
    setGeneratingImage(true);
    try {
      const res = await genImage({ data: { topic: script.topic, category: script.category, style: "cinematic" } });
      const updated = { ...script, imageDataUrl: res.dataUrl };
      setScript(updated);
      upsertScript(updated);
      toast.success("AI background image generated");
    } catch (e: any) {
      toast.error(e?.message ?? "Image generation failed");
    } finally {
      setGeneratingImage(false);
    }
  };

  const startRender = async () => {
    if (!script.audioDataUrl) {
      alert("Generate audio first (Voice button).");
      return;
    }
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    // audio
    const audio = new Audio();
    audio.src = script.audioDataUrl;
    audio.crossOrigin = "anonymous";
    await new Promise<void>((r, j) => {
      audio.onloadedmetadata = () => r();
      audio.onerror = () => j(new Error("audio load failed"));
    });
    const durationSec = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30;
    const durationMs = durationSec * 1000;

    // audio context for mixing
    const AC = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    const ac = new AC();
    const src = ac.createMediaElementSource(audio);
    const dest = ac.createMediaStreamDestination();
    src.connect(dest);
    src.connect(ac.destination);

    const canvasStream = canvas.captureStream(30);
    const tracks = [...canvasStream.getVideoTracks(), ...dest.stream.getAudioTracks()];
    const stream = new MediaStream(tracks);

    const mime = MediaRecorder.isTypeSupported("video/mp4;codecs=h264,aac")
      ? "video/mp4;codecs=h264,aac"
      : MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<Blob>((r) => (rec.onstop = () => r(new Blob(chunks, { type: mime }))));

    setRecording(true);
    rec.start(100);
    audio.currentTime = 0;
    await audio.play();

    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - t0;
      drawFrame(ctx, script, templateId, elapsed, durationMs, bgImageRef.current);
      if (elapsed < durationMs) {
        raf = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(raf);
        try { rec.stop(); } catch {}
        audio.pause();
      }
    };
    raf = requestAnimationFrame(tick);

    const blob = await done;
    setRecording(false);
    const ext = mime.startsWith("video/mp4") ? "mp4" : "webm";
    const safeTitle = (script.title || "reel").replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 40);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeTitle}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    ac.close();
  };

  const togglePreview = () => {
    if (previewing) {
      setPreviewing(false);
      audioRef.current?.pause();
      return;
    }
    if (!script.audioDataUrl) return;
    setPreviewing(true);
    const a = audioRef.current!;
    a.currentTime = 0;
    a.play();
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
          <div>
            <h2 className="text-2xl font-bold brand-gradient-text">Render Reel</h2>
            <p className="text-sm text-muted-foreground">{script.title}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={handleGenerateImage} disabled={generatingImage}>
              {generatingImage ? "Generating…" : script.imageDataUrl ? "🖼 Regenerate AI image" : "🖼 Generate AI image"}
            </Button>
            <Button variant="secondary" onClick={togglePreview} disabled={!script.audioDataUrl}>
              {previewing ? "Stop preview" : "Preview"}
            </Button>
            <Button onClick={startRender} disabled={recording || !script.audioDataUrl}>
              {recording ? "Recording…" : "Render & download"}
            </Button>
            <Button variant="ghost" onClick={onClose}>Close</Button>
          </div>
        </div>

        {script.imageDataUrl && (
          <p className="text-xs text-muted-foreground mb-3">✓ AI background ready — visible on Saffron Indigo, Minimal Dark & Glass Aurora templates.</p>
        )}

        {!script.audioDataUrl && (
          <p className="text-sm text-accent mb-4">⚠ Generate audio first to enable rendering.</p>
        )}

        <audio ref={audioRef} src={script.audioDataUrl} onEnded={() => setPreviewing(false)} hidden />

        <div className="grid lg:grid-cols-[1fr_auto] gap-6">
          <div>
            <h3 className="text-sm uppercase tracking-wider text-muted-foreground mb-3 font-semibold">Pick a design</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTemplateId(t.id)}
                  className={`relative aspect-[9/16] rounded-lg overflow-hidden border-2 transition ${
                    templateId === t.id ? "border-accent ring-2 ring-accent/40" : "border-border hover:border-accent/50"
                  }`}
                  style={{ background: t.preview.bg }}
                >
                  <div className="absolute inset-0 flex flex-col items-center justify-end p-2 bg-gradient-to-t from-black/70 to-transparent">
                    <span className="text-xs font-bold" style={{ color: t.preview.text }}>{t.name}</span>
                    <span className="text-[10px] opacity-80" style={{ color: t.preview.text }}>{t.tagline}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm uppercase tracking-wider text-muted-foreground mb-3 font-semibold">Live preview</h3>
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              className="w-[270px] h-[480px] rounded-xl border border-border shadow-2xl"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  script: ReelScript,
  templateId: TemplateId,
  elapsedMs: number,
  totalMs: number,
  bgImage: HTMLImageElement | null,
) {
  const sections = scriptSections(script);
  const progress = Math.min(1, elapsedMs / totalMs);
  const idx = Math.min(sections.length - 1, Math.floor(progress * sections.length));
  const section = sections[idx];
  const sectionStart = (idx / sections.length) * totalMs;
  const sectionDur = totalMs / sections.length;
  const sectionProgress = Math.min(1, (elapsedMs - sectionStart) / sectionDur);

  const painter = TEMPLATE_PAINTERS[templateId];
  painter({ ctx, W, H, script, progress, section, sectionProgress, timeMs: elapsedMs, bgImage });
}
