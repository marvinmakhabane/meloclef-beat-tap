import { safeHttpUrl } from "./monetize-config.js";

const LIMITS = {
  event: 42,
  date: 32,
  venue: 42,
  sponsor: 42,
  cta: 24,
};

export function clipText(value, max) {
  return String(value || "")
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function parseAccent(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const withHash = raw.startsWith("#") ? raw : `#${raw}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) return withHash.toUpperCase();
  return "";
}

export function readBrand(search = "") {
  const query = String(search || "");
  const params = new URLSearchParams(query.charAt(0) === "?" ? query.slice(1) : query);
  const event = clipText(params.get("event"), LIMITS.event);
  const date = clipText(params.get("date"), LIMITS.date);
  const venue = clipText(params.get("venue"), LIMITS.venue);
  const sponsor = clipText(params.get("sponsor"), LIMITS.sponsor);
  const accent = parseAccent(params.get("accent"));
  const ticket = safeHttpUrl(params.get("ticket"));
  const cta = clipText(params.get("cta"), LIMITS.cta);
  return {
    event,
    date,
    venue,
    sponsor,
    accent,
    ticket,
    cta,
    active: Boolean(event || date || venue || sponsor),
  };
}

function hexToRgb(hex) {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

function inkFor(hex) {
  const { r, g, b } = hexToRgb(hex);
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return y > 160 ? "#1a0902" : "#fff8f2";
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = value || "";
  el.hidden = !value;
}

function setTicket(id, brand) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!brand.ticket) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.href = brand.ticket;
  el.textContent = brand.cta || "Get Tickets";
}

export function applyBrand(brand) {
  const root = document.documentElement;
  if (brand.accent) {
    root.style.setProperty("--orange", brand.accent);
    root.style.setProperty("--on-accent", inkFor(brand.accent));
    root.style.setProperty("--accent-line", rgba(brand.accent, 0.5));
    root.style.setProperty("--accent-glow", rgba(brand.accent, 0.35));
  }
  document.body.classList.toggle("is-branded", brand.active);

  const banner = document.getElementById("brand-banner");
  if (banner) banner.hidden = !brand.active;
  const bannerTitle = brand.event || brand.sponsor;
  setText("banner-event", bannerTitle);
  const bannerMeta = [brand.event ? brand.sponsor : "", brand.date, brand.venue].filter(Boolean).join(" · ");
  setText("banner-meta", bannerMeta);
  setTicket("banner-ticket", brand);

  setText("event-title", brand.event);
  setText("sponsor-line", brand.sponsor ? `Sponsored by ${brand.sponsor}` : "");
  setText("venue-line", [brand.date, brand.venue].filter(Boolean).join(" · "));
  setTicket("ticket-start", brand);
  setTicket("ticket-over", brand);

  const going = document.getElementById("going-line");
  if (going) {
    if (brand.event) {
      going.hidden = false;
      going.textContent = `I'M GOING TO ${brand.event.toLocaleUpperCase()}`;
    } else {
      going.hidden = true;
      going.textContent = "";
    }
  }

  const share = document.getElementById("share-score");
  if (share) {
    share.textContent = brand.event ? `Share · ${clipText(brand.event, 22)}` : "Share on Facebook";
  }

  if (brand.event) document.title = `${brand.event} — Meloclef Beat Tap`;
}

export function shareBlurb(brand, line) {
  if (!brand.active) return line;
  const parts = [];
  if (brand.event) parts.push(`I'm going to ${brand.event}.`);
  if (brand.sponsor) parts.push(`${brand.sponsor}.`);
  if (line) parts.push(line);
  if (brand.ticket) parts.push(brand.ticket);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}
