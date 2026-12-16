/* ============================================================
   MAIN — master render loop, scroll state, layout measurement,
   pointer/touch handling, nav, typewriter, counters, accordions.
   ============================================================ */
(function () {
  'use strict';
  const VL = (window.VL = window.VL || {});
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX_DT = 0.05;

  /* ---------- scene (falls back to a plain scrolling page if WebGL is unavailable) ---------- */
  const canvas = $('#gl');
  let scene = null;
  try { scene = window.THREE ? VL.createScene(canvas) : null; } catch (e) { console.warn('WebGL scene failed:', e); scene = null; }
  VL.scene = scene;
  if (!scene) root.classList.add('no-gl');

  /* ---------- layout measurement (camera keyframes pinned to real DOM offsets) ---------- */
  const secs = {};
  ['hero', 'about', 'journey', 'gallery', 'skills', 'reel', 'resume', 'contact'].forEach((id) => { secs[id] = document.getElementById(id); });
  let L = null;
  function measure() {
    const vh = window.innerHeight, vw = window.innerWidth, sy = window.scrollY;
    const top = (el) => el.getBoundingClientRect().top + sy, h = (el) => el.offsetHeight;
    L = {
      width: vw, height: vh,
      aboutTop: top(secs.about), aboutBottom: top(secs.about) + h(secs.about) - vh,
      journeyTop: top(secs.journey), journeyBottom: top(secs.journey) + h(secs.journey) - vh,
      galleryTop: top(secs.gallery), galleryBottom: top(secs.gallery) + h(secs.gallery) - vh,
      skillsTop: top(secs.skills), skillsBottom: top(secs.skills) + h(secs.skills) - vh,
      reelTop: top(secs.reel),
      resumeTop: top(secs.resume),
      endY: Math.max(0, document.documentElement.scrollHeight - vh)
    };
    if (scene) scene.setLayout(L);
  }
  let mq = 0;
  const queueMeasure = () => { cancelAnimationFrame(mq); mq = requestAnimationFrame(() => { measure(); }); };
  window.addEventListener('resize', () => { if (scene) scene.resize(window.innerWidth, window.innerHeight); queueMeasure(); });
  if ('ResizeObserver' in window) new ResizeObserver(queueMeasure).observe(document.body);
  window.addEventListener('load', queueMeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueMeasure);
  if (scene) scene.resize(window.innerWidth, window.innerHeight);
  measure();

  /* ---------- pointer ---------- */
  const pointer = { x: 0, y: 0, cx: 0, cy: 0, inside: false };
  const tip = $('#tip');
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') { pointer.inside = false; return; }
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1; pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    pointer.cx = e.clientX; pointer.cy = e.clientY; pointer.inside = true;
    if (tip) tip.style.transform = 'translate3d(' + (e.clientX + 16) + 'px,' + (e.clientY + 18) + 'px,0)';
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.inside = false; });
  window.addEventListener('blur', () => { pointer.inside = false; });

  /* ---------- gallery chips, hover label, click-to-open ---------- */
  const chips = $('#chips'), gLabel = $('#gLabelText'), hint = 'Hover a screen — click to open';
  const chipEls = VL.games.map((g, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.setAttribute('role', 'listitem');
    b.innerHTML = '<span>' + g.title + '</span>';
    b.addEventListener('mouseenter', () => scene && scene.setForced(i));
    b.addEventListener('focus', () => scene && scene.setForced(i));
    b.addEventListener('mouseleave', () => scene && scene.setForced(-1));
    b.addEventListener('blur', () => scene && scene.setForced(-1));
    b.addEventListener('click', () => VL.openGame(g));
    chips.appendChild(b); return b;
  });
  function onHover(idx) {
    chipEls.forEach((c, i) => c.classList.toggle('is-hot', i === idx));
    document.body.classList.toggle('is-hot', idx >= 0);
    if (gLabel) gLabel.textContent = idx >= 0 ? VL.games[idx].title + ' — click to open' : hint;
    if (tip) { tip.textContent = idx >= 0 ? VL.games[idx].title + '  ·  click to open' : ''; tip.classList.toggle('is-on', idx >= 0); }
  }
  if (scene) {
    scene.onHover = onHover;
    // taps / clicks on the canvas (sections let pointer events through to it)
    canvas.addEventListener('click', (e) => {
      if (VL.isModalOpen()) return;
      if (!scene.isGalleryActive()) return;
      const idx = scene.pick(e.clientX, e.clientY);
      if (idx >= 0) VL.openGame(VL.games[idx]);
    });
  }
  onHover(-1);

  /* ---------- no intro: the page opens straight on the PC / portal hero ---------- */
  if (scene) scene.setIntro(0);

  /* ---------- nav (HUD) ---------- */
  const navLinks = $$('[data-go]');
  function targetY(name) {
    if (!L) return 0;
    switch (name) {
      case 'top': return 0;
      case 'about': return L.aboutTop;
      case 'journey': return L.journeyTop;
      case 'gallery': return L.galleryTop;
      case 'skills': return L.skillsTop;
      case 'reel': return L.reelTop;
      case 'resume': return L.resumeTop;
      case 'contact': return L.endY;
      default: return 0;
    }
  }
  function goTo(name) { measure(); window.scrollTo({ top: targetY(name), behavior: reduced ? 'auto' : 'smooth' }); }
  const menu = $('#menu'), menuBtn = $('#menuBtn');
  function setMenu(on) { menu.classList.toggle('is-open', on); menu.setAttribute('aria-hidden', String(!on)); menuBtn.setAttribute('aria-expanded', String(on)); menuBtn.setAttribute('aria-label', on ? 'Close menu' : 'Open menu'); root.classList.toggle('modal-open', on); }
  menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false); });
  navLinks.forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); const wasOpen = menu.classList.contains('is-open'); if (wasOpen) setMenu(false);
    setTimeout(() => goTo(a.dataset.go), wasOpen ? 60 : 0);
  }));
  const navBtns = $$('.hud__link, .menu__link');
  const hudInd = $('#hudInd'), hudLinks = $('#hudLinks'), hudNow = $('#hudNow'), hudPct = $('#hudPct');
  let navActive = -1; root.classList.add('at-portal');
  const navKeys = ['top', 'journey', 'gallery', 'skills', 'reel', 'resume', 'contact'];
  const navNames = ['Portal', 'Journey', 'Screens', 'Stack', 'Reel', 'Resume', 'Connect'];
  function moveInd() {
    const el = $('.hud__link.is-active', hudLinks); if (!el || !el.offsetWidth) return;
    hudInd.style.width = el.offsetWidth + 'px'; hudInd.style.transform = 'translateX(' + el.offsetLeft + 'px)';
  }
  window.addEventListener('resize', moveInd);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveInd);
  /* ---------- section palette (60-30-10): accent eases to the colour of the section you're in ---------- */
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  let themeTarget = hexRGB(VL.palette[0]), themeCur = themeTarget.slice(), themeKey = '';
  function stepTheme() {
    for (let i = 0; i < 3; i++) themeCur[i] += (themeTarget[i] - themeCur[i]) * 0.06;
    const r = Math.round(themeCur[0]), g = Math.round(themeCur[1]), b = Math.round(themeCur[2]), key = r + ',' + g + ',' + b;
    if (key === themeKey) return; themeKey = key;
    const st = root.style, hex = '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
    st.setProperty('--accent', hex); st.setProperty('--accent-soft', 'rgba(' + key + ',.14)'); st.setProperty('--accent-line', 'rgba(' + key + ',.45)');
    if (scene) scene.setTheme(hex);
  }
  function updateNav(y) {
    if (!L) return;
    const probe = y + L.height * 0.4;
    let k = 0;
    if (probe >= L.journeyTop) k = 1; if (probe >= L.galleryTop) k = 2; if (probe >= L.skillsTop) k = 3; if (probe >= L.reelTop) k = 4; if (probe >= L.resumeTop) k = 5;
    if (y >= L.endY - L.height * 0.35) k = 6;
    if (k !== navActive) { navActive = k; root.classList.toggle('at-portal', k === 0); themeTarget = hexRGB(VL.palette[k] || VL.palette[0]); navBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.go === navKeys[k])); hudNow.textContent = String(k + 1).padStart(2, '0') + ' · ' + navNames[k]; moveInd(); }
    hudPct.textContent = String(Math.round(Math.min(1, y / Math.max(1, L.endY)) * 100)).padStart(3, '0') + '%';
  }

  /* ---------- typewriter (cycles through the 5 brand fonts) ---------- */
  const tw = $('#tw');
  if (tw && !reduced) {
    const items = [['VATSAL BHAVSAR', 'f-oxanium'], ['VATSAL_BHAVSAR', 'f-mono'], ['VATSAL BHAVSAR', 'f-pixel'], ['VATSAL BHAVSAR', 'f-syne'], ['VATSAL BHAVSAR', 'f-logo']];
    let i = 0, n = items[0][0].length, del = true;
    const tick = () => {
      const cur = items[i][0];
      if (del) {
        n--; tw.textContent = cur.slice(0, n);
        if (n <= 0) { del = false; i = (i + 1) % items.length; tw.className = items[i][1]; return setTimeout(tick, 260); }
        return setTimeout(tick, 36);
      }
      n++; tw.textContent = items[i][0].slice(0, n);
      if (n >= items[i][0].length) { del = true; return setTimeout(tick, 2100); }
      setTimeout(tick, 70);
    };
    setTimeout(tick, 2400);
  }

  /* ---------- count-up stats ---------- */
  const statEls = $$('[data-count]');
  const countUp = (el) => {
    const to = +el.dataset.count, suf = el.dataset.suffix || '';
    if (reduced || to === 0) { el.textContent = to + suf; return; }
    const t0 = performance.now(), dur = 1300;
    const f = (now) => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + (k >= 1 ? suf : ''); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { countUp(e.target); io.unobserve(e.target); } }), { threshold: 0.6 });
    statEls.forEach((el) => io.observe(el));
  } else statEls.forEach(countUp);

  /* ---------- accordions ---------- */
  $$('.acc__btn').forEach((b) => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', String(!open)); b.parentElement.classList.toggle('is-open', !open);
  }));

  /* ---------- master loop ---------- */
  let curY = window.scrollY, last = performance.now(), bootDone = false;
  /* ---------- showreel cards + social marks ---------- */
  const grid = $('#reelGrid');
  if (grid && VL.reel) VL.reel.forEach((v) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'reelcard'; b.setAttribute('aria-label', 'Play ' + v.title);
    b.innerHTML = '<img alt="" loading="lazy" src="https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg"><span class="reelcard__tag"></span><span class="reelcard__play">▶</span><span class="reelcard__title"></span>';
    b.querySelector('img').addEventListener('error', function () { this.remove(); });
    b.querySelector('.reelcard__tag').textContent = v.tag; b.querySelector('.reelcard__title').textContent = v.title;
    b.addEventListener('click', () => VL.openVideo(v));
    grid.appendChild(b);
  });
  if (VL.icons) { const ig = $('#icIG'), yt = $('#icYT'); if (ig) ig.setAttribute('d', VL.icons.instagram.p); if (yt) yt.setAttribute('d', VL.icons.youtube.p); }

  const veil = $('#veil'), progress = $('#progress');
  function frame(now) {
    const dt = Math.min(MAX_DT, (now - last) / 1000); last = now;
    const rawY = window.scrollY;
    curY = reduced ? rawY : curY + (rawY - curY) * (1 - Math.exp(-dt * 6.5)); // damped scroll -> glides, never stutters on wheel ticks
    if (Math.abs(rawY - curY) < 0.05) curY = rawY;

    if (scene) {
      const dim = scene.update(curY, dt, now / 1000, pointer, { reduced });
      veil.style.opacity = dim.toFixed(3);
    }
    stepTheme();
    if (VL.physics) VL.physics.step(dt * 1000);
    if (L) { progress.style.transform = 'scaleX(' + Math.min(1, rawY / Math.max(1, L.endY)).toFixed(4) + ')'; updateNav(rawY); }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

})();
