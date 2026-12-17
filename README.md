# Meloclef Beat Tap

Mobile-first tap-to-play game, photo studio, and virality scout for [Meloclef](https://meloclef.com).

The static site is prepared for GitHub Pages at [https://marvinmakhabane.github.io/meloclef-beat-tap/](https://marvinmakhabane.github.io/meloclef-beat-tap/). Asset paths are relative, so the folder can be published as the site root of the `meloclef-beat-tap` repository.

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`.

## Play

Tap notes, golden vinyls, and festival orbs. Skip the red static glitch. Combos multiply the score. The crowd hype meter falls if the beats go quiet. Best score stays in `localStorage`. Sound is synthesized in the browser and unlocks on the first tap.

## Photo studio

Upload a photo or use the built-in sample portrait, add a name, and grade it on the device. Five looks stay free at social resolution, with a small `meloclef.com` watermark:

1. Noir Studio Icon
2. Meloclef Headliner Poster
3. Amapiano Neon Cut
4. Golden Editorial Cover
5. Classic Vinyl Sleeve

Three premium packs unlock with HD:

1. Umembeso / Wedding Studio Pack
2. Artist Single Cover Pack
3. VIP Birthday Headliner Pack

Processing is an HTML5 Canvas pipeline: cover crop, luminance, contrast curves, duotone or split-tone color, edge rim-light, grain, and typography. Photos are not uploaded.

**Cost: $0.00 per generation.**

Unlock HD & Packs is **R39** once on the device: watermark-free **2048px** downloads and the three packs. Paste live Yoco and PayFast URLs in `js/monetize-config.js`. Until those are set, **Pay via WhatsApp / EFT** opens a chat with Meloclef. The demo code `MELOCLEFPRO` unlocks the browser for testing.

A later cloud generative model would be a separate path. It would need an API key, a network call, and a per-image price. This version does not call one.

## Virality Scout

Each finished portrait is measured for contrast punch, dynamic range, framing balance, and brightness clarity. Those numbers mix with Facebook share signals — a name hook, scroll-stopping contrast, and brand-tag appeal — into Trend Potential and Viral Likelihood from 0 to 100.

## White-label events

Open a branded edition with query parameters:

`./index.html?event=Summer+Fest&date=18+Dec&venue=The+Yard&sponsor=Meloclef+Live&accent=%23FF5F00&ticket=https://meloclef.com&cta=Get+Tickets`

The start screen, Beat Tap banner, poster line (“I'M GOING TO [EVENT]”), share text, and ticket button follow those values. `pitch.html` lists the rand packages and builds a preview link.

## Ads

Game Over and the Photo Studio export bar have slots. With AdSense or a sponsor image empty in `js/monetize-config.js`, they show a Meloclef house card linking to meloclef.com and `pitch.html`.

## Share card

`og-preview.png` is a 1200×630 Open Graph image. `og:url` and `og:image` point at the GitHub Pages address above.
