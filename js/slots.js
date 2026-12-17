import { ADS, CONTACT, safeAssetUrl, safeHttpUrl } from "./monetize-config.js";

let adsenseScript = false;

function houseCard() {
  const card = document.createElement("article");
  card.className = "house-card";
  const kicker = document.createElement("p");
  kicker.className = "eyebrow";
  kicker.textContent = "MELOCLEF";
  const title = document.createElement("h3");
  title.textContent = "Discover live shows";
  const copy = document.createElement("p");
  copy.textContent = "Find events, or sign up as an artist or organiser.";
  const links = document.createElement("div");
  links.className = "house-links";
  const site = document.createElement("a");
  site.href = CONTACT.site;
  site.target = "_blank";
  site.rel = "noopener noreferrer";
  site.textContent = "meloclef.com";
  const sponsor = document.createElement("a");
  sponsor.href = "./pitch.html";
  sponsor.textContent = "Sponsor this slot";
  links.append(site, sponsor);
  card.append(kicker, title, copy, links);
  return card;
}

function sponsorCard(placement) {
  const image = safeAssetUrl(ADS.sponsor.image);
  const href = safeHttpUrl(ADS.sponsor.url);
  if (!image || !href) return null;
  const link = document.createElement("a");
  link.className = "sponsor-banner";
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  const img = document.createElement("img");
  img.src = image;
  img.alt = ADS.sponsor.alt || "Sponsor";
  link.append(img);
  link.dataset.placement = placement;
  return link;
}

function adsenseSlot(placement) {
  const client = String(ADS.adsense.client || "").trim();
  const slot = placement === "gameover" ? ADS.adsense.gameOverSlot : ADS.adsense.studioSlot;
  const slotId = String(slot || "").trim();
  if (!client || !slotId) return null;
  if (!adsenseScript) {
    const script = document.createElement("script");
    script.async = true;
    script.dataset.adsense = "1";
    script.crossOrigin = "anonymous";
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    document.head.appendChild(script);
    adsenseScript = true;
  }
  const ins = document.createElement("ins");
  ins.className = "adsbygoogle";
  ins.style.display = "block";
  ins.dataset.adClient = client;
  ins.dataset.adSlot = slotId;
  ins.dataset.adFormat = "auto";
  ins.dataset.fullWidthResponsive = "true";
  queueMicrotask(() => {
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // The house card is the fallback when a slot id is not ready.
    }
  });
  return ins;
}

export function mountSlot(el, placement) {
  if (!el) return;
  el.replaceChildren();
  el.classList.add("ad-slot");
  const ad = adsenseSlot(placement) || sponsorCard(placement) || houseCard();
  el.append(ad);
}
