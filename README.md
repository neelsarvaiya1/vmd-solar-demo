# VMD Solar Energy — Immersive 3D Web Experience (Client Demo)

Interactive 3D web proposal for **VMD Solar Energy** (Himmatnagar, Gujarat, India) built with **Vite**, **Three.js (WebGL)**, **GSAP ScrollTrigger**, **Vanilla JS/CSS**, and parametric **Sculta** 3D CAD/GLB assets.

> **Demo Notice:** All product models (`Sample Pump A–D`), specifications (`XX W`, `XXX LPD`, `X kW`), `[District]`/`[Year]` trust markers, and WhatsApp phone number (`910000000000`) are illustrative placeholders only. No real company claims, certifications, reviews, or backend submissions are included.

## Features
- **Cinematic 3D Hero & Scroll-Driven Narrative** — Persistent WebGL scene with procedural golden-hour sky dome, `PMREM` environment lighting, `InstancedMesh` crop field, Sculta-built solar array & pump station, flowing irrigation water jet, and a 5-chapter GSAP ScrollTrigger camera journey.
- **Interactive 3D Product Showcase** — Real **2 / 4 / 6 / 8** physical 3D solar panel arrays across Sample Pumps A–D, flange-locked animated water outflow, OrbitControls with camera presets, zoom controls (`−`/`+`), reset button, and clickable 3D hotspots with info popovers.
- **Smart Agricultural Pump Finder** — Land size, crop, water depth, and availability selector with a live spinning 3D pump preview and explicit illustrative-only disclaimer.
- **Distinct Product Catalogue & 3D Concept Gallery** — All 6 unique Sculta-built GLB models rendered directly through a shared offscreen Three.js studio renderer (`Solar PV Modules`, `Solar Water Heater`, `Rooftop Solar System`, `Solar Street Light`, `Solar Submersible Pump`, `Agricultural Solar Pump`).
- **Bilingual Localization** — Gujarati default (`gu`) with full real-time switching to English (`en`).
- **Adaptive Rendering & Accessibility** — Automatic `HIGH` / `MEDIUM` / `LOW` quality profiles, `IntersectionObserver` pausing, WebGL fallback, reduced-motion support, keyboard navigation, and accessible `<dialog>` service request modal.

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
