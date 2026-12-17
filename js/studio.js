import { CONCEPTS, analyzePixels, cleanName, scoreConcept, rankConcepts } from "./metrics.js";
import { UNLOCK } from "./monetize-config.js";

const PORTRAIT = { w: 800, h: 1000 };
const SLEEVE = { w: 800, h: 800 };
const SQUARE_IDS = new Set(["vinyl", "single"]);

const BOKEH = [
  { x: 0.18, y: 0.22, r: 0.2, c: [249, 99, 2] },
  { x: 0.78, y: 0.18, r: 0.14, c: [255, 206, 120] },
  { x: 0.62, y: 0.72, r: 0.18, c: [180, 60, 0] },
  { x: 0.3, y: 0.78, r: 0.12, c: [255, 170, 70] },
  { x: 0.88, y: 0.48, r: 0.1, c: [249, 99, 2] },
];

function clamp255(v) {
  if (v < 0) return 0;
  if (v > 255) return 255;
  return v;
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function smooth(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function makeRand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fresh(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  return { c, ctx };
}

function cover(ctx, img, w, h, ax = 0.5, ay = 0.28) {
  const ir = img.width / img.height;
  const cr = w / h;
  let dw;
  let dh;
  let dx;
  let dy;
  if (ir > cr) {
    dh = h;
    dw = h * ir;
    dx = (w - dw) * ax;
    dy = 0;
  } else {
    dw = w;
    dh = w / ir;
    dx = 0;
    dy = (h - dh) * ay;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function bokehAt(x, y, w, h) {
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  for (const spot of BOKEH) {
    const dx = x / w - spot.x;
    const dy = y / h - spot.y;
    const d = Math.sqrt(dx * dx + dy * dy) / spot.r;
    if (d < 1) {
      const k = (1 - d) * (1 - d);
      r += spot.c[0] * k;
      g += spot.c[1] * k;
      b += spot.c[2] * k;
      a += k;
    }
  }
  if (a <= 0) return null;
  return [r / a, g / a, b / a, Math.min(1, a)];
}

function grain(data, amount, seed) {
  const rnd = makeRand(seed);
  for (let i = 0; i < data.length; i += 4) {
    const g = (rnd() - 0.5) * amount;
    data[i] = clamp255(data[i] + g);
    data[i + 1] = clamp255(data[i + 1] + g);
    data[i + 2] = clamp255(data[i + 2] + g);
  }
}

function sizeFor(id) {
  return SQUARE_IDS.has(id) ? SLEEVE : PORTRAIT;
}

function exportSize(id, longEdge) {
  const base = sizeFor(id);
  const scale = longEdge / Math.max(base.w, base.h);
  return { w: Math.round(base.w * scale), h: Math.round(base.h * scale) };
}

function grade(id, img, size) {
  const { w, h } = size || sizeFor(id);
  const { c, ctx } = fresh(w, h);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  cover(ctx, img, w, h, id === "noir" ? 0.62 : 0.5, 0.3);
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  if (id === "noir") gradeNoir(data, w, h);
  else if (id === "poster") gradePoster(data, w, h);
  else if (id === "neon") gradeNeon(data, w, h);
  else if (id === "editorial") gradeEditorial(data, w, h);
  else if (id === "wedding") gradeWedding(data, w, h);
  else if (id === "single") gradeSingle(data, w, h);
  else if (id === "birthday") gradeBirthday(data, w, h);
  else gradeVinyl(data, w, h);
  ctx.putImageData(image, 0, 0);
  if (id === "editorial") {
    const gloss = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    gloss.addColorStop(0, "rgba(255,236,210,0.28)");
    gloss.addColorStop(1, "rgba(255,236,210,0)");
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }
  if (id === "vinyl") {
    const rnd = makeRand(99);
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = "#4a2c16";
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i += 1) {
      const y = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(rnd() * w * 0.2, y);
      ctx.lineTo(w * (0.4 + rnd() * 0.6), y + (rnd() - 0.5) * 6);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 220; i += 1) {
      ctx.fillStyle = rnd() > 0.5 ? "#2a170c" : "#e6d2b4";
      ctx.fillRect(rnd() * w, rnd() * h, 1.2, 1.2);
    }
    ctx.globalAlpha = 1;
  }
  return c;
}

function gradeNoir(data, w, h) {
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const yv = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      let n = yv / 255;
      n = (n - 0.46) * 1.7 + 0.46;
      if (n < 0) n = 0;
      else if (n > 1) n = 1;
      if (n < 0.14) n = (n / 0.14) ** 2 * 0.14;
      const dx = (x / w - 0.66) * 1.15;
      const dy = y / h - 0.38;
      const d = Math.sqrt(dx * dx + dy * dy);
      const key = Math.max(0.28, Math.min(1.18, 1.16 - d * 1.25));
      const v = clamp255(n * key * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
  }
  grain(data, 16, 11);
}

function gradePoster(data, w, h) {
  const shadow = [16, 6, 2];
  const mid = [249, 99, 2];
  const high = [255, 216, 150];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const yv = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      let n = yv / 255;
      n = (n - 0.5) * 1.32 + 0.5;
      if (n < 0) n = 0;
      else if (n > 1) n = 1;
      const tone = n < 0.52 ? mix(shadow, mid, smooth(n / 0.52)) : mix(mid, high, smooth((n - 0.52) / 0.48));
      let r = tone[0];
      let g = tone[1];
      let b = tone[2];
      if (n < 0.24) {
        const spot = bokehAt(x, y, w, h);
        if (spot) {
          const t = (0.24 - n) / 0.24 * 0.85 * spot[3];
          r = r * (1 - t) + spot[0] * t;
          g = g * (1 - t) + spot[1] * t;
          b = b * (1 - t) + spot[2] * t;
        }
      }
      data[i] = clamp255(r);
      data[i + 1] = clamp255(g);
      data[i + 2] = clamp255(b);
    }
  }
  grain(data, 12, 21);
}

function gradeNeon(data, w, h) {
  const lum = new Float32Array(w * h);
  for (let p = 0, i = 0; p < lum.length; p += 1, i += 4) {
    lum[p] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  const at = (x, y) => {
    const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
    const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
    return lum[cy * w + cx];
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      let n = lum[y * w + x] / 255;
      n = (n - 0.5) * 1.28 + 0.42;
      if (n < 0) n = 0;
      else if (n > 1) n = 1;
      n = n ** 1.08 * 0.62;
      let r = n * 255 * 0.72;
      let g = n * 255 * 0.42;
      let b = n * 255 * 0.7;
      const gx = -at(x - 1, y - 1) + at(x + 1, y - 1) - 2 * at(x - 1, y) + 2 * at(x + 1, y) - at(x - 1, y + 1) + at(x + 1, y + 1);
      const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      const mag = Math.hypot(gx, gy);
      const edge = Math.max(0, Math.min(1, (mag - 90) / 160));
      if (edge > 0) {
        if (gx <= 0) {
          r += 230 * edge;
          b += 170 * edge;
          g += 20 * edge;
        } else {
          r += 255 * edge;
          g += 150 * edge;
          b += 20 * edge;
        }
      }
      data[i] = clamp255(r);
      data[i + 1] = clamp255(g);
      data[i + 2] = clamp255(b);
    }
  }
  grain(data, 18, 33);
}

function gradeEditorial(data, w, h) {
  for (let i = 0; i < data.length; i += 4) {
    const yv = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    let n = yv / 255;
    n = (n - 0.5) * 1.16 + 0.54;
    if (n < 0) n = 0;
    else if (n > 1) n = 1;
    data[i] = clamp255(n * 255 * 1.14 + 18);
    data[i + 1] = clamp255(n * 255 * 0.94 + 10);
    data[i + 2] = clamp255(n * 255 * 0.66);
  }
  grain(data, 10, 41);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (x / w - 0.5) * 1.3;
      const dy = (y / h - 0.42) * 1.15;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const m = 1 - 0.38 * d ** 1.6;
      const i = (y * w + x) * 4;
      data[i] = clamp255(data[i] * m);
      data[i + 1] = clamp255(data[i + 1] * m);
      data[i + 2] = clamp255(data[i + 2] * m);
    }
  }
}

function gradeVinyl(data, w, h) {
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const yv = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      let n = 0.5 + (yv / 255 - 0.5) * 0.82;
      n = 0.09 + Math.max(0, Math.min(1, n)) * 0.82;
      const dx = x / w - 0.5;
      const dy = y / h - 0.5;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 1.35);
      const wear = 1 - 0.28 * d ** 1.4;
      data[i] = clamp255((n * 255 * 1.08 + 14) * wear);
      data[i + 1] = clamp255((n * 255 * 0.9 + 8) * wear);
      data[i + 2] = clamp255(n * 255 * 0.66 * wear);
    }
  }
  grain(data, 26, 55);
}

function gradeWedding(data, w, h) {
  const shadow = [62, 44, 28];
  const mid = [196, 158, 104];
  const high = [255, 248, 236];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const yv = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      let n = yv / 255;
      n = (n - 0.5) * 1.12 + 0.56;
      if (n < 0) n = 0;
      else if (n > 1) n = 1;
      const tone = n < 0.5 ? mix(shadow, mid, smooth(n / 0.5)) : mix(mid, high, smooth((n - 0.5) / 0.5));
      const dx = (x / w - 0.5) * 1.2;
      const dy = (y / h - 0.4) * 1.1;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const m = 1 - 0.28 * d ** 1.5;
      data[i] = clamp255(tone[0] * m);
      data[i + 1] = clamp255(tone[1] * m);
      data[i + 2] = clamp255(tone[2] * m);
    }
  }
  grain(data, 8, 71);
}

function gradeSingle(data, w, h) {
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const yv = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      let n = yv / 255;
      n = (n - 0.48) * 1.45 + 0.46;
      if (n < 0) n = 0;
      else if (n > 1) n = 1;
      data[i] = clamp255(n * 255 * 1.05 + 12);
      data[i + 1] = clamp255(n * 255 * 0.9);
      data[i + 2] = clamp255(n * 255 * 0.72);
    }
  }
  grain(data, 14, 81);
}

function gradeBirthday(data, w, h) {
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const yv = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      let n = yv / 255;
      n = (n - 0.5) * 1.18 + 0.58;
      if (n < 0) n = 0;
      else if (n > 1) n = 1;
      const dx = x / w - 0.5;
      const dy = y / h - 0.38;
      const glow = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 1.5);
      data[i] = clamp255(n * 230 + 28 + glow * 36);
      data[i + 1] = clamp255(n * 196 + 18 + glow * 24);
      data[i + 2] = clamp255(n * 150 + glow * 10);
    }
  }
  grain(data, 9, 91);
}

function drawTracked(ctx, text, x, y, tracking, align) {
  const chars = [...text];
  if (!chars.length) return 0;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
  let cx = x;
  if (align === "center") cx = x - total / 2;
  if (align === "right") cx = x - total;
  const prev = ctx.textAlign;
  ctx.textAlign = "left";
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cx, y);
    cx += widths[i] + tracking;
  });
  ctx.textAlign = prev;
  return total;
}

function scrim(ctx, w, h, from, to, height, top) {
  const g = ctx.createLinearGradient(0, top ? 0 : h - height, 0, top ? height : h);
  g.addColorStop(0, top ? from : to);
  g.addColorStop(1, top ? to : from);
  ctx.fillStyle = g;
  ctx.fillRect(0, top ? 0 : h - height, w, height);
}

function overlay(ctx, id, w, h, name, logo, brand = {}) {
  const label = name ? name.toLocaleUpperCase() : "";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  if (id === "noir") {
    const fade = ctx.createLinearGradient(0, 0, w * 0.46, 0);
    fade.addColorStop(0, "rgba(0,0,0,0.78)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.shadowBlur = 0;
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w * 0.46, h);
    if (label) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      const size = label.length > 12 ? 34 : label.length > 8 ? 42 : 54;
      const track = label.length > 10 ? 8 : 16;
      ctx.font = `500 ${size}px Outfit, sans-serif`;
      drawTracked(ctx, label, 36, h * 0.5, track, "left");
    }
  } else if (id === "poster") {
    ctx.shadowBlur = 0;
    scrim(ctx, w, h, "rgba(0,0,0,0.55)", "rgba(0,0,0,0)", h * 0.22, true);
    scrim(ctx, w, h, "rgba(0,0,0,0.78)", "rgba(0,0,0,0)", h * 0.34, false);
    ctx.strokeStyle = "rgba(240,195,106,0.85)";
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.strokeStyle = "rgba(249,99,2,0.9)";
    ctx.strokeRect(30, 30, w - 60, h - 60);
    ctx.fillStyle = "#f0c36a";
    ctx.font = "600 18px Outfit, sans-serif";
    ctx.shadowBlur = 8;
    drawTracked(ctx, "MELOCLEF LIVE", 48, 78, 6, "left");
    if (logo) ctx.drawImage(logo, 48, 108, 168, 52);
    ctx.fillStyle = "#fff8f2";
    ctx.textAlign = "left";
    ctx.shadowBlur = 0;
    if (brand.event) {
      ctx.fillStyle = "#F96302";
      ctx.font = "700 16px Outfit, sans-serif";
      drawTracked(ctx, "I'M GOING TO", 48, h - 210, 3, "left");
      ctx.fillStyle = "#fff8f2";
      ctx.font = "400 68px 'Bebas Neue', sans-serif";
      const eventLine = brand.event.toLocaleUpperCase();
      const eventWide = ctx.measureText(eventLine).width;
      const eventScale = eventWide > w - 96 ? (w - 96) / eventWide : 1;
      ctx.save();
      ctx.translate(48, h - 148);
      ctx.scale(eventScale, 1);
      ctx.textBaseline = "alphabetic";
      ctx.fillText(eventLine, 0, 0);
      ctx.restore();
      ctx.fillStyle = "#f0c36a";
      ctx.font = "600 16px Outfit, sans-serif";
      ctx.textBaseline = "middle";
      drawTracked(ctx, label || (brand.sponsor ? brand.sponsor.toLocaleUpperCase() : "MELOCLEF"), 48, h - 72, 3, "left");
    } else {
      ctx.font = "400 92px 'Bebas Neue', sans-serif";
      const shown = label || "HEADLINER";
      const wide = ctx.measureText(shown).width;
      const scale = wide > w - 96 ? (w - 96) / wide : 1;
      ctx.save();
      ctx.translate(48, h - 148);
      ctx.scale(scale, 1);
      ctx.textBaseline = "alphabetic";
      ctx.fillText(shown, 0, 0);
      ctx.restore();
      ctx.fillStyle = "#F96302";
      ctx.font = "600 18px Outfit, sans-serif";
      ctx.textBaseline = "middle";
      drawTracked(ctx, "ON TOUR", 48, h - 78, 8, "left");
    }
  } else if (id === "neon") {
    ctx.shadowBlur = 0;
    scrim(ctx, w, h, "rgba(0,0,0,0.8)", "rgba(0,0,0,0)", h * 0.38, false);
    ctx.fillStyle = "#ff4fa3";
    ctx.font = "700 20px Outfit, sans-serif";
    ctx.shadowColor = "rgba(255,40,140,0.85)";
    ctx.shadowBlur = 16;
    drawTracked(ctx, "AMAPIANO", 40, h - 196, 8, "left");
    ctx.fillStyle = "#fff7fb";
    ctx.font = "400 84px 'Bebas Neue', sans-serif";
    ctx.shadowColor = "rgba(255,170,40,0.9)";
    ctx.shadowBlur = 22;
    const shown = label || "DROP";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(shown, 40, h - 108);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "600 14px Outfit, sans-serif";
    ctx.textBaseline = "middle";
    drawTracked(ctx, "MELOCLEF", 40, h - 58, 5, "left");
  } else if (id === "editorial") {
    ctx.shadowBlur = 0;
    scrim(ctx, w, h, "rgba(28,16,8,0.72)", "rgba(28,16,8,0)", h * 0.28, true);
    scrim(ctx, w, h, "rgba(28,16,8,0.7)", "rgba(28,16,8,0)", h * 0.24, false);
    ctx.fillStyle = "#f4e2c4";
    ctx.font = "400 78px 'Instrument Serif', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 8;
    ctx.fillText("MELOCLEF", w / 2, 92);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(240,195,106,0.8)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 138);
    ctx.lineTo(w - 48, 138);
    ctx.stroke();
    ctx.font = "600 13px Outfit, sans-serif";
    ctx.fillStyle = "#f0c36a";
    drawTracked(ctx, "THE LIVE EDIT", w / 2, 160, 4, "center");
    ctx.font = "italic 400 42px 'Instrument Serif', serif";
    ctx.fillStyle = "#fff8ee";
    ctx.fillText(label || "Cover Story", w / 2, h - 78);
  } else if (id === "wedding") {
    ctx.shadowBlur = 0;
    scrim(ctx, w, h, "rgba(48,32,18,0.45)", "rgba(48,32,18,0)", h * 0.2, true);
    scrim(ctx, w, h, "rgba(48,32,18,0.72)", "rgba(48,32,18,0)", h * 0.28, false);
    ctx.strokeStyle = "rgba(246,239,228,0.92)";
    ctx.lineWidth = 10;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = "rgba(201,163,106,0.95)";
    ctx.lineWidth = 2;
    ctx.strokeRect(46, 46, w - 92, h - 92);
    ctx.fillStyle = "#f6efe4";
    ctx.textAlign = "center";
    ctx.font = "italic 400 36px 'Instrument Serif', serif";
    ctx.fillText("Umembeso", w / 2, 96);
    ctx.font = "600 13px Outfit, sans-serif";
    ctx.fillStyle = "#c9a36a";
    drawTracked(ctx, "WEDDING STUDIO", w / 2, 132, 4, "center");
    ctx.fillStyle = "#fffaf3";
    ctx.font = "italic 400 48px 'Instrument Serif', serif";
    ctx.fillText(label || "The Union", w / 2, h - 92);
  } else if (id === "single") {
    ctx.shadowBlur = 0;
    scrim(ctx, w, h, "rgba(0,0,0,0.72)", "rgba(0,0,0,0)", 160, true);
    scrim(ctx, w, h, "rgba(0,0,0,0.78)", "rgba(0,0,0,0)", 220, false);
    ctx.fillStyle = "#fff";
    ctx.font = "700 14px Outfit, sans-serif";
    drawTracked(ctx, "NEW SINGLE", 36, 58, 4, "left");
    ctx.font = "400 78px 'Bebas Neue', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const shown = label || "UNTITLED";
    const wide = ctx.measureText(shown).width;
    const scale = wide > w - 72 ? (w - 72) / wide : 1;
    ctx.save();
    ctx.translate(36, 130);
    ctx.scale(scale, 1);
    ctx.fillText(shown, 0, 0);
    ctx.restore();
    const bw = 250;
    const bh = 112;
    const x = w - bw - 32;
    const y = h - bh - 32;
    ctx.fillStyle = "#0a0a0a";
    ctx.strokeStyle = "#f4f4f4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.rect(x, y, bw, bh);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 22px Outfit, sans-serif";
    ctx.fillText("SINGLE", x + bw / 2, y + 32);
    ctx.fillText("ADVISORY", x + bw / 2, y + 60);
    ctx.font = "700 14px Outfit, sans-serif";
    ctx.fillText("MELOCLEF", x + bw / 2, y + 88);
  } else if (id === "birthday") {
    ctx.shadowBlur = 0;
    scrim(ctx, w, h, "rgba(40,22,8,0.35)", "rgba(40,22,8,0)", h * 0.18, true);
    scrim(ctx, w, h, "rgba(40,22,8,0.72)", "rgba(40,22,8,0)", h * 0.32, false);
    const rnd = makeRand(7);
    ctx.fillStyle = "rgba(255,236,190,0.85)";
    for (let i = 0; i < 36; i += 1) {
      ctx.globalAlpha = 0.35 + rnd() * 0.5;
      ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 2, 2 + rnd() * 2);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255,228,180,0.9)";
    ctx.lineWidth = 2;
    const px = w - 176;
    const py = 36;
    ctx.strokeRect(px, py, 140, 64);
    ctx.fillStyle = "#ffe4b4";
    ctx.font = "700 12px Outfit, sans-serif";
    ctx.textAlign = "center";
    drawTracked(ctx, "VIP PASS", px + 70, py + 32, 2, "center");
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff6e4";
    ctx.font = "400 72px 'Bebas Neue', sans-serif";
    ctx.textBaseline = "alphabetic";
    const shown = label || "BIRTHDAY";
    const wide = ctx.measureText(shown).width;
    const scale = wide > w - 80 ? (w - 80) / wide : 1;
    ctx.save();
    ctx.translate(40, h - 118);
    ctx.scale(scale, 1);
    ctx.fillText(shown, 0, 0);
    ctx.restore();
    ctx.fillStyle = "#f0c36a";
    ctx.font = "600 16px Outfit, sans-serif";
    ctx.textBaseline = "middle";
    drawTracked(ctx, "BIRTHDAY HEADLINER", 40, h - 64, 3, "left");
  } else {
    ctx.shadowBlur = 0;
    scrim(ctx, w, h, "rgba(20,10,4,0.66)", "rgba(20,10,4,0)", 150, true);
    ctx.fillStyle = "#f6e7d2";
    ctx.font = "600 28px Outfit, sans-serif";
    ctx.shadowBlur = 8;
    drawTracked(ctx, label || "MELOCLEF", w / 2, 78, 8, "center");
    ctx.shadowBlur = 0;
    ctx.save();
    ctx.translate(w - 118, h - 118);
    ctx.strokeStyle = "rgba(246,231,210,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.stroke();
    if (logo) ctx.drawImage(logo, -58, -24, 116, 36);
    ctx.fillStyle = "#f0d7b4";
    ctx.font = "600 11px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RECORDS  ·  STEREO", 0, 28);
    ctx.restore();
    ctx.fillStyle = "rgba(246,231,210,0.8)";
    ctx.font = "600 13px Outfit, sans-serif";
    drawTracked(ctx, "A SIDE", 36, h - 42, 4, "left");
  }
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

function paintOverlay(ctx, id, w, h, name, logo, brand) {
  const base = sizeFor(id);
  ctx.save();
  ctx.scale(w / base.w, h / base.h);
  overlay(ctx, id, base.w, base.h, name, logo, brand);
  ctx.restore();
}

function drawMark(ctx, w, h) {
  const base = { w: 800, h: w === h ? 800 : 1000 };
  ctx.save();
  ctx.scale(w / base.w, h / base.h);
  ctx.shadowBlur = 0;
  ctx.font = "700 18px Outfit, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.fillStyle = "rgba(255,248,240,0.92)";
  ctx.strokeText("meloclef.com", base.w - 28, base.h - 22);
  ctx.fillText("meloclef.com", base.w - 28, base.h - 22);
  ctx.restore();
}

export function createStudio({ preview, frame, chips, statusEl, ribbon, pill, logo, sample, onScored, onStyle, brand = {}, isPro, onNeedUnlock }) {
  let source = null;
  let sourceLabel = "sample";
  let name = "";
  let style = "noir";
  let userPicked = false;
  let showing = "stylized";
  let pinned = "stylized";
  let token = 0;
  const graded = new Map();
  const composed = new Map();
  const originals = new Map();
  let latest = [];

  function renderChips() {
    chips.replaceChildren();
    for (const concept of CONCEPTS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.dataset.style = concept.id;
      const title = document.createElement("strong");
      title.textContent = concept.name;
      const blurb = document.createElement("small");
      blurb.textContent = concept.blurb;
      if (concept.premium) {
        const tag = document.createElement("em");
        tag.textContent = "Premium";
        button.append(tag);
        button.classList.add("premium");
      }
      button.append(title, blurb);
      button.addEventListener("click", () => {
        userPicked = true;
        style = concept.id;
        showing = "stylized";
        paint();
        if (concept.premium && isPro && !isPro() && onNeedUnlock) onNeedUnlock();
      });
      chips.appendChild(button);
    }
  }

  function originalFor(id) {
    const { w, h } = sizeFor(id);
    const key = `${w}x${h}`;
    const cached = originals.get(key);
    if (cached) return cached;
    const { c, ctx } = fresh(w, h);
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, w, h);
    if (source) cover(ctx, source, w, h, 0.5, 0.3);
    originals.set(key, c);
    return c;
  }

  function compose(id) {
    const base = graded.get(id);
    let canvas = composed.get(id);
    if (!canvas) {
      canvas = document.createElement("canvas");
      composed.set(id, canvas);
    }
    canvas.width = base.width;
    canvas.height = base.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    paintOverlay(ctx, id, canvas.width, canvas.height, name, logo, brand);
    if (!isPro || !isPro()) drawMark(ctx, canvas.width, canvas.height);
    return canvas;
  }

  function publish() {
    const entries = [];
    for (const concept of CONCEPTS) {
      const canvas = compose(concept.id);
      const ctx = canvas.getContext("2d");
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const metrics = analyzePixels(snap.data, snap.width, snap.height);
      const scores = scoreConcept(metrics, concept, name.length > 0);
      entries.push({ concept, scores, metrics });
    }
    latest = entries;
    const ranked = rankConcepts(entries);
    const pro = Boolean(isPro && isPro());
    if (!userPicked) {
      const top = ranked.find((entry) => pro || !entry.concept.premium);
      if (top) style = top.concept.id;
    }
    paint();
    onScored({
      ranked,
      entries,
      sourceLabel,
      hasName: name.length > 0,
      style,
      current: latest.find((entry) => entry.concept.id === style) || null,
    });
    statusEl.textContent = lockedPack()
      ? "Premium pack · unlock for a watermark-free 2048px download"
      : "Ready · $0.00 per generation";
  }

  function conceptFor(id) {
    return CONCEPTS.find((item) => item.id === id) || null;
  }

  function lockedPack() {
    const concept = conceptFor(style);
    return Boolean(concept && concept.premium && !(isPro && isPro()));
  }

  async function setSource(img, label) {
    const my = ++token;
    source = img;
    sourceLabel = label;
    graded.clear();
    originals.clear();
    statusEl.textContent = "Developing the roll…";
    for (const concept of CONCEPTS) {
      if (my !== token) return;
      statusEl.textContent = `Developing ${concept.name}…`;
      graded.set(concept.id, grade(concept.id, img));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (my !== token) return;
    publish();
  }

  function paint() {
    const src = showing === "original" ? originalFor(style) : composed.get(style);
    if (!src) return;
    frame.classList.toggle("square", SQUARE_IDS.has(style));
    preview.width = src.width;
    preview.height = src.height;
    const ctx = preview.getContext("2d");
    ctx.drawImage(src, 0, 0);
    ribbon.textContent = sourceLabel === "upload" ? "Your photo" : "Sample";
    const current = latest.find((entry) => entry.concept.id === style);
    if (pill && current) {
      pill.textContent = `Viral ${current.scores.viral} · Trend ${current.scores.trend}`;
    }
    const pro = Boolean(isPro && isPro());
    preview.dataset.style = style;
    preview.dataset.watermark = !pro && showing === "stylized" ? "1" : "0";
    preview.dataset.premium = conceptFor(style)?.premium ? "1" : "0";
    for (const button of chips.querySelectorAll(".chip")) {
      const on = button.dataset.style === style;
      button.classList.toggle("is-on", on);
      button.classList.toggle("locked", button.classList.contains("premium") && !pro);
      const tag = button.querySelector("em");
      if (tag) tag.textContent = pro ? "Included" : "Premium";
      button.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (onStyle) onStyle();
  }

  function setName(value) {
    name = cleanName(value);
    if (!source || graded.size < CONCEPTS.length) return;
    publish();
  }

  function focusStyle(id) {
    if (!CONCEPTS.some((concept) => concept.id === id)) return;
    userPicked = true;
    style = id;
    showing = "stylized";
    if (graded.size === CONCEPTS.length) publish();
    else paint();
  }

  function show(mode) {
    pinned = mode === "original" ? "original" : "stylized";
    showing = pinned;
    paint();
  }

  function hold(active) {
    showing = active ? "original" : pinned;
    paint();
  }

  function blob() {
    const canvas = composed.get(style);
    if (!canvas) return Promise.resolve(null);
    return new Promise((resolve) => canvas.toBlob((file) => resolve(file), "image/png"));
  }

  function saveCanvas(canvas, filename) {
    canvas.toBlob((file) => {
      if (!file) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    }, "image/png");
  }

  function fileSlug() {
    return (name || "portrait").toLocaleLowerCase().replace(/\s+/g, "-");
  }

  function renderHd() {
    const size = exportSize(style, UNLOCK.hdLongEdge);
    const base = grade(style, source, size);
    const canvas = document.createElement("canvas");
    canvas.width = base.width;
    canvas.height = base.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(base, 0, 0);
    paintOverlay(ctx, style, canvas.width, canvas.height, name, logo, brand);
    return canvas;
  }

  function download() {
    if (!composed.get(style)) return;
    if (lockedPack()) {
      if (onNeedUnlock) onNeedUnlock();
      return;
    }
    if (isPro && isPro()) {
      statusEl.textContent = "Rendering 2048px HD…";
      setTimeout(() => {
        const canvas = renderHd();
        saveCanvas(canvas, `meloclef-${style}-${fileSlug()}-hd.png`);
        statusEl.textContent = "HD portrait ready · 2048px · watermark off";
      }, 40);
      return;
    }
    saveCanvas(composed.get(style), `meloclef-${style}-${fileSlug()}.png`);
  }

  renderChips();

  return {
    setSource,
    setName,
    focusStyle,
    show,
    hold,
    blob,
    download,
    useSample() {
      return setSource(sample, "sample");
    },
    get style() {
      return style;
    },
    get name() {
      return name;
    },
    get ready() {
      return graded.size === CONCEPTS.length;
    },
    get locked() {
      return lockedPack();
    },
    refresh() {
      if (source && graded.size === CONCEPTS.length) publish();
      else paint();
    },
    renderHd,
  };
}
