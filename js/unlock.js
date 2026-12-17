import { CONCEPTS } from "./metrics.js";
import { CONTACT, UNLOCK, isPro, redeemCode, safeHttpUrl, whatsappHref } from "./monetize-config.js";

function payLink(label, href, primary) {
  const link = document.createElement("a");
  link.className = primary ? "btn primary" : "btn ghost";
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = label;
  return link;
}

export function createUnlock({ modal, onUnlocked }) {
  const pay = modal.querySelector("[data-pay]");
  const note = modal.querySelector("[data-redeem-note]");
  const code = modal.querySelector("#unlock-code");
  const packs = modal.querySelector("[data-packs]");
  const priceNodes = modal.querySelectorAll("[data-price]");
  priceNodes.forEach((node) => {
    node.textContent = UNLOCK.priceLabel;
  });

  const mail = modal.querySelector("[data-email]");
  if (mail) {
    mail.textContent = CONTACT.email;
    mail.href = `mailto:${CONTACT.email}`;
  }

  if (packs) {
    packs.replaceChildren();
    for (const concept of CONCEPTS) {
      if (!concept.premium) continue;
      const item = document.createElement("li");
      item.textContent = concept.name;
      packs.append(item);
    }
  }

  const yoco = safeHttpUrl(UNLOCK.yocoUrl);
  const payfast = safeHttpUrl(UNLOCK.payfastUrl);
  if (yoco) pay.append(payLink("Pay with Yoco", yoco, true));
  if (payfast) pay.append(payLink("Pay with PayFast", payfast, true));
  pay.append(payLink("Pay via WhatsApp / EFT", whatsappHref(), !(yoco || payfast)));

  function open() {
    modal.hidden = false;
    if (note) note.textContent = "";
  }

  function close() {
    modal.hidden = true;
  }

  modal.querySelector("[data-close]").addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) close();
  });

  modal.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (redeemCode(code.value)) {
      code.value = "";
      onUnlocked();
      close();
      return;
    }
    if (note) note.textContent = "That code does not match.";
  });

  return {
    open,
    close,
    get unlocked() {
      return isPro();
    },
  };
}
