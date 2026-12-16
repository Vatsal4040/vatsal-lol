/* ORBIT "agentic circuit" — an animated PCB-style diagram: pulses hop from agent to agent.
   Pure canvas, no libraries. Recolours itself with the current section accent. */
(function () {
  'use strict';
  const cv = document.getElementById('circuit'); if (!cv) return;
  const ctx = cv.getContext('2d'), reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NODES = [
    ['Idea', 'human'], ['Research', 'agent'], ['Script', 'agent'], ['Visuals', 'Three.js · WebGPU'],
    ['Render', 'video'], ['Publish', 'YouTube · IG'], ['VATSAL.LOL', 'new game']
  ];
  const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [3, 6], [5, 0]]; // last one = feedback loop
  let W = 0, H = 0, dpr = 1, nodes = [], paths = [], nw = 120, nh = 46, mobile = false;

  function accent() { const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); return v || '#3DBE8B'; }
  function layout() {
    const r = cv.getBoundingClientRect(); W = Math.max(280, Math.round(r.width || 900)); mobile = W < 620;
    nw = mobile ? 92 : 122; nh = mobile ? 42 : 48;
    const cols = mobile ? 3 : 6, colW = (W - nw) / (cols - 1), rowH = mobile ? 84 : 92;
    const grid = mobile ? [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [0, 1], [2, 2]] : [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [3, 1]];
    nodes = grid.map(([c, rw]) => ({ x: nw / 2 + c * colW, y: nh / 2 + 6 + rw * rowH, flash: 0 }));
    H = mobile ? nh + 12 + 2 * rowH + 8 : nh + 12 + rowH + 52;
    dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
    // mobile serpentine order differs from list order: map logical order IDEA..PUBLISH to grid slots as above
    paths = EDGES.map(([a, b], i) => {
      const A = nodes[a], B = nodes[b];
      if (i === 6 && !mobile) { const by = H - 14; return [[A.x, A.y + nh / 2], [A.x, by], [B.x, by], [B.x, B.y + nh / 2]]; }
      if (A.y === B.y) return [[A.x + Math.sign(B.x - A.x) * nw / 2, A.y], [B.x - Math.sign(B.x - A.x) * nw / 2, B.y]];
      if (A.x === B.x) return [[A.x, A.y + Math.sign(B.y - A.y) * nh / 2], [B.x, B.y - Math.sign(B.y - A.y) * nh / 2]];
      return [[A.x, A.y], [B.x, B.y]];
    });
    paths.forEach((p) => { p.len = 0; p.seg = []; for (let k = 1; k < p.length; k++) { const l = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); p.seg.push(l); p.len += l; } });
  }
  function at(p, t) { let d = t * p.len; for (let k = 0; k < p.seg.length; k++) { if (d <= p.seg[k] || k === p.seg.length - 1) { const u = p.seg[k] ? Math.min(1, d / p.seg[k]) : 1; return [p[k][0] + (p[k + 1][0] - p[k][0]) * u, p[k][1] + (p[k + 1][1] - p[k][1]) * u]; } d -= p.seg[k]; } return p[p.length - 1]; }

  let pulses = [], spawnAt = 0;
  const NEXT = { 0: [0], 1: [1], 2: [2], 3: [3, 5], 4: [4], 5: [6], 6: [] }; // edges to fire when a pulse ARRIVES at node i (node 3 branches; 5 -> feedback)
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function draw(now, dt) {
    const col = accent();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // traces
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    paths.forEach((p) => { ctx.strokeStyle = col; ctx.globalAlpha = 0.28; ctx.lineWidth = 2; ctx.beginPath(); p.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.fillStyle = col; [p[0], p[p.length - 1]].forEach((q) => { ctx.beginPath(); ctx.arc(q[0], q[1], 3, 0, 7); ctx.fill(); }); });
    ctx.globalAlpha = 1;
    // pulses
    if (!reduced) {
      if (now > spawnAt) { pulses.push({ e: 0, t: 0 }); spawnAt = now + 4.2; }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pu = pulses[i], p = paths[pu.e]; pu.t += dt * 260 / Math.max(60, p.len);
        if (pu.t >= 1) { const to = EDGES[pu.e][1]; nodes[to].flash = 1; pulses.splice(i, 1); (NEXT[to] || []).forEach((e) => pulses.push({ e, t: 0 })); continue; }
        for (let k = 0; k < 7; k++) { const q = at(p, Math.max(0, pu.t - k * 0.012)); ctx.globalAlpha = (1 - k / 7) * 0.9; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], 4.2 - k * 0.45, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    }
    // nodes
    nodes.forEach((n, i) => {
      n.flash = Math.max(0, n.flash - dt * 1.6); if (reduced) n.flash = 0.35;
      const x = n.x - nw / 2, y = n.y - nh / 2;
      ctx.fillStyle = '#050505'; rr(x, y, nw, nh, 10); ctx.fill();
      ctx.strokeStyle = col; ctx.globalAlpha = 0.45 + 0.55 * n.flash; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      if (n.flash > 0.02) { ctx.fillStyle = col; ctx.globalAlpha = n.flash * 0.18; rr(x, y, nw, nh, 10); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ECE8E1'; ctx.font = '800 ' + (mobile ? 11 : 13) + 'px "Oxanium", system-ui, sans-serif'; ctx.fillText(NODES[i][0], n.x, n.y - 6);
      ctx.fillStyle = '#85837E'; ctx.font = '700 ' + (mobile ? 8 : 9.5) + 'px "JetBrains Mono", ui-monospace, monospace'; ctx.fillText(NODES[i][1], n.x, n.y + 10);
    });
  }

  let raf = 0, last = 0, visible = false;
  function loop(ms) { const now = ms / 1000, dt = Math.min(0.05, now - last || 0.016); last = now; draw(now, dt); raf = visible ? requestAnimationFrame(loop) : 0; }
  layout(); draw(0, 0.016);
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible && !raf && !reduced) { last = performance.now() / 1000; raf = requestAnimationFrame(loop); } }, { threshold: 0.1 }).observe(cv);
  let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layout(); draw(last, 0.016); }, 120); });
})();
