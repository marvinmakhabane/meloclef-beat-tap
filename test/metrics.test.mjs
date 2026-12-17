import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzePixels,
  cleanName,
  rankConcepts,
  rankTitle,
  scoreConcept,
  CONCEPTS,
} from "../js/metrics.js";

test("rank titles climb with the score", () => {
  assert.equal(rankTitle(0), "Warm-Up Act");
  assert.equal(rankTitle(249), "Warm-Up Act");
  assert.equal(rankTitle(250), "Opening Act");
  assert.equal(rankTitle(600), "Support Slot");
  assert.equal(rankTitle(1100), "Festival Favorite");
  assert.equal(rankTitle(2000), "Main Stage");
  assert.equal(rankTitle(3200), "Main Stage Headliner");
});

test("cleanName keeps letters and drops the rest", () => {
  assert.equal(cleanName("  aya!! "), "aya");
  assert.equal(cleanName("Naledi-Jane"), "Naledi-Jane");
  assert.equal(cleanName("x".repeat(40)).length, 18);
});

test("a split-tone buffer has more punch than a flat gray frame", () => {
  const flat = new Uint8ClampedArray(40 * 40 * 4);
  flat.fill(128);
  const punch = new Uint8ClampedArray(40 * 40 * 4);
  for (let i = 0; i < punch.length; i += 4) {
    const on = i / 4 < 800;
    punch[i] = on ? 250 : 8;
    punch[i + 1] = on ? 250 : 8;
    punch[i + 2] = on ? 250 : 8;
    punch[i + 3] = 255;
  }
  const calm = analyzePixels(flat, 40, 40);
  const loud = analyzePixels(punch, 40, 40);
  assert.ok(loud.contrastPunch > calm.contrastPunch + 40);
  assert.ok(loud.dynamicRange > calm.dynamicRange + 40);
});

test("a name raises viral likelihood for the same picture", () => {
  const metrics = {
    contrastPunch: 72,
    dynamicRange: 70,
    framingBalance: 64,
    brightnessClarity: 68,
    saturation: 40,
    warmth: 62,
    mean: 110,
  };
  for (const concept of CONCEPTS) {
    const named = scoreConcept(metrics, concept, true);
    const plain = scoreConcept(metrics, concept, false);
    assert.ok(named.viral > plain.viral);
    assert.ok(named.trend > plain.trend);
    assert.ok(named.viral >= 1 && named.viral <= 99);
  }
});

test("rankConcepts orders by the combined score", () => {
  const entries = CONCEPTS.map((concept, index) => ({
    concept,
    scores: { viral: 40 + index * 8, trend: 50 + index },
  }));
  const ranked = rankConcepts(entries);
  assert.equal(ranked[0].concept.id, CONCEPTS[CONCEPTS.length - 1].id);
  assert.equal(ranked.at(-1).concept.id, CONCEPTS[0].id);
});
