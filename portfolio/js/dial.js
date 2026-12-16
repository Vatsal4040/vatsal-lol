/* ============================================================
   ROTARY JOURNEY DIAL — SVG + pointer-angle math.
   Drag the knob (or tap Prev/Next, or use arrow keys); it snaps
   to the nearest of 8 detents and cross-fades the milestone card.
   ============================================================ */
(function () {
  'use strict';
  const VL = (window.VL = window.VL || {});
  const dial = document.getElementById('dial');
  if (!dial) return;
  const NS = 'http://www.w3.org/2000/svg';
  const data = VL.milestones, N = data.length, STEP = 360 / N;
  const ticks = document.getElementById('dialTicks'), knob = document.getElementById('dialKnob');
  const cStep = document.getElementById('dialStep'), cYear = document.getElementById('dialYear');
  const jStep = document.getElementById('jStep'), jYear = document.getElementById('jYear'), jTitle = document.getElementById('jTitle'), jText = document.getElementById('jText'), card = document.getElementById('jCard');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = 160;

  const tickEls = [], labelEls = [];
  data.forEach((m, i) => {
    const a = (i * STEP - 90) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const ln = document.createElementNS(NS, 'line');
    ln.setAttribute('x1', C + cos * 118); ln.setAttribute('y1', C + sin * 118); ln.setAttribute('x2', C + cos * 140); ln.setAttribute('y2', C + sin * 140);
    ln.setAttribute('class', 'dial-tick'); ticks.appendChild(ln); tickEls.push(ln);
    const tx = document.createElementNS(NS, 'text');
    tx.setAttribute('x', C + cos * 94); tx.setAttribute('y', C + sin * 94); tx.setAttribute('class', 'dial-label'); tx.textContent = String(i + 1).padStart(2, '0'); // unique step numbers (the year is shown big in the centre)
    ticks.appendChild(tx); labelEls.push(tx);
  });

  let idx = -1, rot = 0, dragging = false, tween = null;
  const setRot = (deg) => { rot = deg; knob.setAttribute('transform', 'rotate(' + deg.toFixed(2) + ' ' + C + ' ' + C + ')'); };

  // year "rolls" (counts) to the new value instead of snapping
  let rollRaf = 0;
  function rollYear(to) {
    const a = parseInt(cYear.textContent, 10), b = parseInt(to, 10);
    cancelAnimationFrame(rollRaf);
    if (reduced || isNaN(a) || isNaN(b) || a === b) { cYear.textContent = to; return; }
    const t0 = performance.now(), D = 520;
    (function f(now) { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); cYear.textContent = k < 1 ? Math.round(a + (b - a) * e) : to; if (k < 1) rollRaf = requestAnimationFrame(f); })(t0);
  }

  function show(i, instant) {
    if (i === idx) return; idx = i; const m = data[i];
    tickEls.forEach((t, k) => t.classList.toggle('is-active', k === i));
    labelEls.forEach((t, k) => t.classList.toggle('is-active', k === i));
    cStep.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0'); rollYear(m.year);
    dial.setAttribute('aria-valuenow', i + 1); dial.setAttribute('aria-valuetext', m.year + ' — ' + m.title);
    const apply = () => { jStep.textContent = 'Step ' + String(i + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0'); jYear.textContent = m.year; jTitle.textContent = m.title; jText.textContent = m.text; card.classList.remove('is-swap'); };
    if (instant || reduced) apply(); else { card.classList.add('is-swap'); setTimeout(apply, 150); }
  }

  function snapTo(i) {
    const target = i * STEP + 360 * Math.round((rot - i * STEP) / 360);
    if (tween) cancelAnimationFrame(tween);
    if (reduced) { setRot(target); return; }
    const from = rot, t0 = performance.now(), dur = 380;
    const run = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      setRot(from + (target - from) * (e + Math.sin(k * Math.PI) * 0.04));
      tween = k < 1 ? requestAnimationFrame(run) : null;
    };
    tween = requestAnimationFrame(run);
  }
  const go = (i) => { i = (i + N) % N; show(i); snapTo(i); };

  const angleFrom = (e) => {
    const r = dial.getBoundingClientRect();
    let d = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI + 90;
    return d < 0 ? d + 360 : d;
  };
  dial.addEventListener('pointerdown', (e) => {
    dragging = true; dial.setPointerCapture(e.pointerId); if (tween) cancelAnimationFrame(tween); dial.classList.add('is-dragging');
    const a = angleFrom(e); setRot(a); show(Math.round(a / STEP) % N);
  });
  dial.addEventListener('pointermove', (e) => { if (!dragging) return; const a = angleFrom(e); setRot(a); show(Math.round(a / STEP) % N); });
  const end = () => { if (!dragging) return; dragging = false; dial.classList.remove('is-dragging'); snapTo(idx); };
  dial.addEventListener('pointerup', end); dial.addEventListener('pointercancel', end);
  dial.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); go(idx + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); go(idx - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); } else if (e.key === 'End') { e.preventDefault(); go(N - 1); }
  });
  document.getElementById('jPrev').addEventListener('click', () => go(idx - 1));
  document.getElementById('jNext').addEventListener('click', () => go(idx + 1));

  /* autoplay: walks through the years while the dial is on screen; any touch of the dial pauses it for a while */
  const prog = document.createElement('div'); prog.className = 'jprog'; prog.innerHTML = '<i></i>'; card.appendChild(prog);
  const AUTO = 3400, PAUSE = 7000; let seen = false, userAt = -1e9, timer = 0;
  const poke = () => { userAt = performance.now(); runProg(false); };
  function runProg(on) { const bar = prog.firstChild; bar.style.transition = 'none'; bar.style.width = '0'; if (!on) return; void bar.offsetWidth; bar.style.transition = 'width ' + AUTO + 'ms linear'; bar.style.width = '100%'; }
  function tickAuto() {
    const idle = performance.now() - userAt > PAUSE;
    if (!seen || dragging || document.hidden || reduced || !idle) { timer = setTimeout(tickAuto, 500); if (idle && seen && !dragging) runProg(true); return; }
    go(idx + 1); runProg(true); timer = setTimeout(tickAuto, AUTO);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen) { userAt = -1e9; runProg(true); clearTimeout(timer); timer = setTimeout(tickAuto, AUTO); } else runProg(false); }, { threshold: 0.5 }).observe(dial);
  dial.addEventListener('pointerdown', poke); dial.addEventListener('keydown', poke);
  document.getElementById('jPrev').addEventListener('click', poke); document.getElementById('jNext').addEventListener('click', poke);
  show(0, true); setRot(0);
})();
