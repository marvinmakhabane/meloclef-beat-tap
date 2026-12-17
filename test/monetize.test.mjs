import test from "node:test";
import assert from "node:assert/strict";
import { codesMatch, safeHttpUrl } from "../js/monetize-config.js";
import { parseAccent, readBrand } from "../js/brand.js";

test("the demo unlock code matches loosely typed input", () => {
  assert.equal(codesMatch("MELOCLEFPRO"), true);
  assert.equal(codesMatch(" meloclefpro "), true);
  assert.equal(codesMatch("MELO-CLEF"), false);
});

test("checkout links only accept http and https", () => {
  assert.equal(safeHttpUrl(""), "");
  assert.equal(safeHttpUrl("javascript:alert(1)"), "");
  assert.equal(safeHttpUrl("https://pay.yoco.com/meloclef"), "https://pay.yoco.com/meloclef");
});

test("white-label query params become a brand", () => {
  const brand = readBrand(
    "?event=Summer+Fest&date=18+Dec&venue=The+Yard&sponsor=Meloclef+Live&accent=%23FF5F00&ticket=https://meloclef.com&cta=Get+Tickets",
  );
  assert.equal(brand.event, "Summer Fest");
  assert.equal(brand.date, "18 Dec");
  assert.equal(brand.venue, "The Yard");
  assert.equal(brand.sponsor, "Meloclef Live");
  assert.equal(brand.accent, "#FF5F00");
  assert.equal(brand.ticket, "https://meloclef.com/");
  assert.equal(brand.cta, "Get Tickets");
  assert.equal(brand.active, true);
});

test("accent colors are hex only", () => {
  assert.equal(parseAccent("#ff5f00"), "#FF5F00");
  assert.equal(parseAccent("F96302"), "#F96302");
  assert.equal(parseAccent("orange"), "");
  assert.equal(parseAccent("#fff"), "");
});

test("a script-looking ticket url is dropped", () => {
  const brand = readBrand("?event=Gig&ticket=javascript:alert(1)");
  assert.equal(brand.event, "Gig");
  assert.equal(brand.ticket, "");
});
