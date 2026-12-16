/* ============================================================
   CLICKABLE DEMOS — modal with self-contained mini-apps.
   2048, Flash Memory and Draw a Circle are playable right here;
   every other game opens its live page in an embedded frame.
   ============================================================ */
(function () {
  'use strict';
  const VL = (window.VL = window.VL || {});
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const dprOf = () => Math.min(window.devicePixelRatio || 1, 2);

  const modal = $('#modal'), body = $('#modalBody'), title = $('#modalTitle'), tag = $('#modalTag'), openLink = $('#modalOpen');
  let cleanup = null, lastFocus = null, isOpen = false;

  const demos = {};

  /* ---------- 2048 (real engine from screens.js) ---------- */
  demos['2048'] = (host) => {
    host.appendChild(el('div', 'demo demo--2048',
      '<div class="demo__hud"><span class="demo__stat">SCORE <b id="d-score">0</b></span><button type="button" class="btn btn--sm" id="d-new">New game</button></div>' +
      '<canvas class="demo__canvas" aria-label="2048 board"></canvas>' +
      '<p class="demo__hint">Arrow keys / WASD — or swipe on the board</p>'));
    const cv = $('.demo__canvas', host), ctx = cv.getContext('2d'), S = 360, dpr = dprOf();
    cv.width = cv.height = S * dpr;
    const g = new VL.Game2048();
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, S, S);
      ctx.fillStyle = 'rgba(255,255,255,.05)'; rr(0, 0, S, S, 14); ctx.fill();
      const gap = 10, cell = (S - gap * 5) / 4;
      for (let i = 0; i < 16; i++) {
        const x = gap + (i % 4) * (cell + gap), y = gap + Math.floor(i / 4) * (cell + gap), v = g.g[i];
        ctx.fillStyle = v ? (VL.TILE_COL[v] || '#3DBE8B') : 'rgba(255,255,255,.06)'; rr(x, y, cell, cell, 9); ctx.fill();
        if (v) { ctx.fillStyle = v <= 4 ? '#6b5f4f' : '#fff'; ctx.font = `800 ${v > 999 ? 26 : v > 99 ? 30 : 36}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v, x + cell / 2, y + cell / 2 + 2); }
      }
      if (g.over) { ctx.fillStyle = 'rgba(0,0,0,.78)'; rr(0, 0, S, S, 14); ctx.fill(); ctx.fillStyle = '#3DBE8B'; ctx.font = '800 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('No moves left', S / 2, S / 2 - 8); ctx.fillStyle = '#ECE8E1'; ctx.font = '700 16px system-ui, sans-serif'; ctx.fillText('Score ' + g.score + ' — press New game', S / 2, S / 2 + 26); }
      $('#d-score', host).textContent = g.score;
    }
    const keyMap = { ArrowLeft: 0, a: 0, A: 0, ArrowUp: 1, w: 1, W: 1, ArrowRight: 2, d: 2, D: 2, ArrowDown: 3, s: 3, S: 3 };
    const onKey = (e) => { if (e.key in keyMap) { e.preventDefault(); g.move(keyMap[e.key]); draw(); } };
    let sx = 0, sy = 0;
    const onDown = (e) => { sx = e.clientX; sy = e.clientY; };
    const onUp = (e) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; g.move(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 2) : (dy < 0 ? 1 : 3)); draw(); };
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey);
    $('#d-new', host).addEventListener('click', () => { g.reset(); draw(); });
    draw();
    return () => window.removeEventListener('keydown', onKey);
  };

  /* ---------- Flash Memory ---------- */
  demos['flash-memory'] = (host) => {
    host.appendChild(el('div', 'demo demo--memory',
      '<div class="demo__hud"><span class="demo__stat">LEVEL <b id="m-lvl">0</b></span><span class="demo__stat">BEST <b id="m-best">0</b></span><button type="button" class="btn btn--gold btn--sm" id="m-start">Start</button></div>' +
      '<div class="memgrid" id="m-grid"></div><p class="demo__hint" id="m-msg">Watch the pads, then repeat the pattern.</p>'));
    const grid = $('#m-grid', host), msg = $('#m-msg', host), pads = [], timers = [];
    let seq = [], pos = 0, accepting = false, best = 0;
    for (let i = 0; i < 9; i++) {
      const b = el('button', 'pad'); b.type = 'button'; b.setAttribute('aria-label', 'Pad ' + (i + 1));
      b.addEventListener('pointerdown', () => press(i)); grid.appendChild(b); pads.push(b);
    }
    const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
    const flash = (i, ms) => { pads[i].classList.add('on'); later(() => pads[i].classList.remove('on'), ms || 320); };
    function show() {
      accepting = false; pos = 0; msg.textContent = 'Watch…';
      seq.forEach((p, k) => later(() => flash(p), 500 + k * 620));
      later(() => { accepting = true; msg.textContent = 'Your turn'; }, 500 + seq.length * 620);
    }
    function next() { seq.push(Math.floor(Math.random() * 9)); $('#m-lvl', host).textContent = seq.length; show(); }
    function press(i) {
      if (!accepting) return;
      flash(i, 180);
      if (i !== seq[pos]) {
        accepting = false; best = Math.max(best, seq.length - 1); $('#m-best', host).textContent = best;
        msg.textContent = 'Missed it at level ' + seq.length + '. Press Start to go again.'; pads.forEach((p) => p.classList.add('bad')); later(() => pads.forEach((p) => p.classList.remove('bad')), 500); return;
      }
      if (++pos === seq.length) { accepting = false; msg.textContent = 'Nice!'; later(next, 700); }
    }
    $('#m-start', host).addEventListener('click', () => { timers.forEach(clearTimeout); seq = []; $('#m-lvl', host).textContent = 0; later(next, 250); });
    return () => timers.forEach(clearTimeout);
  };

  /* ---------- Draw a Circle ---------- */
  demos['draw-a-circle'] = (host) => {
    host.appendChild(el('div', 'demo demo--circle',
      '<div class="demo__hud"><span class="demo__stat">SCORE <b id="c-score">—</b></span><span class="demo__stat">BEST <b id="c-best">—</b></span><button type="button" class="btn btn--sm" id="c-clear">Clear</button></div>' +
      '<canvas class="demo__canvas" aria-label="Drawing area"></canvas><p class="demo__hint" id="c-msg">Draw one clean circle in a single stroke.</p>'));
    const cv = $('.demo__canvas', host), ctx = cv.getContext('2d'), S = 360, dpr = dprOf();
    cv.width = cv.height = S * dpr; cv.style.touchAction = 'none';
    let pts = [], drawing = false, best = 0;
    function render(result) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, S, S);
      ctx.fillStyle = 'rgba(255,255,255,.03)'; ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = 'rgba(61,190,139,.55)'; ctx.beginPath(); ctx.arc(S / 2, S / 2, 3, 0, 7); ctx.fill();
      if (result) { ctx.setLineDash([6, 7]); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(result.cx, result.cy, result.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      if (pts.length > 1) { ctx.strokeStyle = '#3DBE8B'; ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); }
    }
    function score() {
      if (pts.length < 20) return null;
      const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
      const ds = pts.map((p) => Math.hypot(p.x - cx, p.y - cy)), r = ds.reduce((a, d) => a + d, 0) / ds.length;
      const err = ds.reduce((a, d) => a + Math.abs(d - r), 0) / ds.length / r;
      const gap = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) / r;
      let turn = 0; for (let i = 1; i < pts.length; i++) { let d = Math.atan2(pts[i].y - cy, pts[i].x - cx) - Math.atan2(pts[i - 1].y - cy, pts[i - 1].x - cx); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turn += d; }
      const cover = Math.min(1, Math.abs(turn) / (Math.PI * 2));
      const s = Math.max(0, 100 - err * 260 - gap * 18) * (0.4 + 0.6 * cover);
      return { s, cx, cy, r, cover };
    }
    const pos = (e) => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) * S / b.width, y: (e.clientY - b.top) * S / b.height }; };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); drawing = true; pts = [pos(e)]; $('#c-msg', host).textContent = 'Keep going…'; render(); });
    cv.addEventListener('pointermove', (e) => { if (!drawing) return; pts.push(pos(e)); render(); });
    const end = () => {
      if (!drawing) return; drawing = false; const r = score();
      if (!r) { $('#c-msg', host).textContent = 'Too short — try a full loop.'; return; }
      const v = r.s.toFixed(1); $('#c-score', host).textContent = v + '%'; if (r.s > best) { best = r.s; $('#c-best', host).textContent = v + '%'; }
      $('#c-msg', host).textContent = r.cover < 0.85 ? 'That wasn\'t a full loop.' : r.s > 94 ? 'Suspiciously perfect.' : r.s > 80 ? 'Clean.' : 'Wobbly — go again.'; render(r);
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    $('#c-clear', host).addEventListener('click', () => { pts = []; $('#c-score', host).textContent = '—'; $('#c-msg', host).textContent = 'Draw one clean circle in a single stroke.'; render(); });
    render();
    return () => {};
  };

  /* ---------- modal plumbing ---------- */
  function openGame(game) {
    // games open on vatsal.lol in a new tab (no in-page player)
    const a = document.createElement('a'); a.href = VL.gameUrl(game); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
  }
  function openGameInModal(game) {
    if (!modal) return;
    if (cleanup) { cleanup(); cleanup = null; }
    body.innerHTML = '';
    const url = VL.gameUrl(game);
    title.textContent = game.title; tag.textContent = demos[game.slug] ? 'Playable demo' : 'Live game';
    openLink.href = url;
    if (demos[game.slug]) cleanup = demos[game.slug](body, game);
    else {
      const f = el('iframe'); f.title = game.title + ' — live on VATSAL.LOL'; f.src = url; f.allow = 'fullscreen; autoplay'; f.loading = 'lazy';
      body.appendChild(f);
      body.appendChild(el('p', 'modal__note', 'Not loading? <a href="' + url + '" target="_blank" rel="noopener">Open ' + game.title + ' in a new tab ↗</a>'));
    }
    lastFocus = document.activeElement;
    modal.hidden = false; modal.setAttribute('aria-hidden', 'false'); document.documentElement.classList.add('modal-open');
    requestAnimationFrame(() => { modal.classList.add('is-open'); $('#modalClose').focus({ preventScroll: true }); });
    isOpen = true;
  }
  function openVideo(v) {
    if (!modal) return;
    if (cleanup) { cleanup(); cleanup = null; }
    body.innerHTML = '';
    const url = 'https://www.youtube.com/shorts/' + v.id;
    title.textContent = v.title; tag.textContent = 'Showreel'; openLink.href = url;
    const wrap = el('div', 'vframe'), f = el('iframe');
    f.title = v.title; f.src = 'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&playsinline=1'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    wrap.appendChild(f); body.appendChild(wrap);
    body.appendChild(el('p', 'modal__note', 'Player not loading (some browsers block embeds on local files)? <a href="' + url + '" target="_blank" rel="noopener">Watch on YouTube ↗</a>'));
    lastFocus = document.activeElement;
    modal.hidden = false; modal.setAttribute('aria-hidden', 'false'); document.documentElement.classList.add('modal-open');
    requestAnimationFrame(() => { modal.classList.add('is-open'); $('#modalClose').focus({ preventScroll: true }); });
    isOpen = true;
  }
  function close() {
    if (!isOpen) return; isOpen = false;
    modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); document.documentElement.classList.remove('modal-open');
    if (cleanup) { cleanup(); cleanup = null; }
    setTimeout(() => { if (!isOpen) { modal.hidden = true; body.innerHTML = ''; } }, 220);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  if (modal) {
    modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
    window.addEventListener('keydown', (e) => {
      if (!isOpen) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { // simple focus trap
        const f = modal.querySelectorAll('a[href],button,iframe,[tabindex="0"]'); if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // keep wheel/touch scrolling inside the modal from scrubbing the 3D scene behind it
    modal.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  }
  VL.openVideo = openVideo; VL.openGame = openGame; VL.closeGame = close; VL.isModalOpen = () => isOpen;
})();
