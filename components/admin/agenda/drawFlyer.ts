import { shortClock, turnDay, wrapTimes } from "@/lib/agenda/turns";
import type { OpenDay } from "@/lib/agenda/types";

export const FLYER = { width: 1080, height: 1920 };

const LOGO = { y: 150, size: 320 };
const TITLE_Y = 560;
const ROWS = { top: 660, bottom: 1790, width: 900 };
const FONT = { max: 58, min: 26 };
const STARS: [x: number, y: number, radius: number, turn: number][] = [[170, 130, 105, -0.1], [95, 305, 62, 0.15], [228, 292, 46, -0.2], [935, 1600, 84, 0.25], [985, 1815, 98, -0.15], [770, 1835, 46, 0.1]];

const THEMES = {
  vino: { background: ["#3d0206", "#220003"], box: "#ffd0d3", ink: "#1f1416", title: "#3a0006", titleBox: "#ffd0d3", separator: "-", stars: true, split: true },
  rosa: { background: ["#fff3f6", "#f6b9cd"], box: "#ffffff", ink: "#3a1420", title: "#d81f72", titleBox: null, separator: " / ", stars: false, split: false },
  fotos: { background: ["#d9c7cc", "#b58a97"], box: "#f3e3e4", ink: "#3a1a1e", title: "#3a1a1e", titleBox: "#f3e3e4", separator: " / ", stars: false, split: false },
} as const;

export type FlyerTheme = keyof typeof THEMES;
type Fonts = { display: string; body: string };
type Flyer = { theme: FlyerTheme; title: string; days: OpenDay[]; logo: HTMLImageElement; photos: HTMLImageElement[]; fonts: Fonts };

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const [w, h] = [width / scale, height / scale];
  ctx.drawImage(image, (image.naturalWidth - w) / 2, (image.naturalHeight - h) / 2, w, h, x, y, width, height);
}

function drawPhotos(ctx: CanvasRenderingContext2D, photos: HTMLImageElement[]) {
  const rows = photos.length < 3 ? photos.map((p) => [p]) : [photos.slice(0, photos.length - 2), photos.slice(-2)];
  const height = FLYER.height / rows.length;
  rows.forEach((row, r) => row.forEach((photo, c) => drawCover(ctx, photo, (c * FLYER.width) / row.length, r * height, FLYER.width / row.length, height)));
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  const gold = ctx.createLinearGradient(-radius, -radius, radius, radius);
  gold.addColorStop(0, "#f3dc9a");
  gold.addColorStop(0.5, "#c0933f");
  gold.addColorStop(1, "#e9cb80");
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.clip();
  const glitter = ["#fff6d8", "#8a6424", "#f7e3a8", "#a87b30"];
  for (let i = 0; i < radius * 9; i++) {
    const angle = i * 2.39996;
    const distance = radius * Math.sqrt(i / (radius * 9));
    ctx.fillStyle = glitter[(i * 7 + (i >> 3)) % glitter.length];
    ctx.globalAlpha = 0.35 + ((i * 13) % 10) / 20;
    ctx.fillRect(Math.cos(angle) * distance, Math.sin(angle) * distance, 3, 3);
  }
  ctx.restore();
}

function drawBox(ctx: CanvasRenderingContext2D, color: string, y: number, width: number, height: number, radius: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect((FLYER.width - width) / 2, y, width, height, radius);
  ctx.fill();
}

export function drawFlyer(ctx: CanvasRenderingContext2D, { theme, title, days, logo, photos, fonts }: Flyer) {
  const { background, box, ink, title: titleInk, titleBox, separator, stars, split } = THEMES[theme];
  const center = FLYER.width / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const fill = ctx.createLinearGradient(0, 0, 0, FLYER.height);
  background.forEach((color, i) => fill.addColorStop(i, color));
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, FLYER.width, FLYER.height);
  if (theme === "fotos") drawPhotos(ctx, photos);
  if (stars) STARS.forEach((star) => drawStar(ctx, ...star));

  ctx.save();
  ctx.beginPath();
  ctx.arc(center, LOGO.y + LOGO.size / 2, LOGO.size / 2 - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(logo, center - LOGO.size / 2, LOGO.y, LOGO.size, LOGO.size);
  ctx.restore();

  ctx.font = `76px ${fonts.display}`;
  if (titleBox) drawBox(ctx, titleBox, TITLE_Y - 58, ctx.measureText(title).width + 72, 116, split ? 0 : 58);
  ctx.fillStyle = titleInk;
  ctx.fillText(title, center, TITLE_Y + 4);

  const layout = (size: number) => {
    const dayFont = split ? `${size}px ${fonts.display}` : `600 ${size}px ${fonts.body}`;
    const timeFont = split ? dayFont : `400 ${size}px ${fonts.body}`;
    const line = size * (split ? 1.62 : 1.36);
    const padding = split ? 0 : size * 0.42;
    ctx.font = timeFont;
    const rows = days.map(({ day, starts }) => {
      ctx.font = timeFont;
      const times = wrapTimes(starts.map(shortClock), separator, (text) => ctx.measureText(text).width <= ROWS.width - 72);
      return [{ text: turnDay(day), font: dayFont }, ...times.map((text) => ({ text, font: timeFont }))].map((l) => { ctx.font = l.font; return { ...l, width: ctx.measureText(l.text).width + 64 }; });
    });
    const height = rows.reduce((total, lines) => total + lines.length * line + padding * 2, 0);
    return { rows, line, padding, height, gap: size * 0.55 };
  };
  const available = ROWS.bottom - ROWS.top;
  let size = FONT.max;
  let plan = layout(size);
  while (size > FONT.min && plan.height + plan.gap * (days.length - 1) > available) plan = layout(--size);

  const gap = days.length > 1 ? Math.min(64, (available - plan.height) / (days.length - 1)) : 0;
  let y = ROWS.top + Math.max(0, (available - plan.height - gap * (days.length - 1)) / 3);
  for (const lines of plan.rows) {
    const height = lines.length * plan.line + plan.padding * 2;
    if (!split) drawBox(ctx, box, y, Math.max(...lines.map((l) => l.width)), height, 14);
    lines.forEach((l, i) => {
      const top = y + plan.padding + i * plan.line;
      if (split) drawBox(ctx, box, top, l.width, plan.line + 1, 0);
      ctx.font = l.font;
      ctx.fillStyle = ink;
      ctx.fillText(l.text, center, top + plan.line / 2 + 2);
    });
    y += height + gap;
  }
}
