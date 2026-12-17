import { viralBadge } from "./metrics.js";

function meter(label, value) {
  const row = document.createElement("div");
  row.className = "meter";
  const name = document.createElement("span");
  name.textContent = label;
  const num = document.createElement("b");
  num.textContent = String(value);
  const bar = document.createElement("i");
  bar.style.setProperty("--w", `${value}%`);
  row.append(name, num, bar);
  return row;
}

export function createScout({ list, note, onGenerate, onUnlock, isPro }) {
  function show({ ranked, sourceLabel, hasName }) {
    list.replaceChildren();
    if (!ranked || !ranked.length) {
      note.textContent = "Upload a photo or use the sample portrait to score all five concepts.";
      return;
    }
    const who = sourceLabel === "upload" ? "your photo" : "the sample portrait";
    const packs = isPro && isPro() ? "Premium packs are included." : "Premium packs show here. Unlock to download them.";
    note.textContent = hasName
      ? `Ranked for ${who}. ${packs} Measurements stay on this device. $0.00 per generation.`
      : `Ranked for ${who}. Add a name to lift the personalization hook. ${packs} $0.00 per generation.`;

    ranked.forEach((entry, index) => {
      const card = document.createElement("article");
      card.className = `rank-card${index === 0 ? " top" : ""}`;
      const head = document.createElement("div");
      head.className = "rank-head";
      const num = document.createElement("span");
      num.className = "rank-num";
      num.textContent = `#${index + 1}`;
      const badge = document.createElement("span");
      badge.className = "badge";
      const badgeText = viralBadge(index, entry.scores);
      badge.textContent = index === 0 ? `🔥 ${badgeText}` : badgeText;
      head.append(num, badge);

      const title = document.createElement("h3");
      title.textContent = entry.concept.name;
      const reason = document.createElement("p");
      reason.textContent = entry.concept.reason;

      const meters = document.createElement("div");
      meters.className = "meters";
      meters.append(
        meter("Trend Potential", entry.scores.trend),
        meter("Viral Likelihood", entry.scores.viral),
      );

      const stats = document.createElement("p");
      stats.className = "metric-line";
      const m = entry.metrics;
      stats.textContent = `Contrast ${m.contrastPunch} · Range ${m.dynamicRange} · Framing ${m.framingBalance} · Clarity ${m.brightnessClarity}`;

      const locked = Boolean(entry.concept.premium) && !(isPro && isPro());
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn tiny primary";
      button.dataset.generate = entry.concept.id;
      button.textContent = locked ? "Unlock this pack" : "Generate with this style";
      button.addEventListener("click", () => {
        if (locked && onUnlock) onUnlock(entry.concept.id);
        else onGenerate(entry.concept.id);
      });

      card.append(head, title, reason, meters, stats, button);
      list.appendChild(card);
    });
  }

  return { show };
}
