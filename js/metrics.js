// Virality Scout math. Image metrics come from the finished canvas.
// Share signals are Facebook-feed heuristics. No network calls.

export const CONCEPTS = [
  {
    id: "noir",
    name: "Noir Studio Icon",
    blurb: "Dramatic monochrome, name on the left.",
    reason: "High-contrast black and white plus a personal name stops the scroll in a crowded feed.",
    scroll: 24,
    brand: 11,
    trendBias: 4,
  },
  {
    id: "poster",
    name: "Meloclef Headliner Poster",
    blurb: "Orange-gold spotlight and tour type.",
    reason: "Meloclef orange, gold spotlight, and the logo badge read as a shareable tour poster.",
    scroll: 20,
    brand: 22,
    trendBias: 6,
  },
  {
    id: "neon",
    name: "Amapiano Neon Cut",
    blurb: "Magenta and amber club rim light.",
    reason: "Magenta and amber rim light feels like a club flyer built for late-night shares.",
    scroll: 23,
    brand: 12,
    trendBias: 7,
  },
  {
    id: "editorial",
    name: "Golden Editorial Cover",
    blurb: "Warm bronze magazine grade.",
    reason: "Warm magazine grade and masthead framing look premium when friends zoom in.",
    scroll: 16,
    brand: 18,
    trendBias: 3,
  },
  {
    id: "vinyl",
    name: "Classic Vinyl Sleeve",
    blurb: "Square analog sleeve with a record stamp.",
    reason: "Square sleeve crop, analog grain, and the record stamp feel collectible in the feed.",
    scroll: 15,
    brand: 20,
    trendBias: 2,
  },
  {
    id: "wedding",
    name: "Umembeso / Wedding Studio Pack",
    blurb: "Heritage gold and ivory framing.",
    reason: "Ivory and gold wedding framing is the portrait families save and send on.",
    scroll: 18,
    brand: 17,
    trendBias: 5,
    premium: true,
  },
  {
    id: "single",
    name: "Artist Single Cover Pack",
    blurb: "Square streaming cover with a single sticker.",
    reason: "A square single cover with a bold sticker reads as new music in the feed.",
    scroll: 22,
    brand: 15,
    trendBias: 6,
    premium: true,
  },
  {
    id: "birthday",
    name: "VIP Birthday Headliner Pack",
    blurb: "Champagne glow and a VIP pass.",
    reason: "Champagne light and VIP-pass type are built for birthday tags and reshares.",
    scroll: 19,
    brand: 16,
    trendBias: 5,
    premium: true,
  },
];

export function cleanName(raw) {
  return String(raw || "")
    .replace(/[^\p{L}\p{N} '.\-&]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
}

export function rankTitle(score) {
  if (score >= 3200) return "Main Stage Headliner";
  if (score >= 2000) return "Main Stage";
  if (score >= 1100) return "Festival Favorite";
  if (score >= 600) return "Support Slot";
  if (score >= 250) return "Opening Act";
  return "Warm-Up Act";
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

const EMPTY_METRICS = {
  contrastPunch: 0,
  dynamicRange: 0,
  framingBalance: 0,
  brightnessClarity: 0,
  saturation: 0,
  warmth: 50,
  mean: 0,
};

function lumAt(rgba, i) {
  let lum = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) | 0;
  if (lum < 0) return 0;
  if (lum > 255) return 255;
  return lum;
}

function subjectWindow(rgba, w, h) {
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let bright = 0;
  const step = 3;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (lumAt(rgba, (y * w + x) * 4) > 16) {
        bright += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (bright < 40 || maxX <= minX || maxY <= minY) return { x0: 0, y0: 0, x1: w, y1: h };
  const bw = maxX - minX;
  const bh = maxY - minY;
  const padX = Math.round(bw * 0.35);
  const padY = Math.round(bh * 0.22);
  return {
    x0: Math.max(0, minX - padX),
    y0: Math.max(0, minY - padY),
    x1: Math.min(w, maxX + padX),
    y1: Math.min(h, maxY + padY),
  };
}

export function analyzePixels(rgba, w, h) {
  const n = w * h;
  if (!n || !rgba) return { ...EMPTY_METRICS };
  const box = subjectWindow(rgba, w, h);
  const step = n > 900000 ? 2 : 1;
  let sum = 0;
  let sum2 = 0;
  let cx = 0;
  let cy = 0;
  let wsum = 0;
  let satSum = 0;
  let warmSum = 0;
  let samples = 0;
  const hist = new Uint32Array(256);

  for (let y = box.y0; y < box.y1; y += step) {
    for (let x = box.x0; x < box.x1; x += step) {
      const i = (y * w + x) * 4;
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      const lum = lumAt(rgba, i);
      hist[lum] += 1;
      sum += lum;
      sum2 += lum * lum;
      const weight = lum + 8;
      cx += x * weight;
      cy += y * weight;
      wsum += weight;
      const max = r > g ? (r > b ? r : b) : g > b ? g : b;
      const min = r < g ? (r < b ? r : b) : g < b ? g : b;
      satSum += max === 0 ? 0 : (max - min) / max;
      warmSum += r - b;
      samples += 1;
    }
  }

  if (!samples) return { ...EMPTY_METRICS };
  const mean = sum / samples;
  const variance = Math.max(0, sum2 / samples - mean * mean);
  const std = Math.sqrt(variance);
  let acc = 0;
  let p5 = 0;
  let p95 = 255;
  let got5 = false;
  const t5 = samples * 0.05;
  const t95 = samples * 0.95;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (!got5 && acc >= t5) {
      p5 = v;
      got5 = true;
    }
    if (acc >= t95) {
      p95 = v;
      break;
    }
  }

  const fx = wsum ? cx / wsum / w : 0.5;
  const fy = wsum ? cy / wsum / h : 0.5;
  const framing =
    1 -
    (Math.abs(fx - 0.58) / 0.45 + Math.abs(fy - 0.42) / 0.5) / 2;

  return {
    contrastPunch: clamp(Math.round((std / 68) * 100), 0, 100),
    dynamicRange: clamp(Math.round(((p95 - p5) / 255) * 100), 0, 100),
    framingBalance: clamp(Math.round(framing * 100), 0, 100),
    brightnessClarity: clamp(Math.round((1 - Math.abs(mean - 118) / 118) * 100), 0, 100),
    saturation: clamp(Math.round((satSum / samples) * 100), 0, 100),
    warmth: clamp(Math.round((warmSum / samples / 255 + 1) * 50), 0, 100),
    mean: Math.round(mean),
  };
}

function styleFit(concept, metrics) {
  if (concept.id === "noir") {
    return (100 - metrics.saturation) * 0.24 + (metrics.contrastPunch > 58 ? 10 : 0) + (metrics.mean < 140 ? 5 : 0);
  }
  if (concept.id === "neon") {
    return metrics.saturation * 0.2 + metrics.contrastPunch * 0.1;
  }
  if (concept.id === "poster") {
    return Math.max(0, metrics.warmth - 50) * 0.4 + metrics.saturation * 0.12 + 8;
  }
  if (concept.id === "editorial") {
    return metrics.brightnessClarity * 0.14 + Math.max(0, metrics.warmth - 48) * 0.28 + metrics.framingBalance * 0.06;
  }
  if (concept.id === "wedding") {
    return metrics.brightnessClarity * 0.12 + Math.max(0, metrics.warmth - 48) * 0.35 + 6;
  }
  if (concept.id === "single") {
    return metrics.contrastPunch * 0.16 + metrics.saturation * 0.1 + 6;
  }
  if (concept.id === "birthday") {
    return Math.max(0, metrics.warmth - 46) * 0.3 + metrics.brightnessClarity * 0.12 + 6;
  }
  return Math.max(0, metrics.warmth - 48) * 0.32 + (100 - Math.abs(metrics.contrastPunch - 58)) * 0.1;
}

export function scoreConcept(metrics, concept, hasName) {
  const image =
    0.36 * metrics.contrastPunch +
    0.26 * metrics.dynamicRange +
    0.2 * metrics.framingBalance +
    0.18 * metrics.brightnessClarity;
  const fit = Math.max(0, Math.min(100, styleFit(concept, metrics)));
  const nameHook = hasName ? 100 : 28;
  const scrollScore = (concept.scroll / 24) * 100;
  const brandScore = (concept.brand / 22) * 100;
  const share = 0.4 * nameHook + 0.34 * scrollScore + 0.26 * brandScore;
  const contrastMod = 0.82 + 0.18 * (metrics.contrastPunch / 100);
  const shareAdj = share * contrastMod;
  const trend = 0.5 * image + 0.34 * shareAdj + 0.16 * fit + concept.trendBias;
  const viral = 0.36 * image + 0.48 * shareAdj + 0.16 * fit + concept.trendBias * 0.65;
  return {
    trend: clamp(Math.round(trend), 1, 99),
    viral: clamp(Math.round(viral), 1, 99),
    image: clamp(Math.round(image), 0, 100),
    share: clamp(Math.round(shareAdj), 0, 100),
    fit: clamp(Math.round(fit), 0, 100),
  };
}

export function combinedScore(scores) {
  return scores.viral * 0.62 + scores.trend * 0.38;
}

export function rankConcepts(entries) {
  return [...entries].sort((a, b) => {
    const diff = combinedScore(b.scores) - combinedScore(a.scores);
    if (diff !== 0) return diff;
    return b.scores.trend - a.scores.trend;
  });
}

export function viralBadge(index, scores) {
  if (index === 0) return "Top Viral Pick";
  if (scores.viral >= 84) return "Feed Ready";
  if (scores.trend >= 80) return "Trending Shape";
  if (index === 1) return "Strong Share";
  return "In the Mix";
}
