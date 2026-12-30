import './styles/global.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createTranslator } from './data/i18n.js';
import {
  PUMP_MODELS,
  OTHER_PRODUCTS,
  LAND_TO_PUMP,
  GALLERY_ITEMS,
  buildWhatsAppUrl
} from './data/products.js';
import { detectWebGL, getQualityProfile } from './three/capabilities.js';
import { initHeroScene } from './three/heroScene.js';
import { initShowcaseScene } from './three/showcaseScene.js';
import { createStudioRenderer, initFinderPreview } from './three/studioRenderer.js';

gsap.registerPlugin(ScrollTrigger);

// Default language is Gujarati ('gu'); preserve user selection across reloads
const savedLang = (() => {
  try {
    return localStorage.getItem('vmd-lang') || 'gu';
  } catch {
    return 'gu';
  }
})();
const i18n = createTranslator(savedLang);
const t = i18n.t;

const quality = getQualityProfile();
const hasWebGL = detectWebGL();

// State
let selectedPumpId = 'B';
let currentStoryStep = 0;
let activeHotspot = null;
let showcaseApi = null;
let finderApi = null;

// ---------------- Helpers ----------------
function updateStaticWhatsAppLinks() {
  const generalUrl = buildWhatsAppUrl(t('wa.general'));
  ['header-wa-btn', 'hero-wa-btn', 'drawer-wa-btn', 'contact-wa-btn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('href', generalUrl);
  });
}

function updateStoryHud(step = currentStoryStep, progress = 0) {
  currentStoryStep = step;
  const idx = step + 1;
  const indexEl = document.getElementById('story-hud-index');
  const titleEl = document.getElementById('story-hud-title');
  const textEl = document.getElementById('story-hud-text');
  const fillEl = document.getElementById('story-progress-fill');

  if (indexEl) indexEl.textContent = t(`story.s${idx}.index`);
  if (titleEl) titleEl.textContent = t(`story.s${idx}.title`);
  if (textEl) textEl.textContent = t(`story.s${idx}.text`);
  if (fillEl && typeof progress === 'number') {
    fillEl.style.width = `${Math.max(0, Math.min(100, progress * 100))}%`;
  }
}

// ---------------- Model Selector & Showcase UI ----------------
function renderModelSelector() {
  const wrap = document.getElementById('model-selector');
  if (!wrap) return;
  wrap.innerHTML = '';

  PUMP_MODELS.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'model-btn' + (p.id === selectedPumpId ? ' is-active' : '');
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', p.id === selectedPumpId ? 'true' : 'false');
    btn.innerHTML = `<strong>${p.code}</strong><span>${t(p.landKey)}</span>`;
    btn.addEventListener('click', () => {
      selectedPumpId = p.id;
      renderModelSelector();
      updateSelectedPumpPanel();
      showcaseApi?.applyPumpConfig(p, true);
    });
    wrap.appendChild(btn);
  });
}

function updateSelectedPumpPanel() {
  const p = PUMP_MODELS.find((m) => m.id === selectedPumpId) || PUMP_MODELS[1];
  document.getElementById('sel-pump-name').textContent = p.code;
  document.getElementById('sel-pump-watts').textContent = p.watts;
  document.getElementById('sel-pump-benefit').textContent = t(p.benefitKey);
  document.getElementById('sel-pump-panels').textContent = t('showcase.panelCount', { n: p.panelsCount });
  document.getElementById('sel-pump-land').textContent = t(p.landKey);
  document.getElementById('sel-pump-flow').textContent = `${p.flowStrength.toFixed(2)}× (demo)`;

  const waBtn = document.getElementById('sel-pump-wa');
  const waText = document.getElementById('sel-pump-wa-text');
  waBtn.href = buildWhatsAppUrl(t('wa.product', { product: p.code }));
  waText.textContent = t('showcase.waCta', { pump: p.code });
}

function updateHotspotPopover() {
  const pop = document.getElementById('hotspot-popover');
  if (!pop) return;
  if (!activeHotspot) {
    pop.hidden = true;
    pop.classList.remove('is-open');
    return;
  }
  document.getElementById('hotspot-title').textContent = t(activeHotspot.titleKey);
  document.getElementById('hotspot-desc').textContent = t(activeHotspot.descKey);
  pop.hidden = false;
  pop.classList.add('is-open');
}

// ---------------- Smart Pump Finder ----------------
function updateFinder() {
  const form = document.getElementById('finder-form');
  if (!form) return;
  const land = form.querySelector('input[name="land"]:checked')?.value || '2-5';
  const cropSel = document.getElementById('finder-crop');
  const depthSel = document.getElementById('finder-depth');
  const cropText = cropSel.options[cropSel.selectedIndex]?.textContent || '';
  const depthText = depthSel.options[depthSel.selectedIndex]?.textContent || '';
  const landLabelKey = { '1-2': 'finder.land1', '2-5': 'finder.land2', '5-10': 'finder.land3', '10+': 'finder.land4' }[land];
  const landText = t(landLabelKey);

  const recId = LAND_TO_PUMP[land] || 'B';
  const recPump = PUMP_MODELS.find((m) => m.id === recId) || PUMP_MODELS[1];

  document.getElementById('finder-pump-title').textContent = recPump.code;
  document.getElementById('finder-pump-explain').textContent = t('finder.resultExplain', {
    land: landText,
    crop: cropText,
    pump: recPump.code
  });
  document.getElementById('finder-wa-btn').href = buildWhatsAppUrl(
    t('wa.finder', { land: landText, crop: cropText, depth: depthText, pump: recPump.code })
  );

  finderApi?.updatePump(recPump);
}

// ---------------- Product Catalogue (Distinct Asymmetric Layouts) ----------------
function renderCatalogueShell() {
  const root = document.getElementById('catalogue-layout');
  if (!root) return;
  root.innerHTML = '';

  const compactRow = document.createElement('div');
  compactRow.className = 'compact-row';

  OTHER_PRODUCTS.forEach((prod) => {
    const article = document.createElement('article');
    article.className = `product-item is-${prod.layout}`;
    article.dataset.productId = prod.id;
    article.innerHTML = `
      <div class="product-visual">
        <span class="product-tag" data-i18n="${prod.tagKey}">${t(prod.tagKey)}</span>
        <img data-studio-model="${prod.modelPath}" data-studio-id="${prod.id}" alt="${t(prod.titleKey)}" style="width:100%;height:100%;object-fit:contain;padding:12px;" />
      </div>
      <div class="product-body">
        <h3 data-i18n="${prod.titleKey}">${t(prod.titleKey)}</h3>
        <p data-i18n="${prod.lineKey}">${t(prod.lineKey)}</p>
        <div class="product-spec" data-i18n="${prod.specKey}">${t(prod.specKey)}</div>
        <a href="${buildWhatsAppUrl(t('wa.product', { product: prod.waName }))}"
           class="btn ${prod.layout === 'featured' ? 'btn-sun' : 'btn-green'}"
           target="_blank" rel="noopener noreferrer"
           data-wa-product="${prod.waName}"
           data-i18n="products.enquire">${t('products.enquire')}</a>
      </div>
    `;

    if (prod.layout === 'compact') {
      compactRow.appendChild(article);
    } else {
      root.appendChild(article);
    }
  });
  root.appendChild(compactRow);
}

function renderGalleryShell() {
  const rail = document.getElementById('gallery-rail');
  if (!rail) return;
  rail.innerHTML = '';

  GALLERY_ITEMS.forEach((item) => {
    const card = document.createElement('figure');
    card.className = 'gallery-card';
    card.innerHTML = `
      <div class="gallery-thumb">
        <img data-gallery-model="./models/${item.model}.glb" data-gallery-preset="${item.preset}" alt="${t(item.titleKey)}" />
        <span data-i18n="gallery.tag">${t('gallery.tag')}</span>
      </div>
      <figcaption class="gallery-meta">
        <h3 data-i18n="${item.titleKey}">${t(item.titleKey)}</h3>
        <p data-i18n="${item.subKey}">${t(item.subKey)}</p>
      </figcaption>
    `;
    rail.appendChild(card);
  });
}

async function hydrateStudioVisuals() {
  if (!hasWebGL) return;
  const studio = createStudioRenderer(quality);

  const presetAngles = {
    pv: { camYaw: 0.62, elev: 0.45, zoom: 1.48, floorColor: '#1d4c31' },
    heater: { camYaw: -0.68, elev: 0.42, zoom: 1.55, floorColor: '#c8d2c6' },
    rooftop: { camYaw: 0.56, elev: 0.58, zoom: 1.42, floorColor: '#cad3c8' },
    street: { camYaw: 0.95, elev: 0.25, zoom: 1.45, floorColor: '#c8d2c6' },
    submersible: { camYaw: 0.65, elev: 0.22, zoom: 1.55, floorColor: '#c8d2c6' }
  };

  // Lazy hydrate catalogue cards when near viewport
  const catImgs = document.querySelectorAll('img[data-studio-model]');
  for (const img of catImgs) {
    const url = img.dataset.studioModel;
    const id = img.dataset.studioId;
    try {
      const dataUrl = await studio.renderSnapshot(url, presetAngles[id] || {});
      img.src = dataUrl;
    } catch (err) {
      console.warn('Studio snapshot failed:', url, err);
    }
  }

  // Hydrate gallery concept renders from real 3D GLB assets
  const galConfig = {
    field: { bg: '#203828', camYaw: 0.72, elev: 0.48, zoom: 1.5, floorColor: '#36543d' },
    array: { bg: '#1e3547', camYaw: -0.65, elev: 0.44, zoom: 1.48, floorColor: '#2c4134' },
    rooftop: { bg: '#273831', camYaw: 0.6, elev: 0.56, zoom: 1.45, floorColor: '#38463e' },
    heater: { bg: '#243129', camYaw: 0.7, elev: 0.36, zoom: 1.52, floorColor: '#334239' },
    street: { bg: '#19262c', camYaw: 1.05, elev: 0.22, zoom: 1.45, floorColor: '#283630' }
  };

  const galImgs = document.querySelectorAll('img[data-gallery-model]');
  for (const img of galImgs) {
    const url = img.dataset.galleryModel;
    const preset = img.dataset.galleryPreset;
    try {
      const dataUrl = await studio.renderSnapshot(url, galConfig[preset] || {});
      img.src = dataUrl;
    } catch (err) {
      console.warn('Gallery snapshot failed:', url, err);
    }
  }

  studio.dispose();
}

// ---------------- Forms (Local Demo Only) ----------------
function wireDemoForm(formId, successId, resetId) {
  const form = document.getElementById(formId);
  const success = document.getElementById(successId);
  const resetBtn = document.getElementById(resetId);
  if (!form || !success) return;

  function setErr(input, msg) {
    const errEl = input.closest('.field')?.querySelector('.field-error');
    if (errEl) errEl.textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let valid = true;
    form.querySelectorAll('input[required], textarea[required]').forEach((input) => {
      const val = input.value.trim();
      setErr(input, '');
      if (!val) {
        setErr(input, t('form.errRequired'));
        valid = false;
      } else if (input.type === 'tel' && !/^[6-9]\d{9}$|^\d{10}$/.test(val.replace(/\D/g, ''))) {
        setErr(input, t('form.errPhone'));
        valid = false;
      } else if (input.tagName === 'TEXTAREA' && val.length < 8) {
        setErr(input, t('form.errShort'));
        valid = false;
      }
    });

    if (!valid) return;
    form.hidden = true;
    success.hidden = false;
  });

  resetBtn?.addEventListener('click', () => {
    form.reset();
    form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
    form.hidden = false;
    success.hidden = true;
  });
}

// ---------------- Navigation, Modal, Language & Motion ----------------
function wireNavigation() {
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');

  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 40);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  toggle?.addEventListener('click', () => {
    const open = drawer.hidden;
    drawer.hidden = !open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  drawer?.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      drawer.hidden = true;
      toggle?.setAttribute('aria-expanded', 'false');
    });
  });

  // Active nav indicator
  const navLinks = Array.from(document.querySelectorAll('.site-nav a'));
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = `#${entry.target.id}`;
          navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === id));
        }
      });
    },
    { rootMargin: '-40% 0px -50% 0px' }
  );
  sections.forEach((s) => spy.observe(s));
}

function wireModal() {
  const modal = document.getElementById('service-modal');
  const openBtn = document.getElementById('open-service-modal');
  const closeBtn = document.getElementById('close-service-modal');

  openBtn?.addEventListener('click', () => {
    if (typeof modal.showModal === 'function') modal.showModal();
    else modal.setAttribute('open', '');
  });
  closeBtn?.addEventListener('click', () => {
    modal.close();
  });
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });
}

function wireLanguageSwitch() {
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang-btn');
      i18n.setLang(lang);
      updateStaticWhatsAppLinks();
      updateStoryHud(currentStoryStep);
      renderModelSelector();
      updateSelectedPumpPanel();
      updateHotspotPopover();
      updateFinder();
      document.querySelectorAll('[data-wa-product]').forEach((el) => {
        el.href = buildWhatsAppUrl(t('wa.product', { product: el.dataset.waProduct }));
      });
    });
  });
}

function initSectionReveals() {
  if (quality.reduced) return;
  document.querySelectorAll('.section-head, .trust-pillar, .service-band, .product-item').forEach((el) => {
    gsap.from(el, {
      y: 26,
      opacity: 0,
      duration: 0.72,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 86%',
        once: true
      }
    });
  });
}

// ---------------- Boot ----------------
async function boot() {
  document.getElementById('quality-tier-label').textContent = quality.tier;

  renderCatalogueShell();
  renderGalleryShell();
  i18n.apply();
  updateStaticWhatsAppLinks();
  renderModelSelector();
  updateSelectedPumpPanel();
  updateFinder();
  wireNavigation();
  wireModal();
  wireLanguageSwitch();
  wireDemoForm('enquiry-form', 'enquiry-success', 'enquiry-reset');
  wireDemoForm('service-form', 'service-success', 'service-reset');

  // Wire Pump Finder live updates
  document.getElementById('finder-form')?.addEventListener('change', updateFinder);

  // Wire Showcase hotspot close & camera presets
  document.getElementById('hotspot-close')?.addEventListener('click', () => {
    activeHotspot = null;
    updateHotspotPopover();
    showcaseApi?.clearActiveHotspot();
  });
  document.getElementById('showcase-zoom-in')?.addEventListener('click', () => {
    showcaseApi?.zoomBy(0.78);
  });
  document.getElementById('showcase-zoom-out')?.addEventListener('click', () => {
    showcaseApi?.zoomBy(1.28);
  });
  document.getElementById('showcase-reset')?.addEventListener('click', () => {
    showcaseApi?.goToView('hero');
    document.querySelectorAll('[data-cam-view]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.camView === 'hero');
    });
  });
  document.querySelectorAll('[data-cam-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-cam-view]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      showcaseApi?.goToView(btn.dataset.camView);
    });
  });

  if (!hasWebGL) {
    document.getElementById('webgl-fallback').hidden = false;
    document.getElementById('hero-canvas').style.display = 'none';
    return;
  }

  // Hero + Scroll Storytelling Canvas
  const heroOverlay = document.getElementById('hero-overlay');
  const storyHud = document.getElementById('story-hud');
  const storyRail = document.getElementById('story-progress-rail');
  initHeroScene({
    canvas: document.getElementById('hero-canvas'),
    quality,
    onProgress(progress) {
      const heroOpacity = Math.max(0, 1 - progress * 5.2);
      heroOverlay.style.opacity = heroOpacity.toFixed(3);
      heroOverlay.style.pointerEvents = heroOpacity > 0.12 ? 'auto' : 'none';
      const showStory = progress > 0.13 && progress < 0.99;
      storyHud.classList.toggle('is-visible', showStory);
      storyRail?.classList.toggle('is-visible', showStory);
      const fillEl = document.getElementById('story-progress-fill');
      if (fillEl) fillEl.style.width = `${(progress * 100).toFixed(1)}%`;
    },
    onStoryStep(step, progress) {
      updateStoryHud(step, progress);
    }
  }).catch((err) => {
    console.error('Hero 3D scene failed:', err);
    document.getElementById('webgl-fallback').hidden = false;
  });

  // Initialize Interactive Showcase + Finder + Studio Snapshots lazily when ready
  const initialPump = PUMP_MODELS.find((m) => m.id === selectedPumpId) || PUMP_MODELS[1];

  const loadSecondaryScenes = () => {
    initShowcaseScene({
      canvas: document.getElementById('showcase-canvas'),
      hotspotLayer: document.getElementById('hotspot-layer'),
      quality,
      initialPump,
      onHotspotSelect(hs) {
        activeHotspot = hs;
        updateHotspotPopover();
      }
    }).then((api) => {
      showcaseApi = api;
    }).catch((err) => console.error('Showcase scene failed:', err));

    initFinderPreview({
      canvas: document.getElementById('finder-canvas'),
      quality,
      initialPump
    }).then((api) => {
      finderApi = api;
      updateFinder();
    }).catch((err) => console.error('Finder preview failed:', err));

    hydrateStudioVisuals();
  };

  if ('requestIdleCallback' in window) {
    requestIdleCallback(loadSecondaryScenes, { timeout: 1200 });
  } else {
    setTimeout(loadSecondaryScenes, 250);
  }

  initSectionReveals();
}

boot();
