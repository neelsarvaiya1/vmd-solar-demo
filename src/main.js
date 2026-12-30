import './styles/global.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createTranslator } from './data/i18n.js';
import {
  PUMP_MODELS,
  OTHER_PRODUCTS,
  GALLERY_ITEMS,
  recommendPump,
  buildWhatsAppUrl
} from './data/products.js';
import { calculateSubsidy } from './data/subsidy.js';
import { FAQ_ITEMS } from './data/faq.js';
import { detectWebGL, getQualityProfile, getHeroAutoLoadDecision } from './three/capabilities.js';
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
let heroApi = null;
let heroMode = 'poster'; // 'poster' | 'loading' | 'live' | 'no-webgl' | 'error'

// ---------------- Helpers ----------------
function applyExtendedI18n() {
  document.querySelectorAll('[data-i18n-alt]').forEach((el) => {
    const key = el.getAttribute('data-i18n-alt');
    if (key) el.setAttribute('alt', t(key));
  });
}

function updateStaticWhatsAppLinks() {
  const generalUrl = buildWhatsAppUrl(t('wa.general'));
  ['header-wa-btn', 'hero-wa-btn', 'drawer-wa-btn', 'contact-wa-btn', 'sticky-wa-btn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('href', generalUrl);
  });
}

function getPumpDisplayName(pump) {
  return t(pump.nameKey);
}

function getProductDisplayNameByValue(val) {
  const pump = PUMP_MODELS.find((m) => m.id === val);
  if (pump) return getPumpDisplayName(pump);
  const prod = OTHER_PRODUCTS.find((p) => p.id === val);
  if (prod) return t(prod.titleKey);
  return val;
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

// ---------------- Hero Poster / Live 3D Controller ----------------
function setHeroUiState(mode, noteKey = '') {
  heroMode = mode;
  const track = document.getElementById('hero');
  const canvas = document.getElementById('hero-canvas');
  const launchBtn = document.getElementById('launch-3d-btn');
  const noteEl = document.getElementById('hero-status-note');
  const scrollCue = document.getElementById('hero-scroll-cue');
  const isLive = mode === 'live';

  track?.classList.toggle('is-static-hero', !isLive);
  canvas?.classList.toggle('is-ready', isLive);
  if (scrollCue) scrollCue.hidden = !isLive;

  if (launchBtn) {
    const showBtn = mode === 'poster' || mode === 'error' || mode === 'loading';
    launchBtn.hidden = !showBtn;
    launchBtn.disabled = mode === 'loading';
    launchBtn.textContent = t(mode === 'loading' ? 'hero.launching3d' : 'hero.launch3d');
  }

  if (noteEl) {
    if (noteKey) {
      noteEl.dataset.noteKey = noteKey;
      noteEl.textContent = t(noteKey);
      noteEl.hidden = false;
    } else {
      delete noteEl.dataset.noteKey;
      noteEl.textContent = '';
      noteEl.hidden = true;
    }
  }
}

function startHero3D() {
  if (heroApi || !hasWebGL) return;
  const canvas = document.getElementById('hero-canvas');
  const heroOverlay = document.getElementById('hero-overlay');
  const storyHud = document.getElementById('story-hud');
  const storyRail = document.getElementById('story-progress-rail');

  setHeroUiState('loading', '');

  initHeroScene({
    canvas,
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
    },
    onContextLost() {
      heroApi = null;
      setHeroUiState('error', 'hero.error3dNote');
    }
  }).then((api) => {
    heroApi = api;
    setHeroUiState('live', '');
    ScrollTrigger.refresh();
  }).catch((err) => {
    console.warn('Hero 3D scene fallback to poster:', err);
    setHeroUiState('error', 'hero.error3dNote');
  });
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
    btn.innerHTML = `<strong>${getPumpDisplayName(p)}</strong><span>${t(p.landKey)}</span>`;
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
  const displayName = getPumpDisplayName(p);
  document.getElementById('sel-pump-name').textContent = displayName;
  document.getElementById('sel-pump-watts').textContent = t(p.specKey);
  document.getElementById('sel-pump-benefit').textContent = t(p.benefitKey);
  document.getElementById('sel-pump-panels').textContent = t('showcase.panelCount', { n: p.panelsCount });
  document.getElementById('sel-pump-land').textContent = t(p.landKey);
  document.getElementById('sel-pump-flow').textContent = t('showcase.flowVal', { x: p.flowStrength.toFixed(2) });

  const waBtn = document.getElementById('sel-pump-wa');
  const waText = document.getElementById('sel-pump-wa-text');
  waBtn.href = buildWhatsAppUrl(t('wa.product', { product: displayName }));
  waText.textContent = t('showcase.waCta', { pump: displayName });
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

// ---------------- Gujarat Rooftop Solar Subsidy Calculator ----------------
function updateSubsidyCalculator() {
  const sizeKey = document.querySelector('input[name="sub-size"]:checked')?.value || '2';
  const cat = document.querySelector('input[name="sub-cat"]:checked')?.value || 'general';
  const res = calculateSubsidy(sizeKey, cat);

  const netEl = document.getElementById('sub-net-cost');
  const tagEl = document.getElementById('sub-share-tag');
  const benchEl = document.getElementById('sub-benchmark');
  const centralEl = document.getElementById('sub-central');
  const stateEl = document.getElementById('sub-state-topup');
  const noteEl = document.getElementById('sub-special-note');
  const waBtn = document.getElementById('sub-wa-btn');

  if (!netEl) return;

  const formatINR = (val) => `₹${new Intl.NumberFormat('en-IN').format(Math.round(val))}`;

  if (res.stateEligible) {
    netEl.textContent = res.userPaysText;
    tagEl.textContent = t('subsidy.shareTag', { pct: res.pct });
    tagEl.classList.remove('is-ineligible');
    benchEl.textContent = res.benchmarkText;
    centralEl.textContent = formatINR(res.central);
    stateEl.textContent = res.stateText;

    if (res.isApprox) {
      noteEl.textContent = t('subsidy.approxNote');
      noteEl.hidden = false;
    } else {
      noteEl.hidden = true;
    }
  } else {
    netEl.textContent = t('subsidy.quoteFormula');
    tagEl.textContent = t('subsidy.noTopupTag');
    tagEl.classList.add('is-ineligible');
    benchEl.textContent = t('subsidy.benchmarkQuote');
    centralEl.textContent = formatINR(res.central);
    stateEl.textContent = res.stateText;
    noteEl.textContent = t('subsidy.capNote');
    noteEl.hidden = false;
  }

  const catLabel = t(cat === 'scst' ? 'subsidy.cat.scst' : 'subsidy.cat.general');
  waBtn.href = buildWhatsAppUrl(t('wa.subsidy', { kw: res.tier.label, category: catLabel }));
}

// ---------------- Smarter Agricultural Pump Finder ----------------
function updateFinder() {
  const form = document.getElementById('finder-form');
  if (!form) return;
  const land = form.querySelector('input[name="land"]:checked')?.value || '2-5';
  const depthSel = document.getElementById('finder-depth');
  const gridSel = document.getElementById('finder-grid');
  const cropSel = document.getElementById('finder-crop');

  const depth = depthSel?.value || '30-100';
  const grid = gridSel?.value || 'none';
  const crop = cropSel?.value || 'cotton';

  const landLabelKey = { '1-2': 'finder.land1', '2-5': 'finder.land2', '5-10': 'finder.land3', '10+': 'finder.land4' }[land];
  const landText = t(landLabelKey);
  const depthText = t(`finder.depth.${depth}`);
  const gridText = t(`finder.grid.${grid}`);
  const cropText = t(`finder.crop.${crop}`);

  const rec = recommendPump({ depth, land, crop, grid });
  const recPump = PUMP_MODELS.find((m) => m.id === rec.pumpId) || PUMP_MODELS[1];
  const pumpName = getPumpDisplayName(recPump);
  const typeText = t(rec.pumpTypeKey);

  document.getElementById('finder-pump-title').textContent = pumpName;
  document.getElementById('finder-hp-spec').textContent = t('finder.hpSpec', { hp: rec.hpRange, type: typeText });

  let explain = t('finder.resultExplain', {
    depth: depthText,
    land: landText,
    crop: cropText,
    hp: rec.hpRange,
    type: typeText,
    pump: pumpName
  });
  if (rec.adjustedUp) explain += ` ${t('finder.adjustedNote')}`;
  document.getElementById('finder-pump-explain').textContent = explain;
  document.getElementById('finder-grid-note').textContent = t(rec.gridNoteKey);

  const warnBox = document.getElementById('finder-power-warning');
  if (warnBox) warnBox.hidden = !rec.showDaytimeWarning;

  document.getElementById('finder-wa-btn').href = buildWhatsAppUrl(
    t('wa.finder', {
      depth: depthText,
      grid: gridText,
      land: landText,
      crop: cropText,
      hp: rec.hpRange,
      type: typeText,
      pump: pumpName
    })
  );

  finderApi?.updatePump(recPump);
}

// ---------------- Product Catalogue & Gallery ----------------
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
    const titleText = t(prod.titleKey);
    article.innerHTML = `
      <div class="product-visual">
        <img data-studio-model="${prod.modelPath}" data-studio-id="${prod.id}" data-i18n-alt="${prod.titleKey}" alt="${titleText}" />
      </div>
      <div class="product-body">
        <span class="product-tag" data-i18n="${prod.tagKey}">${t(prod.tagKey)}</span>
        <h3 data-i18n="${prod.titleKey}">${titleText}</h3>
        <p data-i18n="${prod.lineKey}">${t(prod.lineKey)}</p>
        <div class="product-spec" data-i18n="${prod.specKey}">${t(prod.specKey)}</div>
        <a href="${buildWhatsAppUrl(t('wa.product', { product: titleText }))}"
           class="btn ${prod.layout === 'featured' ? 'btn-sun' : 'btn-dark'}"
           target="_blank" rel="noopener noreferrer"
           data-wa-product-key="${prod.titleKey}"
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
        <img data-gallery-model="./models/${item.model}.glb" data-gallery-preset="${item.preset}" data-i18n-alt="${item.titleKey}" alt="${t(item.titleKey)}" />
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

function renderFaq() {
  const list = document.getElementById('faq-list');
  if (!list) return;
  list.innerHTML = '';

  FAQ_ITEMS.forEach((item, index) => {
    const details = document.createElement('details');
    details.className = 'faq-item';
    if (index === 0) details.open = true;
    details.innerHTML = `
      <summary data-i18n="${item.qKey}">${t(item.qKey)}</summary>
      <div class="faq-answer">
        <p data-i18n="${item.aKey}">${t(item.aKey)}</p>
      </div>
    `;
    list.appendChild(details);
  });
}

async function hydrateStudioVisuals() {
  if (!hasWebGL) return;
  const studio = createStudioRenderer(quality);

  const presetAngles = {
    pv: { bg: '#0D1510', camYaw: 0.62, elev: 0.42, zoom: 1.46, shadowOpacity: 0.9 },
    heater: { camYaw: -0.68, elev: 0.38, zoom: 1.54, shadowOpacity: 0.85 },
    rooftop: { camYaw: 0.56, elev: 0.54, zoom: 1.44, shadowOpacity: 0.85 },
    street: { camYaw: 0.95, elev: 0.24, zoom: 1.46, shadowOpacity: 0.8 },
    submersible: { camYaw: 0.65, elev: 0.2, zoom: 1.55, shadowOpacity: 0.75 }
  };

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

  const galConfig = {
    field: { bg: '#0D1510', camYaw: 0.72, elev: 0.44, zoom: 1.48 },
    array: { bg: '#101B15', camYaw: -0.65, elev: 0.42, zoom: 1.48 },
    rooftop: { bg: '#141D18', camYaw: 0.6, elev: 0.52, zoom: 1.44 },
    heater: { bg: '#0F1813', camYaw: 0.7, elev: 0.34, zoom: 1.52 },
    street: { bg: '#0C1410', camYaw: 1.05, elev: 0.2, zoom: 1.45 }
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

// ---------------- Forms → Open Pre-Filled WhatsApp + Inline Fallback ----------------
function wireWhatsAppForm(formId, successId, resetId, fallbackLinkId, type) {
  const form = document.getElementById(formId);
  const success = document.getElementById(successId);
  const resetBtn = document.getElementById(resetId);
  const fallbackLink = document.getElementById(fallbackLinkId);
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

    const fd = new FormData(form);
    const lines = [];
    if (type === 'enquiry') {
      lines.push(t('wa.enquiryHeader'));
      lines.push(`${t('wa.lbl.name')}: ${String(fd.get('name') || '').trim()}`);
      lines.push(`${t('wa.lbl.village')}: ${String(fd.get('village') || '').trim()}`);
      lines.push(`${t('wa.lbl.phone')}: ${String(fd.get('phone') || '').trim()}`);
      lines.push(`${t('wa.lbl.product')}: ${getProductDisplayNameByValue(String(fd.get('product') || 'B'))}`);
      const msg = String(fd.get('message') || '').trim();
      if (msg) lines.push(`${t('wa.lbl.message')}: ${msg}`);
    } else {
      lines.push(t('wa.serviceHeader'));
      lines.push(`${t('wa.lbl.name')}: ${String(fd.get('name') || '').trim()}`);
      lines.push(`${t('wa.lbl.village')}: ${String(fd.get('village') || '').trim()}`);
      lines.push(`${t('wa.lbl.phone')}: ${String(fd.get('phone') || '').trim()}`);
      lines.push(`${t('wa.lbl.pumpModel')}: ${String(fd.get('pumpModel') || '').trim()}`);
      lines.push(`${t('wa.lbl.problem')}: ${String(fd.get('problem') || '').trim()}`);
    }

    const url = buildWhatsAppUrl(lines.join('\n'));
    if (fallbackLink) fallbackLink.setAttribute('href', url);

    form.hidden = true;
    success.hidden = false;
    window.open(url, '_blank', 'noopener,noreferrer');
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

  const navLinks = Array.from(document.querySelectorAll('.site-nav a'));
  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 40);
    if (window.scrollY < 180) {
      navLinks.forEach((a) => a.classList.remove('is-active'));
    }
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
  closeBtn?.addEventListener('click', () => modal.close());
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });
}

function wireLanguageSwitch() {
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang-btn');
      i18n.setLang(lang);
      applyExtendedI18n();
      updateStaticWhatsAppLinks();
      updateStoryHud(currentStoryStep);
      renderModelSelector();
      updateSelectedPumpPanel();
      updateHotspotPopover();
      updateSubsidyCalculator();
      updateFinder();

      const noteEl = document.getElementById('hero-status-note');
      if (noteEl?.dataset.noteKey) noteEl.textContent = t(noteEl.dataset.noteKey);
      const launchBtn = document.getElementById('launch-3d-btn');
      if (launchBtn && !launchBtn.hidden) {
        launchBtn.textContent = t(heroMode === 'loading' ? 'hero.launching3d' : 'hero.launch3d');
      }

      document.querySelectorAll('[data-wa-product-key]').forEach((el) => {
        const name = t(el.dataset.waProductKey);
        el.href = buildWhatsAppUrl(t('wa.product', { product: name }));
      });
    });
  });
}

function initSectionReveals() {
  if (quality.reduced) return;
  document.querySelectorAll('.editorial-head, .trust-pillar, .service-band, .product-item, .subsidy-ledger, .kusum-notice').forEach((el) => {
    gsap.from(el, {
      y: 22,
      opacity: 0,
      duration: 0.65,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 88%',
        once: true
      }
    });
  });
}

// ---------------- Boot ----------------
async function boot() {
  renderCatalogueShell();
  renderGalleryShell();
  renderFaq();
  i18n.apply();
  applyExtendedI18n();
  updateStaticWhatsAppLinks();
  renderModelSelector();
  updateSelectedPumpPanel();
  updateSubsidyCalculator();
  updateFinder();
  wireNavigation();
  wireModal();
  wireLanguageSwitch();
  wireWhatsAppForm('enquiry-form', 'enquiry-success', 'enquiry-reset', 'enquiry-wa-fallback', 'enquiry');
  wireWhatsAppForm('service-form', 'service-success', 'service-reset', 'service-wa-fallback', 'service');

  // Wire Subsidy Calculator
  document.querySelectorAll('input[name="sub-cat"], input[name="sub-size"]').forEach((input) => {
    input.addEventListener('change', updateSubsidyCalculator);
  });

  // Wire Smarter Pump Finder
  document.getElementById('finder-form')?.addEventListener('change', updateFinder);

  // Wire Hero Launch 3D tap button
  document.getElementById('launch-3d-btn')?.addEventListener('click', () => {
    startHero3D();
  });

  // Wire Showcase controls
  document.getElementById('hotspot-close')?.addEventListener('click', () => {
    activeHotspot = null;
    updateHotspotPopover();
    showcaseApi?.clearActiveHotspot();
  });
  document.getElementById('showcase-zoom-in')?.addEventListener('click', () => showcaseApi?.zoomBy(0.78));
  document.getElementById('showcase-zoom-out')?.addEventListener('click', () => showcaseApi?.zoomBy(1.28));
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

  // Hero auto-load decision (always instant poster first; auto-upgrade to 3D unless Save-Data/2G/low-end/no-WebGL)
  const decision = getHeroAutoLoadDecision(quality, hasWebGL);
  if (!hasWebGL) {
    setHeroUiState('no-webgl', 'hero.noWebglNote');
  } else if (decision.autoLoad) {
    startHero3D();
  } else {
    setHeroUiState('poster', 'hero.staticNote');
  }

  // Secondary 3D scenes & studio renders
  if (hasWebGL) {
    const initialPump = PUMP_MODELS.find((m) => m.id === selectedPumpId) || PUMP_MODELS[1];
    const loadSecondary = () => {
      initShowcaseScene({
        canvas: document.getElementById('showcase-canvas'),
        hotspotLayer: document.getElementById('hotspot-layer'),
        quality,
        initialPump,
        t,
        onHotspotSelect(hs) {
          activeHotspot = hs;
          updateHotspotPopover();
        }
      }).then((api) => { showcaseApi = api; }).catch((err) => console.warn('Showcase failed:', err));

      initFinderPreview({
        canvas: document.getElementById('finder-canvas'),
        quality,
        initialPump
      }).then((api) => {
        finderApi = api;
        updateFinder();
      }).catch((err) => console.warn('Finder preview failed:', err));

      hydrateStudioVisuals();
    };

    if ('requestIdleCallback' in window) requestIdleCallback(loadSecondary, { timeout: 1200 });
    else setTimeout(loadSecondary, 250);
  }

  initSectionReveals();
}

boot();
