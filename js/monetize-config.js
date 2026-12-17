/**
 * Meloclef Beat Tap — payments, unlock, and ad slots.
 *
 * Paste live checkout links into yocoUrl and payfastUrl.
 * Leave a string empty and that button stays hidden.
 * Photos never leave the device. Unlock state is stored in localStorage.
 *
 * Demo unlock code: MELOCLEFPRO
 * Redeeming it on a device removes the meloclef.com watermark,
 * enables 2048px downloads, and opens the three premium packs.
 * Change testCode before you rely on paid checkout alone.
 */

export const CONTACT = {
  email: "marvin.l.makhabane@gmail.com",
  phoneDisplay: "079 651 2367",
  phoneTel: "+27796512367",
  whatsapp: "https://wa.me/27796512367",
  site: "https://meloclef.com",
  pages: "https://marvinmakhabane.github.io/meloclef-beat-tap/",
};

export const UNLOCK = {
  priceLabel: "R39",
  storageKey: "meloclef-pro",
  testCode: "MELOCLEFPRO",
  /** Full Yoco checkout URL, for example "https://pay.yoco.com/your-link". */
  yocoUrl: "",
  /** Full PayFast payment URL, for example "https://www.payfast.co.za/eng/process?...". */
  payfastUrl: "",
  hdLongEdge: 2048,
};

export const PITCH_PACKAGES = [
  {
    name: "Single Event Edition",
    price: "R1,500",
    detail:
      "One branded play link for a single show: event name, date, venue, sponsor line, accent color, and ticket button.",
  },
  {
    name: "Festival / Brand Takeover",
    price: "R3,500",
    detail:
      "Sponsor branding on the start screen, Beat Tap banner, poster badge, and the Game Over and Photo Studio slots.",
  },
  {
    name: "Venue / Season Partner",
    price: "R5,000",
    detail:
      "A season-long white-label link for a venue or promoter, with sponsor placement and a direct line to Meloclef.",
  },
];

export const ADS = {
  /**
   * Google AdSense. Leave client empty to keep the Meloclef house card.
   * client example: "ca-pub-0000000000000000"
   * Slot ids are the numeric AdSense slot ids for each placement.
   */
  adsense: {
    client: "",
    gameOverSlot: "",
    studioSlot: "",
  },
  /**
   * Custom sponsor banner. Used when AdSense ids are empty and both fields are set.
   * image: "./assets/sponsor.jpg" or an https URL.
   * url: "https://sponsor.example"
   */
  sponsor: {
    image: "",
    url: "",
    alt: "Sponsor",
  },
};

export function safeHttpUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

export function safeAssetUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (raw.startsWith("./") || raw.startsWith("../") || raw.startsWith("/")) return raw;
  return safeHttpUrl(raw);
}

export function codesMatch(raw) {
  return String(raw || "").replace(/\s+/g, "").toUpperCase() === UNLOCK.testCode;
}

export function isPro() {
  try {
    return localStorage.getItem(UNLOCK.storageKey) === "1";
  } catch {
    return false;
  }
}

export function redeemCode(raw) {
  if (!codesMatch(raw)) return false;
  try {
    localStorage.setItem(UNLOCK.storageKey, "1");
  } catch {
    return false;
  }
  return true;
}

export function whatsappHref() {
  const text = `Hi Meloclef, I want to unlock HD portraits and themed packs (${UNLOCK.priceLabel}) for Meloclef Beat Tap. Please send EFT or payment details.`;
  return `${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
}
