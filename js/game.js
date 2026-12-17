import { rankTitle } from "./metrics.js";

const BEST_KEY = "meloclef-beat-tap-best";

const KINDS = {
  note: { r: 30, points: 10 },
  orb: { r: 28, points: 15 },
  vinyl: { r: 36, points: 25 },
  bomb: { r: 32, points: -20 },
};

function readBest() {
  const n = Number(localStorage.getItem(BEST_KEY));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function tune(elapsed) {
  const k = Math.min(1, Math.max(0, elapsed) / 70);
  return {
    bpm: 96 + k * 46,
    life: 1.62 - k * 0.78,
    bomb: elapsed < 6 ? 0 : 0.08 + k * 0.16,
    drain: 1.55 + k * 2.45,
    doubles: k > 0.4 && Math.random() < k * 0.5,
  };
}

export function createGame(canvas, audio, ui) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let dpr = 1;
  let w = 360;
  let h = 640;
  let raf = 0;
  let last = 0;
  let running = false;
  let mode = "attract";
  let paused = false;
  let viewOn = true;
  let score = 0;
  let combo = 0;
  let bestCombo = 0;
  let hype = 78;
  let elapsed = 0;
  let beatAcc = 0;
  let pulse = 0;
  let shownScore = -1;
  let shownBpm = -1;
  let shownCombo = "";
  let best = readBest();
  const entities = [];
  const particles = [];
  const floaters = [];
  const dust = Array.from({ length: 28 }, () => spawnDust(true));

  ui.bestStart.textContent = `BEST ${best.toLocaleString()}`;

  function spawnDust(anywhere) {
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 8,
      r: 0.6 + Math.random() * 1.6,
      s: 10 + Math.random() * 22,
      a: 0.15 + Math.random() * 0.45,
    };
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = rect.width;
    h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function multiplier() {
    return Math.min(8, 1 + Math.floor(combo / 5));
  }

  function spawn(kind, life) {
    const spec = KINDS[kind];
    let x = 0;
    let y = 0;
    const top = 96;
    const bottom = Math.max(top + 40, h - 28);
    for (let attempt = 0; attempt < 8; attempt += 1) {
      x = spec.r + 12 + Math.random() * Math.max(10, w - spec.r * 2 - 24);
      y = top + Math.random() * Math.max(10, bottom - top);
      const crowded = entities.some((e) => {
        const dx = e.x - x;
        const dy = e.y - y;
        return dx * dx + dy * dy < (e.r + spec.r) * (e.r + spec.r) * 0.7;
      });
      if (!crowded) break;
    }
    entities.push({
      kind,
      x,
      y,
      r: spec.r,
      life,
      max: life,
      rot: Math.random() * Math.PI * 2,
      phase: Math.random() * Math.PI * 2,
      hit: false,
      pop: 0,
    });
  }

  function spawnWave() {
    if (entities.length > 11) return;
    const t = tune(elapsed);
    const roll = Math.random();
    let kind = "note";
    if (roll < t.bomb) kind = "bomb";
    else if (roll < t.bomb + 0.12) kind = "vinyl";
    else if (roll < t.bomb + 0.34) kind = "orb";
    spawn(kind, t.life);
    if (t.doubles && entities.length < 11) spawn(Math.random() < 0.7 ? "note" : "orb", t.life * 0.92);
  }

  function spawnAttract() {
    const kinds = ["note", "orb", "vinyl", "note"];
    const kind = kinds[(Math.random() * kinds.length) | 0];
    const spec = KINDS[kind];
    entities.push({
      kind,
      x: spec.r + Math.random() * Math.max(10, w - spec.r * 2),
      y: 30 + Math.random() * Math.max(40, h * 0.62),
      r: spec.r,
      life: 2.4 + Math.random() * 2.2,
      max: 4,
      rot: Math.random() * 6,
      phase: Math.random() * 6,
      hit: false,
      pop: 0,
      attract: true,
      vy: -16 - Math.random() * 22,
    });
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 160;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 20,
        life: 0.35 + Math.random() * 0.35,
        max: 0.7,
        color,
        size: 2 + Math.random() * 3.5,
      });
    }
  }

  function floater(x, y, text, color, size) {
    floaters.push({ x, y, text, color, size, life: 0.85, max: 0.85 });
  }

  function flash() {
    ui.flash.style.transition = "none";
    ui.flash.style.opacity = "0.8";
    requestAnimationFrame(() => {
      ui.flash.style.transition = "opacity .42s ease";
      ui.flash.style.opacity = "0";
    });
  }

  function shake() {
    ui.stage.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-7px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(-3px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 180, easing: "linear" },
    );
  }

  function setHud() {
    const nextScore = Math.floor(score).toLocaleString();
    if (nextScore !== shownScore) {
      ui.score.textContent = nextScore;
      shownScore = nextScore;
    }
    const bpm = mode === "play" ? Math.round(tune(elapsed).bpm) : 96;
    if (bpm !== shownBpm) {
      ui.bpm.textContent = `${bpm} BPM`;
      shownBpm = bpm;
    }
    const label = combo > 1 ? `${combo}  x${multiplier()}` : "x1";
    if (label !== shownCombo) {
      ui.combo.textContent = label;
      shownCombo = label;
    }
    const h = Math.max(0, Math.min(100, hype));
    ui.hype.style.width = `${h}%`;
    ui.hype.dataset.low = h < 34 ? "1" : "0";
    ui.stage.style.setProperty("--streak", String(Math.min(1, combo / 18)));
  }

  function miss() {
    combo = 0;
    hype -= 6;
    audio.miss();
  }

  function resolveHit(e) {
    e.hit = true;
    e.pop = 0.01;
    if (e.kind === "bomb") {
      combo = 0;
      score = Math.max(0, score - 20);
      hype -= 18;
      burst(e.x, e.y, "#ff4d6a", 18);
      floater(e.x, e.y, "-20", "#ff8aa0", 24);
      audio.bomb();
      shake();
      return;
    }
    combo += 1;
    bestCombo = Math.max(bestCombo, combo);
    const mult = multiplier();
    const gained = KINDS[e.kind].points * mult;
    score += gained;
    hype = Math.min(100, hype + 6.2);
    const color = e.kind === "vinyl" ? "#f0c36a" : "#ffd8b0";
    burst(e.x, e.y, e.kind === "vinyl" ? "#f0c36a" : "#F96302", e.kind === "vinyl" ? 22 : 14);
    floater(e.x, e.y - 8, `+${gained}`, color, 22);
    if (e.kind === "vinyl") audio.vinyl();
    else if (e.kind === "orb") audio.orb();
    else audio.tap(combo);
    if (combo % 5 === 0) {
      floater(w / 2, h * 0.34, `x${mult} COMBO!`, "#F96302", 34);
      audio.combo();
      flash();
    }
  }

  function pick(x, y) {
    for (let i = entities.length - 1; i >= 0; i -= 1) {
      const e = entities[i];
      if (e.hit || e.attract) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const reach = e.r * 1.28;
      if (dx * dx + dy * dy <= reach * reach) return e;
    }
    return null;
  }

  function end() {
    mode = "over";
    paused = false;
    hype = 0;
    audio.over();
    const finalScore = Math.floor(score);
    const previous = best;
    const isNew = finalScore > previous && finalScore > 0;
    if (finalScore > best) {
      best = finalScore;
      localStorage.setItem(BEST_KEY, String(best));
    }
    ui.bestStart.textContent = `BEST ${best.toLocaleString()}`;
    ui.finalScore.textContent = finalScore.toLocaleString();
    ui.bestScore.textContent = best.toLocaleString();
    ui.rank.textContent = rankTitle(finalScore);
    ui.newBest.hidden = !isNew;
    ui.hud.hidden = true;
    ui.pause.hidden = true;
    ui.start.hidden = true;
    ui.over.hidden = false;
    ui.stage.dataset.mode = "over";
  }

  function start() {
    if (mode === "play" && !paused) return;
    if (paused && mode === "play") {
      paused = false;
      ui.pause.hidden = true;
      return;
    }
    mode = "play";
    paused = false;
    score = 0;
    combo = 0;
    bestCombo = 0;
    hype = 78;
    elapsed = 0;
    beatAcc = 0;
    entities.length = 0;
    particles.length = 0;
    floaters.length = 0;
    shownScore = -1;
    ui.start.hidden = true;
    ui.over.hidden = true;
    ui.pause.hidden = true;
    ui.hud.hidden = false;
    ui.stage.dataset.mode = "play";
    audio.ui();
    setHud();
    spawnWave();
  }

  function pointer(event) {
    if (!viewOn) return;
    event.preventDefault();
    resize();
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (w / rect.width);
    const y = (event.clientY - rect.top) * (h / rect.height);
    audio.resume();
    if (mode === "attract") {
      start();
      return;
    }
    if (paused && mode === "play") {
      paused = false;
      ui.pause.hidden = true;
      return;
    }
    if (mode !== "play") return;
    const hit = pick(x, y);
    if (hit) resolveHit(hit);
  }

  function update(dt) {
    pulse = Math.max(0, pulse - dt * 1.35);
    for (const mote of dust) {
      mote.y -= mote.s * dt;
      if (mote.y < -8) Object.assign(mote, spawnDust(false), { y: h + 6 });
    }
    if (mode === "attract") {
      if (entities.length < 6 && Math.random() < dt * 1.4) spawnAttract();
      for (let i = entities.length - 1; i >= 0; i -= 1) {
        const e = entities[i];
        e.y += e.vy * dt;
        e.life -= dt;
        e.rot += dt;
        if (e.life <= 0 || e.y < -40) entities.splice(i, 1);
      }
      return;
    }
    if (mode !== "play" || paused || !viewOn) return;
    elapsed += dt;
    const t = tune(elapsed);
    hype -= t.drain * dt;
    beatAcc += dt;
    const interval = 60 / t.bpm;
    while (beatAcc >= interval) {
      beatAcc -= interval;
      pulse = 1;
      audio.kick();
      spawnWave();
    }
    for (let i = entities.length - 1; i >= 0; i -= 1) {
      const e = entities[i];
      e.rot += dt * (e.kind === "vinyl" ? 1.6 : 0.4);
      if (e.hit) {
        e.pop += dt;
        if (e.pop > 0.16) entities.splice(i, 1);
        continue;
      }
      e.life -= dt;
      if (e.life <= 0) {
        if (e.kind !== "bomb") miss();
        entities.splice(i, 1);
      }
    }
    if (hype <= 0) end();
  }

  function drawBackground() {
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, w, h);
    const spot = ctx.createRadialGradient(w * 0.5, h * 0.28, 20, w * 0.5, h * 0.28, w * 0.72);
    spot.addColorStop(0, "rgba(249,99,2,0.28)");
    spot.addColorStop(0.45, "rgba(249,99,2,0.06)");
    spot.addColorStop(1, "rgba(249,99,2,0)");
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);
    const floor = ctx.createLinearGradient(0, h * 0.72, 0, h);
    floor.addColorStop(0, "rgba(0,0,0,0)");
    floor.addColorStop(1, "rgba(249,99,2,0.08)");
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, w, h);
    for (const mote of dust) {
      ctx.globalAlpha = mote.a;
      ctx.fillStyle = "#f0c36a";
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (pulse > 0.02) {
      ctx.strokeStyle = `rgba(249,99,2,${pulse * 0.16})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.46, Math.max(w, h) * (0.55 + (1 - pulse) * 0.25), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawNote(e, scale) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(scale, scale);
    ctx.rotate(Math.sin(e.phase + e.rot) * 0.12);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, e.r * 1.7);
    glow.addColorStop(0, "rgba(249,99,2,0.55)");
    glow.addColorStop(1, "rgba(249,99,2,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe7c8";
    ctx.beginPath();
    ctx.ellipse(-e.r * 0.12, e.r * 0.28, e.r * 0.42, e.r * 0.3, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff8ee";
    ctx.lineWidth = Math.max(2.5, e.r * 0.09);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.r * 0.18, e.r * 0.12);
    ctx.lineTo(e.r * 0.18, -e.r * 0.72);
    ctx.stroke();
    ctx.fillStyle = "#F96302";
    ctx.beginPath();
    ctx.moveTo(e.r * 0.18, -e.r * 0.72);
    ctx.quadraticCurveTo(e.r * 0.95, -e.r * 0.42, e.r * 0.42, -e.r * 0.02);
    ctx.quadraticCurveTo(e.r * 0.78, -e.r * 0.28, e.r * 0.18, -e.r * 0.36);
    ctx.fill();
    ctx.restore();
  }

  function drawVinyl(e, scale) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(scale, scale);
    ctx.rotate(e.rot);
    const glow = ctx.createRadialGradient(0, 0, e.r * 0.2, 0, 0, e.r * 1.5);
    glow.addColorStop(0, "rgba(240,195,106,0.45)");
    glow.addColorStop(1, "rgba(240,195,106,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a120c";
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(240,195,106,0.55)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, e.r * (0.42 + i * 0.14), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#F96302";
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a1206";
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOrb(e, scale) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(scale, scale);
    const g = ctx.createRadialGradient(-e.r * 0.2, -e.r * 0.25, 2, 0, 0, e.r);
    g.addColorStop(0, "#fff6e4");
    g.addColorStop(0.35, "#f0c36a");
    g.addColorStop(1, "rgba(249,99,2,0.15)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    const ring = 1 + Math.sin(e.rot * 4) * 0.08;
    ctx.strokeStyle = "rgba(255,236,200,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.r * ring, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    const a = e.rot * 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * e.r * 0.62, Math.sin(a) * e.r * 0.62, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBomb(e, scale) {
    ctx.save();
    ctx.translate(e.x + Math.sin(e.rot * 18) * 1.5, e.y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(255,40,70,0.18)";
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 1.35, 0, Math.PI * 2);
    ctx.fill();
    const radius = 10;
    ctx.fillStyle = "#22181c";
    roundRect(-e.r, -e.r, e.r * 2, e.r * 2, radius);
    ctx.fill();
    ctx.strokeStyle = "#ff4d6a";
    ctx.lineWidth = 2;
    roundRect(-e.r, -e.r, e.r * 2, e.r * 2, radius);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    for (let y = -e.r + 6; y < e.r; y += 5) {
      ctx.beginPath();
      ctx.moveTo(-e.r + 4, y);
      ctx.lineTo(e.r - 4, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#ffd0d8";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-e.r * 0.38, -e.r * 0.38);
    ctx.lineTo(e.r * 0.38, e.r * 0.38);
    ctx.moveTo(e.r * 0.38, -e.r * 0.38);
    ctx.lineTo(-e.r * 0.38, e.r * 0.38);
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(x, y, rw, rh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + rw, y, x + rw, y + rh, r);
    ctx.arcTo(x + rw, y + rh, x, y + rh, r);
    ctx.arcTo(x, y + rh, x, y, r);
    ctx.arcTo(x, y, x + rw, y, r);
    ctx.closePath();
  }

  function drawEntity(e) {
    const appear = easeOutBack(Math.min(1, (e.max - e.life) / 0.18));
    let scale = e.attract ? 0.9 : Math.max(0.05, appear);
    let alpha = 1;
    if (e.hit) {
      scale = 1 + e.pop * 4;
      alpha = 1 - e.pop / 0.16;
    } else if (!e.attract && e.life < 0.22) {
      alpha = Math.max(0, e.life / 0.22);
    } else if (e.attract) {
      alpha = Math.min(1, e.life) * 0.9;
      scale = 0.86 + Math.sin(e.phase + e.rot) * 0.05;
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (e.kind === "note") drawNote(e, scale);
    else if (e.kind === "vinyl") drawVinyl(e, scale);
    else if (e.kind === "orb") drawOrb(e, scale);
    else drawBomb(e, scale);
    ctx.globalAlpha = 1;
  }

  function drawFx(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const f = floaters[i];
      f.life -= dt;
      if (f.life <= 0) {
        floaters.splice(i, 1);
        continue;
      }
      const k = 1 - f.life / f.max;
      ctx.globalAlpha = Math.min(1, f.life / 0.25);
      ctx.font = `700 ${f.size}px Outfit, sans-serif`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - k * 42);
    }
    ctx.globalAlpha = 1;
    if (mode === "play") {
      const bars = 5;
      const t = tune(elapsed);
      for (let i = 0; i < bars; i += 1) {
        const bh = 6 + ((Math.sin(elapsed * (6 + i) + i) + 1) * 0.5) * (10 + pulse * 16);
        const x = w / 2 + (i - (bars - 1) / 2) * 12;
        ctx.fillStyle = i % 2 ? "#f0c36a" : "#F96302";
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x, h - 16 - bh, 6, bh);
      }
      ctx.globalAlpha = 1;
      void t;
    }
  }

  function frame(now) {
    if (!running) return;
    if (!last) last = now;
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    if (viewOn) {
      update(dt);
      drawBackground();
      for (const e of entities) drawEntity(e);
      drawFx(dt);
      if (mode === "play") setHud();
      const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.72);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
    }
    raf = requestAnimationFrame(frame);
  }

  function ensure() {
    if (running) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  canvas.addEventListener("pointerdown", pointer, { passive: false });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  const observer = new ResizeObserver(() => resize());
  observer.observe(ui.stage);
  resize();
  for (let i = 0; i < 6; i += 1) spawnAttract();
  ensure();

  return {
    start,
    resize,
    setActive(on) {
      viewOn = on;
      if (!on && mode === "play") {
        paused = true;
      }
      if (on) {
        resize();
        ensure();
        ui.pause.hidden = !(paused && mode === "play");
      }
    },
    get mode() {
      return mode;
    },
    get score() {
      return Math.floor(score);
    },
    get best() {
      return best;
    },
    finish() {
      if (mode !== "over") end();
    },
    targets() {
      return entities
        .filter((e) => !e.hit && !e.attract && e.kind !== "bomb")
        .map((e) => ({ x: e.x, y: e.y, r: e.r, kind: e.kind }));
    },
  };
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t));
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
}
