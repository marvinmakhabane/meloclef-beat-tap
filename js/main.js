import { createAudio } from "./audio.js";
import { applyBrand, readBrand, shareBlurb } from "./brand.js";
import { createGame } from "./game.js";
import { isPro, UNLOCK } from "./monetize-config.js";
import { createScout } from "./scout.js";
import { pageUrl, shareLink } from "./share.js";
import { mountSlot } from "./slots.js";
import { createStudio } from "./studio.js";
import { createUnlock } from "./unlock.js";

const $ = (id) => document.getElementById(id);
const brand = readBrand(location.search);

const audio = createAudio();
const toastEl = $("toast");
let toastTimer = 0;
let nameTimer = 0;
let studio = null;
let unlock = null;

function toast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

function paintMute() {
  const on = !audio.muted;
  document.querySelectorAll("[data-mute]").forEach((button) => {
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.setAttribute("aria-label", on ? "Sound on" : "Sound off");
    const label = button.querySelector("[data-mute-label]");
    if (label) label.textContent = on ? "Sound on" : "Sound off";
  });
}

function syncCommerce() {
  const pro = isPro();
  document.body.classList.toggle("is-pro", pro);
  const locked = Boolean(studio && studio.locked);
  $("unlock-open").hidden = pro;
  $("pro-note").hidden = !pro;
  if (!$("download-btn").disabled) {
    $("download-btn").textContent = pro ? "Download HD PNG" : locked ? "Unlock to download" : "Download PNG";
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

const game = createGame($("stage-canvas"), audio, {
  bestStart: $("best-start"),
  score: $("score"),
  bpm: $("bpm"),
  combo: $("combo"),
  hype: $("hype-fill"),
  stage: $("stage"),
  flash: $("flash"),
  start: $("start"),
  over: $("over"),
  pause: $("pause"),
  hud: $("hud"),
  finalScore: $("final-score"),
  bestScore: $("best-score"),
  rank: $("rank-badge"),
  newBest: $("new-best"),
});

const scout = createScout({
  list: $("scout-list"),
  note: $("scout-note"),
  isPro,
  onGenerate(id) {
    if (!studio) return;
    studio.focusStyle(id);
    setView("studio");
  },
  onUnlock(id) {
    if (!studio) return;
    studio.focusStyle(id);
    setView("studio");
    if (unlock) unlock.open();
  },
});

function setView(name) {
  const view = ["tap", "studio", "scout"].includes(name) ? name : "tap";
  for (const id of ["tap", "studio", "scout"]) {
    $(`view-${id}`).classList.toggle("is-on", id === view);
    const tab = document.querySelector(`nav [data-view="${id}"]`);
    tab.classList.toggle("is-on", id === view);
    tab.setAttribute("aria-current", id === view ? "page" : "false");
  }
  document.body.dataset.screen = view;
  game.setActive(view === "tap");
  const url = new URL(location.href);
  if (url.hash !== `#${view}`) {
    url.hash = view;
    history.replaceState(null, "", `${url.pathname}${url.search}#${view}`);
  }
}

document.querySelectorAll("nav [data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    audio.resume();
    setView(button.dataset.view);
  });
});

window.addEventListener("hashchange", () => setView(location.hash.replace("#", "")));

document.querySelectorAll("[data-mute]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    audio.toggle();
    paintMute();
  });
});

$("play-btn").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  audio.resume();
  game.start();
});

$("again-btn").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  audio.resume();
  game.start();
});

$("pause").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  audio.resume();
  game.start();
});

$("share-score").addEventListener("click", async () => {
  audio.resume();
  const result = await shareLink({
    title: brand.event ? `${brand.event} — Meloclef Beat Tap` : "Meloclef Beat Tap",
    text: shareBlurb(
      brand,
      `I scored ${$("final-score").textContent} as ${$("rank-badge").textContent} on Meloclef Beat Tap. Tap to play.`,
    ),
    url: pageUrl(),
  });
  if (result === "copied") toast("Link copied. Paste it into Facebook.");
  if (result === "failed") toast("Copy the page link to share it on Facebook.");
});

function bindStudio(live) {
  studio = live;
  $("share-portrait").addEventListener("click", async () => {
    audio.resume();
    if (live.locked) {
      unlock.open();
      return;
    }
    const fileBlob = await live.blob();
    const slug = (live.name || "portrait").toLocaleLowerCase().replace(/\s+/g, "-");
    const files = fileBlob
      ? [new File([fileBlob], `meloclef-${live.style}-${slug}.png`, { type: "image/png" })]
      : undefined;
    const result = await shareLink({
      title: "Meloclef stage portrait",
      text: shareBlurb(brand, "My Meloclef stage portrait. Tap to play Beat Tap."),
      url: pageUrl(),
      files,
    });
    if (result === "copied") toast("Link copied. Paste it into Facebook.");
    if (result === "failed") toast("Copy the page link to share it on Facebook.");
  });

  $("download-btn").addEventListener("click", () => {
    audio.resume();
    live.download();
    syncCommerce();
  });

  document.querySelectorAll("[data-compare]").forEach((button) => {
    button.addEventListener("click", () => {
      live.show(button.dataset.compare);
      document.querySelectorAll("[data-compare]").forEach((other) => {
        const on = other === button;
        other.classList.toggle("is-on", on);
        other.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  });

  const frame = $("frame");
  frame.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input, label")) return;
    live.hold(true);
  });
  frame.addEventListener("pointerup", () => live.hold(false));
  frame.addEventListener("pointercancel", () => live.hold(false));
  frame.addEventListener("pointerleave", () => live.hold(false));

  $("name-input").addEventListener("input", () => {
    clearTimeout(nameTimer);
    nameTimer = setTimeout(() => live.setName($("name-input").value), 180);
  });

  $("photo-input").addEventListener("change", async () => {
    const file = $("photo-input").files && $("photo-input").files[0];
    $("photo-input").value = "";
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      await live.setSource(bitmap, "upload");
      toast("Photo stays on this device");
    } catch {
      $("status").textContent = "That file would not open. Try a JPG or PNG.";
    }
  });

  $("sample-btn").addEventListener("click", async () => {
    audio.resume();
    await live.useSample();
    toast("Sample portrait, processed on this device");
  });
}

document.addEventListener("pointerdown", () => audio.resume(), { passive: true });
document.addEventListener("gesturestart", (event) => event.preventDefault());
document.addEventListener("keydown", (event) => {
  if (event.target.closest("input, textarea")) return;
  if (event.key === "Escape") return;
  if ((event.code === "Space" || event.code === "Enter") && document.body.dataset.screen === "tap" && game.mode !== "play") {
    event.preventDefault();
    audio.resume();
    game.start();
  }
});

async function boot() {
  applyBrand(brand);
  mountSlot($("slot-gameover"), "gameover");
  mountSlot($("slot-studio"), "studio");
  $("unlock-open").textContent = `Unlock HD & Packs (${UNLOCK.priceLabel})`;
  unlock = createUnlock({
    modal: $("unlock-modal"),
    onUnlocked() {
      if (studio) studio.refresh();
      syncCommerce();
      toast("HD and packs unlocked on this device");
    },
  });
  $("unlock-open").addEventListener("click", () => unlock.open());
  paintMute();
  syncCommerce();
  setView(location.hash.replace("#", "") || "tap");
  try {
    await Promise.all([
      document.fonts.load("400 64px 'Bebas Neue'"),
      document.fonts.load("600 16px Outfit"),
      document.fonts.load("italic 400 42px 'Instrument Serif'"),
    ]);
  } catch {
    // System fonts still cover the type if a face fails.
  }
  const [logo, sample] = await Promise.all([
    loadImage("./assets/meloclef-logo.png"),
    loadImage("./assets/sample-portrait.jpg"),
  ]);
  const live = createStudio({
    preview: $("preview"),
    frame: $("frame"),
    chips: $("chips"),
    statusEl: $("status"),
    ribbon: $("ribbon"),
    pill: $("style-pill"),
    logo,
    sample,
    brand,
    isPro,
    onStyle() {
      syncCommerce();
    },
    onNeedUnlock() {
      syncCommerce();
      unlock.open();
    },
    onScored(payload) {
      scout.show(payload);
      $("download-btn").disabled = false;
      $("share-portrait").disabled = false;
      syncCommerce();
    },
  });
  bindStudio(live);
  live.setName($("name-input").value);
  await live.useSample();
  if (new URLSearchParams(location.search).has("debug")) {
    window.__MELO = { game, studio: live, setView, brand, isPro };
  }
}

boot().catch((error) => {
  $("status").textContent = "The stage could not load. Refresh to try again.";
  console.error(error);
});
