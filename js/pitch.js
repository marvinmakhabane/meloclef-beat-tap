import { CONTACT, PITCH_PACKAGES, safeHttpUrl } from "./monetize-config.js";
import { clipText, parseAccent } from "./brand.js";

const packages = document.getElementById("packages");
for (const item of PITCH_PACKAGES) {
  const card = document.createElement("article");
  card.className = "package-card";
  const price = document.createElement("p");
  price.className = "package-price";
  price.textContent = item.price;
  const name = document.createElement("h3");
  name.textContent = item.name;
  const detail = document.createElement("p");
  detail.textContent = item.detail;
  card.append(price, name, detail);
  packages.append(card);
}

const email = document.getElementById("contact-email");
email.href = `mailto:${CONTACT.email}`;
email.textContent = CONTACT.email;
const phone = document.getElementById("contact-phone");
phone.href = `tel:${CONTACT.phoneTel}`;
phone.textContent = CONTACT.phoneDisplay;

const fields = {
  event: document.getElementById("demo-event"),
  sponsor: document.getElementById("demo-sponsor"),
  date: document.getElementById("demo-date"),
  venue: document.getElementById("demo-venue"),
  ticket: document.getElementById("demo-ticket"),
  cta: document.getElementById("demo-cta"),
  accent: document.getElementById("demo-accent"),
};
const linkField = document.getElementById("demo-link");
const openPreview = document.getElementById("open-preview");
const note = document.getElementById("copy-note");

function previewHref() {
  const params = new URLSearchParams();
  const event = clipText(fields.event.value, 42);
  const sponsor = clipText(fields.sponsor.value, 42);
  const date = clipText(fields.date.value, 32);
  const venue = clipText(fields.venue.value, 42);
  const cta = clipText(fields.cta.value, 24);
  const ticket = safeHttpUrl(fields.ticket.value);
  const accent = parseAccent(fields.accent.value);
  if (event) params.set("event", event);
  if (date) params.set("date", date);
  if (venue) params.set("venue", venue);
  if (sponsor) params.set("sponsor", sponsor);
  if (accent && accent !== "#F96302") params.set("accent", accent);
  if (ticket) params.set("ticket", ticket);
  if (cta && ticket) params.set("cta", cta);
  const query = params.toString();
  return query ? `./index.html?${query}` : "./index.html";
}

function paintLink() {
  const href = previewHref();
  linkField.value = href;
  openPreview.href = href;
}

for (const input of Object.values(fields)) {
  input.addEventListener("input", () => {
    note.textContent = "";
    paintLink();
  });
}

document.getElementById("demo-form").addEventListener("submit", (event) => {
  event.preventDefault();
});

document.getElementById("copy-link").addEventListener("click", async () => {
  paintLink();
  const text = new URL(linkField.value, location.href).toString();
  try {
    await navigator.clipboard.writeText(text);
    note.textContent = "Link copied.";
  } catch {
    linkField.focus();
    linkField.select();
    note.textContent = "Select the preview link and copy it.";
  }
});

paintLink();
