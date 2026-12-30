# VMD Solar Energy — Immersive 3D Web Experience (Client Demo)

Interactive 3D web proposal for **VMD Solar Energy** (Himmatnagar, Gujarat, India) built with **Vite**, **Three.js (WebGL)**, **GSAP ScrollTrigger**, **Vanilla JS/CSS**, and parametric **Sculta** 3D CAD/GLB assets.

> **Demo Notice:** All sample pump configurations, demo specs, opening hours, street address omission, and WhatsApp phone number (`910000000000`) are illustrative placeholders only. No fake GST numbers, certifications, awards, customer reviews, or real installation claims are included.

## Features
- **Cinematic 3D Hero & Scroll-Driven Narrative + Static Poster Fallback** — Persistent WebGL scene with procedural golden-hour sky dome, drifting clouds, `PMREM` environment lighting, multi-blade swaying crop field, Sculta-built solar array & pump station, double water ripples, splash droplets, DC cable pulses, and a 5-chapter GSAP ScrollTrigger camera journey. On Save-Data, `2g`/`slow-2g`, low-end devices, WebGL errors/timeout, or no-WebGL, displays a high-craft rendered static hero poster (`public/images/hero-poster.png`) with an on-demand **Launch 3D View** button.
- **Interactive 3D Product Showcase** — Real **2 / 4 / 6 / 8** physical 3D solar panel arrays across Sample Pumps A–D, flange-locked animated water outflow, OrbitControls with camera presets, zoom controls (`−`/`+`), reset button, and clickable localized 3D hotspots.
- **Gujarat Rooftop Solar Subsidy Calculator (Dec 2026 Verified)** — General vs SC/ST toggle across `1`, `2`, `2.18` (approx range noted), `3`, `4`, and `5 kW` tiers based on the Oct 22, 2026 Gujarat GR top-up + central PM Surya Ghar scheme, complete eligibility checklist, Dec 10, 2026 portal pause notice, and pre-filled WhatsApp CTA.
- **Smarter Agricultural Pump Finder & Honest PM-KUSUM Status** — Borewell depth in feet, existing grid power line, land size, and crop inputs produce practical HP suggestions with a live spinning 3D pump preview, daytime-power payoff warning, borewell-yield disclaimer, and honest Dec 2026 PM-KUSUM status notice (no unapproved subsidy promises).
- **Distinct Product Catalogue & 3D Concept Gallery** — All unique Sculta-built GLB models rendered directly through a shared offscreen Three.js studio renderer with honest concept-visual disclosures.
- **Bilingual Localization (GU/EN), FAQ, Forms → WhatsApp & Mobile Sticky Bar** — Gujarati default (`gu`) with live English (`en`) switching (including `img alt`, `<select>` options, and WhatsApp links), 5-topic bilingual FAQ accordion, Google Maps link + sample opening hours, enquiry & service forms that open pre-filled WhatsApp messages with clickable fallback links, and a `< 900px` sticky Call + WhatsApp mobile bar.

## AI-Assisted 3D Asset Pipeline (Sculta)
All `.glb` models in `public/models/` are generated from watertight parametric scripts in `assets/sculta/`:

```bash
npm run models            # rebuild all GLBs into public/models/
node scripts/build-models.mjs --render   # rebuild + render quad PNG previews
```

## Development & Build
```bash
npm install
npm run dev      # start local dev server
npm run build    # production build to dist/
npm run preview  # preview built bundle
```
