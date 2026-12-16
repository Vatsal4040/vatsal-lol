/* ============================================================
   MATTER.JS SKILL PILLS — real rigid bodies synced to DOM pills.
   Drop is triggered by IntersectionObserver the first time the
   arena scrolls into view. Dragging uses a custom pointer
   constraint (Matter.Mouse would swallow page scrolling).
   ============================================================ */
(function () {
  'use strict';
  const VL = (window.VL = window.VL || {});
  const M = window.Matter;
  const arena = document.getElementById('arena');
  if (!arena || !M) return;
  const { Engine, Bodies, Body, Composite, Constraint, Query } = M;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let engine = null, walls = [], pills = [], w = 0, h = 0, spawned = false, running = false;
  let drag = null, timers = [];

  const catColor = (id) => { const c = (VL.skillCats || []).filter((k) => k.id === id)[0]; return c ? c.color : (VL.theme && VL.theme.accent) || '#3DBE8B'; };
  // brand mark: solid-filled pills get a dark mark; outline pills show the official brand colour (lifted if it would vanish on black)
  function brandCol(hex) { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) < 70 ? '#ECE8E1' : hex; }
  function iconHTML(sk, filled) {
    const ic = sk.icon && VL.icons && VL.icons[sk.icon];
    if (ic) return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="' + (filled ? '#0a0a0a' : brandCol(ic.h)) + '"><path d="' + ic.p + '"/></svg>';
    return sk.mono ? '<span class="mono">' + sk.mono + '</span>' : '';
  }
  const wrapAng = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
  let filter = 'all', selected = null;
  const info = document.getElementById('skillInfo'), legend = document.getElementById('legend');
  function applyFilter() { pills.forEach((p) => p.el.classList.toggle('is-dim', filter !== 'all' && p.skill.cat !== filter)); }
  function select(p) {
    pills.forEach((q) => q.el.classList.remove('is-sel'));
    selected = p; if (!p) return; p.el.classList.add('is-sel');
    if (info) info.innerHTML = '<b></b><span></span>'; if (info) { info.firstChild.textContent = p.skill.label; info.lastChild.textContent = p.skill.desc || ''; }
  }
  if (legend && VL.skillCats) {
    [{ id: 'all', label: 'All', color: VL.theme.text }].concat(VL.skillCats).forEach((c) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lg' + (c.id === 'all' ? ' is-on' : ''); b.style.setProperty('--c', c.color);
      b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = c.label;
      b.addEventListener('click', () => { filter = c.id; Array.prototype.forEach.call(legend.children, (x) => x.classList.toggle('is-on', x === b)); applyFilter(); });
      legend.appendChild(b);
    });
  }

  function measure() { w = arena.clientWidth; h = arena.clientHeight; }

  function buildWalls() {
    if (!engine) return;
    walls.forEach((b) => Composite.remove(engine.world, b));
    const t = 120, o = { isStatic: true, friction: 0.15, restitution: 0.35 };
    walls = [
      Bodies.rectangle(w / 2, h + t / 2, w + 600, t, o),            // floor
      Bodies.rectangle(-t / 2, h / 2 - 600, t, h + 1600, o),         // left
      Bodies.rectangle(w + t / 2, h / 2 - 600, t, h + 1600, o),      // right
      Bodies.rectangle(w / 2, -1300, w + 600, t, o)                  // ceiling (far above the drop line)
    ];
    Composite.add(engine.world, walls);
  }

  function clear() {
    timers.forEach(clearTimeout); timers = [];
    pills.forEach((p) => { if (p.body) Composite.remove(engine.world, p.body); p.el.remove(); });
    pills = [];
    if (drag) { Composite.remove(engine.world, drag.c); drag = null; }
  }

  function spawn() {
    measure();
    if (!engine) { engine = Engine.create({ gravity: { x: 0, y: 1.05 } }); }
    buildWalls(); clear(); spawned = true;
    const list = VL.skills;
    list.forEach((s, i) => {
      const el = document.createElement('div');
      el.className = 'pill' + (s.core ? ' pill--core' : '');
      el.style.setProperty('--c', catColor(s.cat));
      el.innerHTML = iconHTML(s, !!s.core) + '<span></span>'; el.lastChild.textContent = s.label; el.setAttribute('aria-hidden', 'true');
      arena.appendChild(el);
      const pw = el.offsetWidth, ph = el.offsetHeight, rec = { el, body: null, pw, ph, skill: s };
      pills.push(rec);
      const make = () => {
        const x = pw / 2 + 12 + Math.random() * Math.max(10, w - pw - 24);
        rec.body = Bodies.rectangle(x, -ph - 20 - (reduced ? i * 4 : 0), pw, ph, { chamfer: { radius: ph / 2 }, restitution: 0.45, friction: 0.2, frictionAir: 0.012, density: 0.0022 });
        Body.setAngle(rec.body, (Math.random() - 0.5) * 1.2);
        Body.setAngularVelocity(rec.body, (Math.random() - 0.5) * 0.12);
        Composite.add(engine.world, rec.body); el.classList.add('is-live');
      };
      if (reduced) make(); else timers.push(setTimeout(make, 140 + i * 95));
    });
    applyFilter(); select(null); if (info) info.innerHTML = '<b>Tap a pill</b> for the story behind it.';
    if (reduced) { for (let k = 0; k < 420; k++) Engine.update(engine, 1000 / 60); sync(); }
  }

  function sync() {
    for (let i = 0; i < pills.length; i++) {
      const p = pills[i]; if (!p.body) continue;
      p.el.style.transform = 'translate3d(' + (p.body.position.x - p.pw / 2).toFixed(1) + 'px,' + (p.body.position.y - p.ph / 2).toFixed(1) + 'px,0) rotate(' + p.body.angle.toFixed(3) + 'rad)';
    }
  }

  // fixed 60Hz sub-steps (Matter is only stable at <= 16.667ms per update)
  let acc = 0;
  function step(dtMs) {
    if (!engine || !running) return;
    acc = Math.min(acc + dtMs, 50);
    while (acc >= 1000 / 60) {
      // self-righting: pills tip upright again so their labels stay readable (thrown/dragged pills still tumble)
      for (let i = 0; i < pills.length; i++) { const b = pills[i].body; if (!b || (drag && drag.c.bodyB === b)) continue; Body.setAngularVelocity(b, b.angularVelocity * 0.96 - wrapAng(b.angle) * 0.011); }
      Engine.update(engine, 1000 / 60); acc -= 1000 / 60;
    }
    sync();
  }

  /* ---- grab & throw ---- */
  const local = (e) => { const r = arena.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  arena.addEventListener('pointerdown', (e) => {
    if (!engine) return;
    const p = local(e), hit = Query.point(pills.map((q) => q.body).filter(Boolean), p)[0];
    if (!hit) return;
    e.preventDefault(); arena.setPointerCapture(e.pointerId);
    const c = Constraint.create({ pointA: p, bodyB: hit, pointB: { x: p.x - hit.position.x, y: p.y - hit.position.y }, stiffness: 0.16, damping: 0.1, length: 0 });
    Composite.add(engine.world, c); drag = { c, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), body: hit }; arena.classList.add('is-grabbing');
  });
  arena.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) { const p = local(e); drag.c.pointA.x = p.x; drag.c.pointA.y = p.y; } });
  const release = (e) => { if (!drag || e.pointerId !== drag.id) return;
    if (e.type === 'pointerup' && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7 && performance.now() - drag.t < 450) select(pills.filter((q) => q.body === drag.body)[0] || null);
    Composite.remove(engine.world, drag.c); drag = null; arena.classList.remove('is-grabbing'); };
  arena.addEventListener('pointerup', release); arena.addEventListener('pointercancel', release);

  /* ---- start when scrolled into view; pause when not visible ---- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        running = en.isIntersecting;
        if (en.isIntersecting && !spawned) spawn();
      });
    }, { threshold: 0.35 }).observe(arena);
  } else { spawn(); running = true; }

  const dropBtn = document.getElementById('drop');
  if (dropBtn) dropBtn.addEventListener('click', () => { spawn(); running = true; });

  let rz = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (!engine) return;
      measure(); buildWalls();
      pills.forEach((p) => { if (p.body) { Body.setPosition(p.body, { x: Math.min(p.body.position.x, w - p.pw / 2 - 4), y: Math.min(p.body.position.y, h - p.ph / 2 - 4) }); } });
    }, 150);
  });

  VL.physics = { step, isRunning: () => running };
})();
