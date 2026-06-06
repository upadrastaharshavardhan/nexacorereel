import type { ReelScript, TemplateId } from "@/lib/types";

// Each template is a 1080x1920 canvas painter. It receives the script + a
// progress value (0..1) representing where in the audio we are, and the
// current "section" key. Sections cycle through hook/problem/.../cta.

export type ReelSection = {
  key: "hook" | "problem" | "explanation" | "example" | "tip" | "cta";
  text: string;
  label: string;
};

export function scriptSections(s: ReelScript): ReelSection[] {
  return [
    { key: "hook", label: "HOOK", text: s.hook },
    { key: "problem", label: "PROBLEM", text: s.problem },
    { key: "explanation", label: "CORE IDEA", text: s.explanation },
    { key: "example", label: "EXAMPLE", text: s.example },
    { key: "tip", label: "PRO TIP", text: s.tip },
    { key: "cta", label: "FOLLOW", text: s.cta },
  ];
}

interface PaintArgs {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  script: ReelScript;
  progress: number; // 0..1 of audio
  section: ReelSection;
  sectionProgress: number; // 0..1 inside current section
  timeMs: number; // monotonic ms for animations
  bgImage?: HTMLImageElement | null; // AI-generated topic image
}

/** Draws an AI background image full-bleed with cover-fit + darken overlay. */
function paintAIBackground(ctx: CanvasRenderingContext2D, W: number, H: number, img: HTMLImageElement, darken = 0.45) {
  const ir = img.width / img.height;
  const cr = W / H;
  let dw = W, dh = H, dx = 0, dy = 0;
  if (ir > cr) { dh = H; dw = H * ir; dx = (W - dw) / 2; }
  else { dw = W; dh = W / ir; dy = (H - dh) / 2; }
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.fillStyle = `rgba(0,0,0,${darken})`;
  ctx.fillRect(0, 0, W, H);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawCenteredWrapped(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const lines = wrapText(ctx, text, maxWidth);
  const totalH = lines.length * lineHeight;
  let yy = y - totalH / 2 + lineHeight / 2;
  for (const ln of lines) {
    ctx.fillText(ln, x, yy);
    yy += lineHeight;
  }
}

function watermark(ctx: CanvasRenderingContext2D, W: number, H: number, color: string) {
  ctx.save();
  ctx.font = "600 32px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;
  ctx.textAlign = "right";
  ctx.fillText("@insighttrove.ai", W - 50, H - 60);
  ctx.restore();
}

// ============ TEMPLATE 1: Saffron Indigo (brand) ============
function paintSaffronIndigo({ ctx, W, H, script, section, timeMs, bgImage }: PaintArgs) {
  if (bgImage) {
    paintAIBackground(ctx, W, H, bgImage, 0.55);
  } else {
    const shift = (Math.sin(timeMs / 3000) + 1) / 2;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, `hsl(${250 + shift * 20}, 70%, 25%)`);
    g.addColorStop(0.5, `hsl(${280 + shift * 15}, 65%, 35%)`);
    g.addColorStop(1, `hsl(${35 + shift * 10}, 90%, 55%)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // soft blobs
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(W * 0.2, H * 0.3 + Math.sin(timeMs / 1500) * 30, 200, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // thumbnail hook badge
  ctx.fillStyle = "#fde047";
  ctx.font = "900 110px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  drawCenteredWrapped(ctx, script.thumbnailHook.toUpperCase(), W / 2, H * 0.22, W - 160, 120);

  // section label
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "700 38px Inter, system-ui, sans-serif";
  ctx.fillText(section.label, W / 2, H * 0.45);

  // section text
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 64px Inter, system-ui, sans-serif";
  drawCenteredWrapped(ctx, section.text, W / 2, H * 0.62, W - 160, 84);

  watermark(ctx, W, H, "#fde047");
}

// ============ TEMPLATE 2: Gradient Bold ============
function paintGradientBold({ ctx, W, H, script, section, timeMs }: PaintArgs) {
  const t = timeMs / 4000;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, `hsl(${320 + Math.sin(t) * 20}, 90%, 55%)`);
  g.addColorStop(0.5, `hsl(${270 + Math.cos(t) * 30}, 85%, 60%)`);
  g.addColorStop(1, `hsl(${210 + Math.sin(t * 1.3) * 25}, 90%, 55%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#fde047";
  ctx.font = "900 130px 'Impact', Inter, sans-serif";
  ctx.textAlign = "center";
  drawCenteredWrapped(ctx, script.thumbnailHook.toUpperCase(), W / 2, H * 0.22, W - 100, 140);

  ctx.fillStyle = "rgba(0,0,0,0.55)";
  const boxH = 700;
  ctx.fillRect(60, H * 0.45, W - 120, boxH);

  ctx.fillStyle = "#fde047";
  ctx.font = "800 44px Inter, sans-serif";
  ctx.fillText(`▸ ${section.label}`, W / 2, H * 0.45 + 90);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 60px Inter, sans-serif";
  drawCenteredWrapped(ctx, section.text, W / 2, H * 0.45 + 380, W - 220, 78);

  watermark(ctx, W, H, "#fde047");
}

// ============ TEMPLATE 3: Minimal Dark ============
function paintMinimalDark({ ctx, W, H, script, section, timeMs, bgImage }: PaintArgs) {
  if (bgImage) {
    paintAIBackground(ctx, W, H, bgImage, 0.65);
  } else {
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, W, H);
    // subtle grain
    ctx.globalAlpha = 0.04;
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // accent line
  const lineY = H * 0.4;
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(W / 2 - 60, lineY, 120, 4);

  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "500 32px 'SF Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(section.label.toLowerCase(), W / 2, lineY - 30);

  ctx.fillStyle = "#ffffff";
  ctx.font = "300 90px Georgia, 'Times New Roman', serif";
  drawCenteredWrapped(ctx, script.thumbnailHook, W / 2, H * 0.22, W - 200, 110);

  ctx.font = "400 56px Inter, sans-serif";
  drawCenteredWrapped(ctx, section.text, W / 2, H * 0.62, W - 200, 76);

  // bottom timestamp progress
  const p = Math.min(1, timeMs / 60000);
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fillRect(80, H - 100, W - 160, 3);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(80, H - 100, (W - 160) * p, 3);

  watermark(ctx, W, H, "rgba(255,255,255,0.6)");
}

// ============ TEMPLATE 4: Neon Cyber ============
function paintNeonCyber({ ctx, W, H, script, section, timeMs }: PaintArgs) {
  ctx.fillStyle = "#0d0221";
  ctx.fillRect(0, 0, W, H);

  // grid
  ctx.strokeStyle = "rgba(0,240,255,0.15)";
  ctx.lineWidth = 1;
  const off = (timeMs / 50) % 60;
  for (let x = -off; x < W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = -off; y < H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // neon hook
  ctx.shadowColor = "#ff00e5";
  ctx.shadowBlur = 40;
  ctx.fillStyle = "#ff00e5";
  ctx.font = "900 120px 'Courier New', monospace";
  ctx.textAlign = "center";
  drawCenteredWrapped(ctx, script.thumbnailHook.toUpperCase(), W / 2, H * 0.22, W - 140, 130);

  ctx.shadowColor = "#00f0ff";
  ctx.shadowBlur = 30;
  ctx.fillStyle = "#00f0ff";
  ctx.font = "700 40px 'Courier New', monospace";
  ctx.fillText(`> ${section.label}`, W / 2, H * 0.45);

  ctx.shadowBlur = 20;
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 58px 'Courier New', monospace";
  drawCenteredWrapped(ctx, section.text, W / 2, H * 0.62, W - 160, 76);
  ctx.shadowBlur = 0;

  watermark(ctx, W, H, "#00f0ff");
}

// ============ TEMPLATE 5: Code Editor ============
function paintCodeEditor({ ctx, W, H, script, section, timeMs }: PaintArgs) {
  ctx.fillStyle = "#1e1e1e";
  ctx.fillRect(0, 0, W, H);

  // title bar
  ctx.fillStyle = "#252526";
  ctx.fillRect(0, 0, W, 90);
  ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(60, 45, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#eab308"; ctx.beginPath(); ctx.arc(110, 45, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.arc(160, 45, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 32px 'SF Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(`reel.${script.category.toLowerCase()}.ts`, W / 2, 55);

  // line numbers + code
  const startY = 200;
  const lh = 80;
  const codeLines = [
    { n: "1", t: `// ${section.label.toLowerCase()}`, c: "#6a9955" },
    { n: "2", t: "", c: "#d4d4d4" },
  ];
  // wrap section text
  ctx.textAlign = "left";
  ctx.font = "600 48px 'SF Mono', monospace";
  const wrapped = wrapText(ctx, section.text, W - 260);
  wrapped.forEach((w, i) => codeLines.push({ n: String(3 + i), t: w, c: "#d4d4d4" }));
  codeLines.push({ n: String(codeLines.length + 1), t: "", c: "" });
  codeLines.push({ n: String(codeLines.length + 1), t: `// → ${script.thumbnailHook}`, c: "#ce9178" });

  codeLines.forEach((ln, i) => {
    const y = startY + i * lh;
    ctx.fillStyle = "#858585";
    ctx.font = "500 40px 'SF Mono', monospace";
    ctx.fillText(ln.n, 60, y);
    ctx.fillStyle = ln.c;
    ctx.font = "600 48px 'SF Mono', monospace";
    ctx.fillText(ln.t, 180, y);
  });

  // cursor blink
  if (Math.floor(timeMs / 500) % 2 === 0) {
    ctx.fillStyle = "#d4d4d4";
    ctx.fillRect(180, startY + (codeLines.length - 1) * lh - 50, 4, 60);
  }

  watermark(ctx, W, H, "#569cd6");
}

// ============ TEMPLATE 6: Notebook ============
function paintNotebook({ ctx, W, H, script, section }: PaintArgs) {
  ctx.fillStyle = "#fef9e7";
  ctx.fillRect(0, 0, W, H);

  // lines
  ctx.strokeStyle = "rgba(59,130,246,0.25)";
  ctx.lineWidth = 1.5;
  for (let y = 200; y < H; y += 70) {
    ctx.beginPath(); ctx.moveTo(100, y); ctx.lineTo(W - 60, y); ctx.stroke();
  }
  // red margin
  ctx.strokeStyle = "rgba(220,38,38,0.5)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(140, 0); ctx.lineTo(140, H); ctx.stroke();

  ctx.fillStyle = "#dc2626";
  ctx.font = "900 42px 'Caveat', 'Comic Sans MS', cursive";
  ctx.textAlign = "left";
  ctx.fillText(`★ ${section.label}`, 180, 240);

  ctx.fillStyle = "#1f2937";
  ctx.font = "700 66px 'Caveat', 'Comic Sans MS', cursive";
  ctx.textAlign = "center";
  drawCenteredWrapped(ctx, script.thumbnailHook, W / 2, H * 0.3, W - 280, 80);

  ctx.font = "500 56px 'Caveat', 'Comic Sans MS', cursive";
  drawCenteredWrapped(ctx, section.text, W / 2, H * 0.6, W - 280, 76);

  // doodle arrow
  ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W * 0.2, H * 0.78); ctx.quadraticCurveTo(W * 0.5, H * 0.85, W * 0.8, H * 0.78);
  ctx.stroke();

  watermark(ctx, W, H, "#dc2626");
}

// ============ TEMPLATE 7: Glassmorphism ============
function paintGlassmorphism({ ctx, W, H, script, section, timeMs, bgImage }: PaintArgs) {
  const t = timeMs / 5000;
  if (bgImage) {
    paintAIBackground(ctx, W, H, bgImage, 0.35);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, `hsl(${260 + Math.sin(t) * 40}, 85%, 50%)`);
    g.addColorStop(1, `hsl(${180 + Math.cos(t) * 30}, 80%, 45%)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // aurora blobs
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#ec4899";
    ctx.beginPath(); ctx.arc(W * 0.7, H * 0.3 + Math.sin(t * 2) * 50, 280, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#10b981";
    ctx.beginPath(); ctx.arc(W * 0.25, H * 0.75 + Math.cos(t * 1.5) * 60, 240, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // glass card
  const cx = 80, cy = H * 0.35, cw = W - 160, ch = H * 0.45;
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 2;
  const r = 40;
  ctx.beginPath();
  ctx.moveTo(cx + r, cy);
  ctx.lineTo(cx + cw - r, cy);
  ctx.quadraticCurveTo(cx + cw, cy, cx + cw, cy + r);
  ctx.lineTo(cx + cw, cy + ch - r);
  ctx.quadraticCurveTo(cx + cw, cy + ch, cx + cw - r, cy + ch);
  ctx.lineTo(cx + r, cy + ch);
  ctx.quadraticCurveTo(cx, cy + ch, cx, cy + ch - r);
  ctx.lineTo(cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "700 36px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(section.label, W / 2, cy + 90);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 60px Inter, sans-serif";
  drawCenteredWrapped(ctx, section.text, W / 2, cy + ch / 2 + 40, cw - 100, 78);

  // hook above
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 88px Inter, sans-serif";
  drawCenteredWrapped(ctx, script.thumbnailHook, W / 2, H * 0.18, W - 160, 100);

  watermark(ctx, W, H, "#ffffff");
}

// ============ TEMPLATE 8: Retro VHS ============
function paintRetroVHS({ ctx, W, H, script, section, timeMs }: PaintArgs) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1a0033");
  g.addColorStop(1, "#660066");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // scanlines
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);

  // VHS noise
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "#ff00ff" : "#00ffff";
    ctx.fillRect(0, Math.random() * H, W, 2);
  }
  ctx.globalAlpha = 1;

  // chromatic split hook
  const ht = script.thumbnailHook.toUpperCase();
  ctx.font = "900 130px 'Impact', Inter, sans-serif";
  ctx.textAlign = "center";
  const wobble = Math.sin(timeMs / 200) * 4;
  ctx.fillStyle = "#00ffff"; drawCenteredWrapped(ctx, ht, W / 2 - 6 + wobble, H * 0.22, W - 100, 140);
  ctx.fillStyle = "#ff006e"; drawCenteredWrapped(ctx, ht, W / 2 + 6 - wobble, H * 0.22, W - 100, 140);
  ctx.fillStyle = "#ffea00"; drawCenteredWrapped(ctx, ht, W / 2, H * 0.22, W - 100, 140);

  // section
  ctx.fillStyle = "#ffea00";
  ctx.font = "800 44px 'Courier New', monospace";
  ctx.fillText(`▶ ${section.label} ◀`, W / 2, H * 0.45);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 58px 'Courier New', monospace";
  drawCenteredWrapped(ctx, section.text, W / 2, H * 0.62, W - 140, 76);

  // VHS REC indicator
  if (Math.floor(timeMs / 800) % 2 === 0) {
    ctx.fillStyle = "#ff0040";
    ctx.beginPath(); ctx.arc(80, 80, 22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#ffea00";
  ctx.font = "700 32px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("REC ● PLAY", 120, 92);

  watermark(ctx, W, H, "#ffea00");
}

export const TEMPLATE_PAINTERS: Record<TemplateId, (args: PaintArgs) => void> = {
  "saffron-indigo": paintSaffronIndigo,
  "gradient-bold": paintGradientBold,
  "minimal-dark": paintMinimalDark,
  "neon-cyber": paintNeonCyber,
  "code-editor": paintCodeEditor,
  notebook: paintNotebook,
  glassmorphism: paintGlassmorphism,
  "retro-vhs": paintRetroVHS,
};
