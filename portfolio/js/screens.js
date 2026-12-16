/* ============================================================
   LIVE SCREEN ART — each featured game gets an animated preview
   drawn on a 512x288 canvas that feeds a Three.js CanvasTexture.
   Pure canvas 2D, no assets needed. draw(ctx, t) where t = seconds.
   ============================================================ */
(function () {
  'use strict';
  const VL = (window.VL = window.VL || {});
  const W = 512, H = 288;
  const GOLD = '#3DBE8B';
  const TAU = Math.PI * 2;
  const ease = (t) => t * t * (3 - 2 * t);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const rr = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const hexRGB = (h) => { const n = parseInt(h.replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const rgba = (h, a) => { const c = hexRGB(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  const shade = (h, f) => { const c = hexRGB(h), t = f < 0 ? 0 : 255, k = Math.abs(f); return 'rgb(' + c.map((v) => Math.round(v + (t - v) * k)).join(',') + ')'; }; // f<0 darker, f>0 lighter
  const MONO = '700 13px ui-monospace, Menlo, Consolas, monospace';

  function frame(ctx, game, t) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, shade(game.color, -0.78));
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function hud(ctx, game, right) {
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, 30);
    ctx.fillStyle = GOLD; ctx.font = MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('● ' + game.title.toUpperCase(), 14, 16);
    ctx.fillStyle = '#A9A69F'; ctx.textAlign = 'right';
    ctx.fillText(right || 'LIVE', W - 14, 16);
  }

  /* ---------- shared 2048 engine (used by the screen AND the playable demo) ---------- */
  class Game2048 {
    constructor() { this.reset(); }
    reset() { this.g = new Array(16).fill(0); this.score = 0; this.over = false; this.fresh = -1; this.add(); this.add(); }
    add() {
      const e = []; this.g.forEach((v, i) => { if (!v) e.push(i); });
      if (!e.length) return;
      const i = e[Math.floor(Math.random() * e.length)];
      this.g[i] = Math.random() < 0.9 ? 2 : 4; this.fresh = i;
    }
    lines(dir) { // 0 left, 1 up, 2 right, 3 down — each line listed in slide direction
      const out = [];
      for (let k = 0; k < 4; k++) {
        const l = [];
        for (let j = 0; j < 4; j++) {
          l.push(dir === 0 ? k * 4 + j : dir === 2 ? k * 4 + 3 - j : dir === 1 ? j * 4 + k : (3 - j) * 4 + k);
        }
        out.push(l);
      }
      return out;
    }
    move(dir) {
      if (this.over) return false;
      let moved = false;
      for (const line of this.lines(dir)) {
        const vals = line.map((i) => this.g[i]).filter(Boolean);
        const merged = [];
        for (let i = 0; i < vals.length; i++) {
          if (vals[i] === vals[i + 1]) { merged.push(vals[i] * 2); this.score += vals[i] * 2; i++; }
          else merged.push(vals[i]);
        }
        while (merged.length < 4) merged.push(0);
        line.forEach((idx, j) => { if (this.g[idx] !== merged[j]) moved = true; this.g[idx] = merged[j]; });
      }
      if (moved) { this.add(); if (!this.canMove()) this.over = true; }
      return moved;
    }
    canMove() {
      if (this.g.includes(0)) return true;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const v = this.g[r * 4 + c];
        if (c < 3 && v === this.g[r * 4 + c + 1]) return true;
        if (r < 3 && v === this.g[(r + 1) * 4 + c]) return true;
      }
      return false;
    }
  }
  VL.Game2048 = Game2048;
  const TILE_COL = { 2: '#EEE4DA', 4: '#EDE0C8', 8: '#F2B179', 16: '#F59563', 32: '#F67C5F', 64: '#F65E3B', 128: '#EDCF72', 256: '#EDCC61', 512: '#EDC850', 1024: '#EDC53F', 2048: '#3DBE8B' };
  VL.TILE_COL = TILE_COL;

  /* ---------- per-game drawers ---------- */
  const drawers = {};

  // 1. Tower of Hanoi — solves itself (4 discs, 15 moves)
  const hanoiMoves = [];
  (function solve(n, a, b, c) { if (!n) return; solve(n - 1, a, c, b); hanoiMoves.push([a, c]); solve(n - 1, b, a, c); })(4, 0, 1, 2);
  drawers['tower-of-hanoi'] = (ctx, t, game) => {
    frame(ctx, game, t); hud(ctx, game, 'MOVES');
    const DUR = 0.62, total = hanoiMoves.length * DUR, tt = t % (total + 1.6);
    const idx = Math.min(hanoiMoves.length, Math.floor(tt / DUR)), frac = ease(clamp01((tt - idx * DUR) / DUR));
    const pegs = [[4, 3, 2, 1], [], []];
    for (let i = 0; i < idx; i++) { const [a, c] = hanoiMoves[i]; pegs[c].push(pegs[a].pop()); }
    const baseY = 252, px = [110, 256, 402];
    ctx.fillStyle = '#1c1c1b'; rr(ctx, 40, baseY, 432, 10, 4); ctx.fill();
    px.forEach((x) => { ctx.fillStyle = '#2b3442'; rr(ctx, x - 4, 92, 8, baseY - 92, 3); ctx.fill(); });
    const dw = (d) => 30 + d * 20, dh = 22;
    let moving = null;
    if (idx < hanoiMoves.length) { const [a, c] = hanoiMoves[idx]; moving = { d: pegs[a].pop(), a, c }; }
    pegs.forEach((p, pi) => p.forEach((d, level) => {
      ctx.fillStyle = shade(game.color, -0.3 + d * 0.1);
      rr(ctx, px[pi] - dw(d) / 2, baseY - (level + 1) * dh, dw(d), dh - 3, 6); ctx.fill();
    }));
    if (moving) {
      const x = px[moving.a] + (px[moving.c] - px[moving.a]) * frac;
      const lift = Math.sin(frac * Math.PI);
      const y0 = baseY - (pegs[moving.a].length + 1) * dh, y1 = baseY - (pegs[moving.c].length + 1) * dh;
      const y = (y0 + (y1 - y0) * frac) - lift * 40 - 0;
      ctx.fillStyle = GOLD; rr(ctx, x - dw(moving.d) / 2, y, dw(moving.d), dh - 3, 6); ctx.fill();
    }
    ctx.fillStyle = '#ECE8E1'; ctx.font = '700 20px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'right';
    ctx.fillText(String(Math.min(idx, 15)).padStart(2, '0') + ' / 15', W - 16, 54);
  };

  // 2. Hardword — wordle-style rows flipping
  const HW = ['CRANE', 'PIXEL', 'BLIND', 'BUILD'], HW_ANS = 'BUILD';
  const hwScore = (g) => { const res = Array(5).fill('x'), pool = HW_ANS.split(''); for (let i = 0; i < 5; i++) if (g[i] === HW_ANS[i]) { res[i] = 'g'; pool[i] = null; } for (let i = 0; i < 5; i++) if (res[i] === 'x') { const k = pool.indexOf(g[i]); if (k > -1) { res[i] = 'y'; pool[k] = null; } } return res; };
  drawers['hardword'] = (ctx, t, game) => {
    frame(ctx, game, t); hud(ctx, game, 'ROW ' + Math.min(4, Math.floor((t % 9) / 1.6) + 1) + ' / 6');
    const tt = t % 9, cell = 38, gap = 6, x0 = (W - (cell * 5 + gap * 4)) / 2, y0 = 44;
    const COL = { g: '#3E8E5A', y: '#C79A2E', x: '#2A323E' };
    for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) {
      const x = x0 + c * (cell + gap), y = y0 + r * (cell + gap - 1);
      let flip = 0, letter = '', col = null;
      if (r < HW.length) {
        const start = r * 1.6 + c * 0.12;
        flip = clamp01((tt - start) / 0.35);
        if (tt > start - 0.25) letter = HW[r][c];
        if (flip > 0.5) col = COL[hwScore(HW[r])[c]];
      }
      const sy = Math.abs(Math.cos(flip * Math.PI));
      ctx.save(); ctx.translate(x + cell / 2, y + cell / 2); ctx.scale(1, flip > 0 && flip < 1 ? Math.max(0.05, sy) : 1);
      ctx.fillStyle = col || 'rgba(255,255,255,.05)'; rr(ctx, -cell / 2, -cell / 2, cell, cell, 5); ctx.fill();
      if (!col) { ctx.strokeStyle = letter ? '#566275' : '#222a35'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.fillStyle = '#ECE8E1'; ctx.font = '800 22px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(letter, 0, 1); ctx.restore();
    }
  };

  // 3. One Light Day — a day passes
  drawers['onelightday'] = (ctx, t, game) => {
    const p = (t % 10) / 10, day = Math.sin(p * Math.PI);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    const m = (a, b) => Math.round(a + (b - a) * day);
    sky.addColorStop(0, `rgb(${m(10, 38)},${m(12, 70)},${m(30, 120)})`);
    sky.addColorStop(1, `rgb(${m(30, 232)},${m(24, 150)},${m(40, 70)})`);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (day < 0.5) { ctx.fillStyle = `rgba(255,255,255,${(0.5 - day) * 1.6})`; for (let i = 0; i < 28; i++) ctx.fillRect((i * 97) % W, (i * 53) % 150, 2, 2); }
    const sx = 40 + p * (W - 80), sy = 210 - Math.sin(p * Math.PI) * 150;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
    glow.addColorStop(0, 'rgba(255,220,130,.85)'); glow.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FFD98A'; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0a0d12'; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, 236 - Math.abs(Math.sin(x * 0.021)) * 26 - Math.sin(x * 0.05) * 8);
    ctx.lineTo(W, H); ctx.fill();
    hud(ctx, game, String(Math.floor(5 + p * 15)).padStart(2, '0') + ':00');
  };

  // 4. Draw a Circle — hand-drawn loop + live score
  drawers['draw-a-circle'] = (ctx, t, game) => {
    frame(ctx, game, t); hud(ctx, game, 'SCORE');
    const cx = 256, cy = 160, R = 82, tt = t % 5, p = clamp01(tt / 2.6);
    ctx.setLineDash([5, 7]); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
    const n = Math.floor(p * 120);
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / 120) * TAU * 1.0, wob = 1 + Math.sin(a * 3 + 1) * 0.028 + Math.sin(a * 5) * 0.012;
      const x = cx + Math.cos(a) * R * wob, y = cy + Math.sin(a) * R * wob;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    const score = p >= 1 ? 96.8 : 0;
    ctx.fillStyle = p >= 1 ? '#ECE8E1' : '#566275'; ctx.font = '800 38px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p >= 1 ? (score * ease(clamp01((tt - 2.6) / 0.5))).toFixed(1) + '%' : '—', cx, cy + 4);
  };

  // 5. 2048 — plays itself with the real engine
  let g2048 = null, g2048T = 0;
  drawers['2048'] = (ctx, t, game) => {
    if (!g2048) g2048 = new Game2048();
    if (t - g2048T > 0.5) {
      g2048T = t;
      if (g2048.over) g2048.reset();
      else { const order = [0, 3, 2, 1].sort(() => Math.random() - 0.35); let ok = false; for (const d of order) if (g2048.move(d)) { ok = true; break; } if (!ok) g2048.over = true; }
    }
    frame(ctx, game, t); hud(ctx, game, 'SCORE ' + g2048.score);
    const cell = 52, gap = 7, x0 = (W - (cell * 4 + gap * 3)) / 2, y0 = 42;
    ctx.fillStyle = 'rgba(255,255,255,.05)'; rr(ctx, x0 - 8, y0 - 8, cell * 4 + gap * 3 + 16, cell * 4 + gap * 3 + 16, 10); ctx.fill();
    for (let i = 0; i < 16; i++) {
      const x = x0 + (i % 4) * (cell + gap), y = y0 + Math.floor(i / 4) * (cell + gap), v = g2048.g[i];
      const pop = i === g2048.fresh ? 0.78 + 0.22 * ease(clamp01((t - g2048T) / 0.2)) : 1;
      ctx.save(); ctx.translate(x + cell / 2, y + cell / 2); ctx.scale(pop, pop);
      ctx.fillStyle = v ? (TILE_COL[v] || GOLD) : 'rgba(255,255,255,.06)'; rr(ctx, -cell / 2, -cell / 2, cell, cell, 7); ctx.fill();
      if (v) { ctx.fillStyle = v <= 4 ? '#6b5f4f' : '#fff'; ctx.font = `800 ${v > 999 ? 17 : v > 99 ? 20 : 24}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v, 0, 1); }
      ctx.restore();
    }
  };

  // 6. Bug Smash — bugs crawl, a hammer smashes them
  const bugs = Array.from({ length: 7 }, (_, i) => ({ x: 60 + i * 60, y: 70 + ((i * 47) % 170), a: i * 1.3, s: 22 + (i % 3) * 8, dead: 0 }));
  let bugScore = 0, bugNext = 0, bugLast = 0;
  drawers['bugsmash'] = (ctx, t, game) => {
    const dt = Math.min(0.05, Math.max(0, t - bugLast)); bugLast = t;
    frame(ctx, game, t); hud(ctx, game, 'SMASHED ' + bugScore);
    if (t > bugNext) { bugNext = t + 0.9; const alive = bugs.filter((b) => !b.dead); if (alive.length) { const b = alive[Math.floor(Math.random() * alive.length)]; b.dead = 1; bugScore++; b.hx = b.x; b.hy = b.y; b.ht = t; } }
    bugs.forEach((b) => {
      if (b.dead) { b.dead += dt; if (b.dead > 2.2) { b.dead = 0; b.x = 40 + Math.random() * 430; b.y = 60 + Math.random() * 190; } }
      else { b.a += (Math.random() - 0.5) * 0.4; b.x += Math.cos(b.a) * b.s * dt; b.y += Math.sin(b.a) * b.s * dt; if (b.x < 30 || b.x > W - 30) b.a = Math.PI - b.a; if (b.y < 50 || b.y > H - 24) b.a = -b.a; b.x = Math.max(24, Math.min(W - 24, b.x)); b.y = Math.max(46, Math.min(H - 20, b.y)); }
      ctx.save(); ctx.translate(b.x, b.y);
      if (b.dead) { ctx.fillStyle = `rgba(120,220,90,${Math.max(0, 0.7 - b.dead * 0.3)})`; ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(14, -6, 5, 0, TAU); ctx.arc(-12, 8, 4, 0, TAU); ctx.fill(); }
      else {
        ctx.rotate(b.a + Math.PI / 2); ctx.strokeStyle = '#8fbf5a'; ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) { const wv = Math.sin(t * 14 + i) * 3; ctx.beginPath(); ctx.moveTo(-6, i * 5); ctx.lineTo(-14, i * 5 + wv); ctx.moveTo(6, i * 5); ctx.lineTo(14, i * 5 - wv); ctx.stroke(); }
        ctx.fillStyle = '#6fae3d'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 11, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#23330f'; ctx.beginPath(); ctx.arc(0, -11, 4, 0, TAU); ctx.fill();
      }
      ctx.restore();
    });
    const last = bugs.find((b) => b.dead && b.dead < 0.25);
    if (last) { const k = last.dead / 0.25; ctx.save(); ctx.translate(last.hx, last.hy - 40 * (1 - k)); ctx.rotate(-0.6 + k * 0.9); ctx.fillStyle = '#8b5a2b'; ctx.fillRect(-4, -34, 8, 40); ctx.fillStyle = '#A9A69F'; rr(ctx, -16, -48, 32, 18, 4); ctx.fill(); ctx.restore(); }
  };

  // 7. Spend Bill Gates' Money — balance ticks down as things get bought
  const ITEMS = [['Big Mac', 2.5, '🍔'], ['Sneakers', 150, '👟'], ['Tesla', 60000, '🚗'], ['Island', 18e6, '🏝️'], ['Jet', 75e6, '✈️'], ['Stadium', 1.1e9, '🏟️']];
  drawers['spend-bill-gates-money'] = (ctx, t, game) => {
    frame(ctx, game, t); hud(ctx, game, 'BALANCE');
    const cycle = t % 12, step = Math.floor(cycle / 2), f = (cycle % 2) / 2;
    let bal = 118e9; for (let i = 0; i < step; i++) bal -= ITEMS[i][1] * (i < 2 ? 40 : 1);
    ctx.fillStyle = '#ECE8E1'; ctx.font = '800 34px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$' + Math.round(bal).toLocaleString('en-US'), 256, 68);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(ctx, 56, 94, 400, 8, 4); ctx.fill();
    ctx.fillStyle = GOLD; rr(ctx, 56, 94, 400 * (bal / 118e9), 8, 4); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const x = 28 + (i % 3) * 154, y = 126 + Math.floor(i / 3) * 78, bought = i < step || (i === step && f > 0.2);
      ctx.fillStyle = bought ? 'rgba(61,190,139,.16)' : 'rgba(255,255,255,.04)'; rr(ctx, x, y, 144, 66, 10); ctx.fill();
      ctx.strokeStyle = bought ? GOLD : '#2b3442'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '24px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(ITEMS[i][2], x + 12, y + 33);
      ctx.fillStyle = '#ECE8E1'; ctx.font = '700 13px system-ui, sans-serif'; ctx.fillText(ITEMS[i][0], x + 48, y + 26);
      ctx.fillStyle = '#85837E'; ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace'; ctx.fillText(bought ? 'BOUGHT' : '$' + (ITEMS[i][1] >= 1e9 ? (ITEMS[i][1] / 1e9) + 'B' : ITEMS[i][1] >= 1e6 ? (ITEMS[i][1] / 1e6) + 'M' : ITEMS[i][1].toLocaleString('en-US')), x + 48, y + 46);
    }
  };

  // 8. Flash Memory — pads flash a sequence
  const SEQ = [4, 0, 8, 2, 6, 3];
  drawers['flash-memory'] = (ctx, t, game) => {
    frame(ctx, game, t);
    const tt = t % 10, lvl = Math.min(SEQ.length, Math.max(1, Math.floor(tt / 1.5) + 1)), beat = (tt % 1.5) / 1.5;
    hud(ctx, game, 'LEVEL ' + lvl);
    const cell = 56, gap = 10, x0 = (W - (cell * 3 + gap * 2)) / 2, y0 = 54;
    const lit = beat < 0.5 ? SEQ[lvl - 1] : -1;
    for (let i = 0; i < 9; i++) {
      const x = x0 + (i % 3) * (cell + gap), y = y0 + Math.floor(i / 3) * (cell + gap), on = i === lit;
      ctx.fillStyle = on ? game.color : 'rgba(255,255,255,.07)'; rr(ctx, x, y, cell, cell, 12); ctx.fill();
      if (on) { ctx.shadowColor = game.color; ctx.shadowBlur = 22; ctx.fill(); ctx.shadowBlur = 0; }
    }
  };


  /* =====================================================================
     THE FEATURED TEN (from homeOrder) — one animated preview per slug
     ===================================================================== */
  const txt = (ctx, s, x, y, font, col, al) => { ctx.font = font; ctx.fillStyle = col; ctx.textAlign = al || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); };
  const SANS = 'system-ui, "Segoe UI", sans-serif';

  // Space Expo — a tiny solar system, a ship cruising between planets
  drawers['space-expo'] = (ctx, t, game) => {
    frame(ctx, game, t);
    for (let i = 0; i < 70; i++) { const x = ((i * 83 - t * (6 + (i % 4) * 5)) % W + W) % W, y = 34 + (i * 47) % (H - 40); ctx.fillStyle = 'rgba(236,232,225,' + (0.25 + (i % 3) * 0.2) + ')'; ctx.fillRect(x, y, 1 + (i % 3 === 0), 1 + (i % 3 === 0)); }
    const cx = 150, cy = 165;
    const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46); sg.addColorStop(0, '#E6DCC0'); sg.addColorStop(0.35, rgba('#F0A04B', 0.6)); sg.addColorStop(1, 'rgba(196,183,142,0)');
    ctx.fillStyle = sg; ctx.fillRect(cx - 50, cy - 50, 100, 100);
    const P = [[70, 24, 5, shade(game.color, -0.35), 0.9], [118, 40, 8, shade(game.color, -0.1), 0.55], [175, 56, 6, '#F2765A', 0.38], [240, 70, 10, shade(game.color, -0.45), 0.24], [305, 80, 7, shade(game.color, 0.2), 0.16]];
    P.forEach(([rx, ry, r, c, sp], i) => {
      ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      const a = t * sp + i * 1.7, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      if (i === 3) { ctx.strokeStyle = 'rgba(236,232,225,.5)'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.7, r * 0.5, -0.4, 0, TAU); ctx.stroke(); }
    });
    const a = t * 0.5 + 2, sx = cx + Math.cos(a) * 205 * 0.9, sy = cy + Math.sin(a) * 90;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a + Math.PI / 2 + 0.2); ctx.fillStyle = '#ECE8E1'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.restore();
    const bd = Math.floor(t / 2) % 8;
    txt(ctx, 'DISCOVERY BADGES', 440, 112, '700 11px ui-monospace, Menlo, monospace', '#85837E', 'center');
    for (let i = 0; i < 8; i++) { const x = 392 + (i % 4) * 32, y = 140 + Math.floor(i / 4) * 32; ctx.fillStyle = i <= bd ? game.color : 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.fill(); }
    hud(ctx, game, 'BADGES ' + (bd + 1) + ' / 8');
  };

  // Hunch — five rounds of gut feeling
  drawers['hunch'] = (ctx, t, game) => {
    frame(ctx, game, t);
    const round = Math.floor(t / 2.2) % 5, k = (t % 2.2) / 2.2, pick = round % 2;
    txt(ctx, 'ROUND ' + (round + 1) + ' OF 5', W / 2, 58, '700 12px ui-monospace, Menlo, monospace', '#85837E', 'center');
    txt(ctx, 'Which feels right?', W / 2, 86, '800 24px ' + SANS, '#ECE8E1', 'center');
    [0, 1].forEach((i) => {
      const x = 76 + i * 190, y = 112, hot = i === pick && k > 0.45, lift = hot ? -6 * ease(clamp01((k - 0.45) * 4)) : 0;
      ctx.save(); ctx.translate(0, lift);
      ctx.fillStyle = hot ? rgba(game.color, 0.9) : 'rgba(255,255,255,.07)'; rr(ctx, x, y, 170, 110, 14); ctx.fill();
      ctx.strokeStyle = hot ? game.color : 'rgba(255,255,255,.18)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = hot ? '#14130e' : 'rgba(236,232,225,.55)';
      const cxm = x + 85, cym = y + 55;
      if (i === 0) { ctx.beginPath(); ctx.arc(cxm, cym, 26, 0, TAU); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(cxm, cym - 28); ctx.lineTo(cxm + 28, cym + 22); ctx.lineTo(cxm - 28, cym + 22); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    });
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i < round || (i === round && k > 0.8) ? game.color : 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(W / 2 - 48 + i * 24, 250, 5, 0, TAU); ctx.fill(); }
    hud(ctx, game, 'TRUST YOUR GUT');
  };

  // What Beats What? — a chalkboard chain
  const WB = ['ROCK', 'PAPER', 'SCISSORS', 'FIRE', 'WATER', 'SPONGE', 'ROBOT', 'MAGNET'];
  drawers['what-beats'] = (ctx, t, game) => {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0e1511'); g.addColorStop(1, '#000'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(236,232,225,.07)'; ctx.lineWidth = 1; for (let y = 50; y < H; y += 38) { ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(W - 14, y); ctx.stroke(); }
    const step = Math.floor(t / 1.2), k = ease(clamp01((t % 1.2) / 0.5));
    for (let r = 0; r < 4; r++) {
      const idx = step - 3 + r; if (idx < 0) continue;
      const y = 62 + r * 54 - (r === 3 ? 0 : 0), a = r === 3 ? k : 1, word = WB[idx % WB.length];
      ctx.globalAlpha = a * (0.4 + r * 0.2);
      ctx.strokeStyle = r === 3 ? game.color : 'rgba(236,232,225,.5)'; ctx.lineWidth = 2; rr(ctx, 120, y - 18, 190, 38, 10); ctx.stroke();
      txt(ctx, word, 215, y + 1, '700 20px ui-monospace, Menlo, monospace', r === 3 ? game.color : '#ECE8E1', 'center');
      if (r > 0) txt(ctx, 'beats  ↑', 340, y + 1, '700 13px ui-monospace, Menlo, monospace', '#85837E', 'left');
      ctx.globalAlpha = 1;
    }
    txt(ctx, 'CHAIN  ' + String(step + 1).padStart(2, '0'), 24, 60, '700 12px ui-monospace, Menlo, monospace', '#85837E', 'left');
    hud(ctx, game, 'CLASSROOM');
  };

  // Trust Issues — 8-bit trap platformer: spikes pop up, floor gives way
  drawers['trust-issues'] = (ctx, t, game) => {
    ctx.fillStyle = '#0a0605'; ctx.fillRect(0, 0, W, H);
    const gy = 206, px = ((t * 70) % (W + 60)) - 30, TS = 32;
    for (let x = 0; x < W; x += TS) {
      const fake = x === 224 && px > 190, drop = fake ? Math.min(60, (px - 190) * 3) : 0;
      ctx.fillStyle = '#4a2a1f'; ctx.fillRect(x, gy + drop, TS - 1, 80);
      ctx.fillStyle = game.color; ctx.fillRect(x, gy + drop, TS - 1, 5);
    }
    // popping spikes
    [[130, 0], [352, 1]].forEach(([sx, n]) => { const up = clamp01(1 - Math.abs(px - sx) / 46); ctx.fillStyle = '#ECE8E1'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx + i * 11, gy); ctx.lineTo(sx + i * 11 + 5.5, gy - 20 * up); ctx.lineTo(sx + i * 11 + 11, gy); ctx.fill(); } });
    const jump = Math.max(0, Math.sin(((px - 90) / 90) * Math.PI)) * 38 * (px > 90 && px < 180 ? 1 : 0) + Math.max(0, Math.sin(((px - 312) / 90) * Math.PI)) * 38 * (px > 312 && px < 402 ? 1 : 0);
    const py = gy - 24 - jump; ctx.fillStyle = '#ECE8E1'; ctx.fillRect(px - 10, py, 20, 24); ctx.fillStyle = '#0a0605'; ctx.fillRect(px + 2, py + 6, 4, 4);
    if (Math.sin(t * 3) > 0) txt(ctx, 'TRUST NO ONE', W / 2, 78, '700 22px "Pixelify Sans", ui-monospace, monospace', game.color, 'center');
    hud(ctx, game, 'DEATHS ' + String(Math.floor(t / 4) % 99).padStart(2, '0'));
  };

  // Vision — human vs animal: a draggable split through the same scene
  function visionScene(ctx, pal, t) {
    const sky = ctx.createLinearGradient(0, 30, 0, 170); sky.addColorStop(0, pal.sky0); sky.addColorStop(1, pal.sky1); ctx.fillStyle = sky; ctx.fillRect(0, 30, W, 150);
    ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(390, 92, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.hill0; ctx.beginPath(); ctx.moveTo(0, 190); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, 150 + Math.sin(x * 0.012) * 18); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = pal.hill1; ctx.beginPath(); ctx.moveTo(0, 230); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, 196 + Math.sin(x * 0.02 + 2) * 12); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    for (let i = 0; i < 9; i++) { const x = 40 + i * 52, y = 232 + (i % 3) * 9; ctx.strokeStyle = pal.stem; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = i % 2 ? pal.f1 : pal.f0; ctx.beginPath(); ctx.arc(x, y - 2, 6, 0, TAU); ctx.fill(); }
  }
  const VIS_H = { sky0: '#2c3b4a', sky1: '#4F9DF0', sun: '#E6DCC0', hill0: '#4b6552', hill1: '#2f4636', stem: '#3d5a45', f0: '#EA5F82', f1: '#F2765A' };
  const VIS_A = { sky0: '#2b2f33', sky1: '#8d8f86', sun: '#d9d4b8', hill0: '#6b6a55', hill1: '#47463a', stem: '#575643', f0: '#9a9a8c', f1: '#bcb48a' };
  drawers['vision'] = (ctx, t, game) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const sx = W / 2 + Math.sin(t * 0.8) * 170;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, sx, H); ctx.clip(); visionScene(ctx, VIS_H, t); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(sx, 0, W - sx, H); ctx.clip(); visionScene(ctx, VIS_A, t); ctx.restore();
    ctx.fillStyle = '#ECE8E1'; ctx.fillRect(sx - 1, 30, 2, H - 30); ctx.beginPath(); ctx.arc(sx, 160, 13, 0, TAU); ctx.fill();
    txt(ctx, '◂ ▸', sx, 160, '700 11px ' + SANS, '#000', 'center');
    txt(ctx, 'HUMAN', 14, 48, '700 11px ui-monospace, Menlo, monospace', '#ECE8E1', 'left'); txt(ctx, 'DOG', W - 14, 48, '700 11px ui-monospace, Menlo, monospace', '#ECE8E1', 'right');
    hud(ctx, game, 'SPECTRUM SIM');
  };

  // Dimensions — an n-cube rotating up through 1D → 4D
  drawers['dimensions'] = (ctx, t, game) => {
    frame(ctx, game, t);
    const n = Math.floor(t / 2.6) % 5, k = (t % 2.6) / 2.6, sc = 0.55 + 0.45 * ease(clamp01(k * 3));
    const V = []; for (let i = 0; i < (1 << n); i++) { const v = []; for (let b = 0; b < 4; b++) v.push(b < n ? ((i >> b) & 1 ? 1 : -1) : 0); V.push(v); }
    const rot = (v, a, b, ang) => { const c = Math.cos(ang), s2 = Math.sin(ang), x = v[a], y = v[b]; v[a] = x * c - y * s2; v[b] = x * s2 + y * c; };
    const P = V.map((v0) => { const v = v0.slice(); rot(v, 0, 2, t * 0.7); rot(v, 1, 2, t * 0.5); if (n > 3) rot(v, 0, 3, t * 0.6); const w = 2.6 / (2.6 - v[3] * 0.7), f = 62 * sc * w; return [W / 2 + (v[0]) * f * (1 + v[2] * 0.12), 168 + (v[1]) * f * (1 + v[2] * 0.12)]; });
    ctx.strokeStyle = game.color; ctx.lineWidth = 2; ctx.shadowColor = game.color; ctx.shadowBlur = 8;
    for (let i = 0; i < V.length; i++) for (let b = 0; b < n; b++) { const j = i ^ (1 << b); if (j > i) { ctx.beginPath(); ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); ctx.stroke(); } }
    ctx.shadowBlur = 0; ctx.fillStyle = '#ECE8E1'; P.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, TAU); ctx.fill(); });
    txt(ctx, n + 'D', 28, 60, '800 36px "Oxanium", ' + SANS, '#ECE8E1', 'left');
    txt(ctx, ['A POINT', 'A LINE', 'A PLANE', 'A SPACE', 'A TESSERACT'][n], 28, 92, '700 12px ui-monospace, Menlo, monospace', '#85837E', 'left');
    hud(ctx, game, 'SCROLL · 0D → 11D');
  };

  // Balance — river stones stacking, then a slow sway
  drawers['balance'] = (ctx, t, game) => {
    ctx.fillStyle = '#080807'; ctx.fillRect(0, 0, W, H);
    const wg = ctx.createLinearGradient(0, 220, 0, H); wg.addColorStop(0, '#15140f'); wg.addColorStop(1, '#050504'); ctx.fillStyle = wg; ctx.fillRect(0, 226, W, H);
    const tt = t % 9, stones = [[92, 30, '#5f5a50'], [70, 26, '#7a7467'], [50, 22, '#968f80'], [32, 18, '#b3ab97']];
    let y = 226; const sway = Math.sin(t * 1.3) * 0.02 * clamp01((tt - 4.4) / 1);
    ctx.save(); ctx.translate(W / 2, 226); ctx.rotate(sway); ctx.translate(-W / 2, -226);
    stones.forEach(([w, h, c], i) => {
      const t0 = 0.4 + i * 1.0, k = clamp01((tt - t0) / 0.7), drop = (1 - ease(k)) * -120, a = tt > 8.2 ? clamp01(1 - (tt - 8.2) / 0.7) : 1;
      y -= h * 0.9; ctx.globalAlpha = a * clamp01(k * 3);
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(W / 2 + (i % 2 ? 4 : -4), y + drop, w, h, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.ellipse(W / 2 - w * 0.25 + (i % 2 ? 4 : -4), y + drop - h * 0.3, w * 0.5, h * 0.35, 0, 0, TAU); ctx.fill();
    });
    ctx.restore(); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(236,232,225,.1)'; for (let i = 0; i < 3; i++) { const r = ((t * 20 + i * 40) % 120); ctx.globalAlpha = 1 - r / 120; ctx.beginPath(); ctx.ellipse(W / 2, 244, r * 1.4, r * 0.18, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
    hud(ctx, game, 'STONES ' + Math.min(4, Math.floor(Math.max(0, tt - 0.4) / 1) + 1) + ' / 4');
  };

  // Memories — illustrated POV scenes fading through (auto-rickshaw, books, scissors)
  drawers['memories'] = (ctx, t, game) => {
    const scene = Math.floor(t / 3.2) % 3, k = (t % 3.2) / 3.2, fade = Math.min(1, k * 6, (1 - k) * 6);
    const sk = ctx.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, '#1a1210'); sk.addColorStop(1, '#4a3328'); ctx.fillStyle = sk; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.15 + 0.85 * fade;
    if (scene === 0) {
      ctx.fillStyle = '#1b1411'; ctx.fillRect(0, 218, W, 70);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 8; i++) ctx.fillRect(((i * 80 - t * 120) % W + W) % W, 250, 36, 4);
      const x = 200 + Math.sin(t * 2) * 6; ctx.fillStyle = game.color; rr(ctx, x, 150, 120, 56, 10); ctx.fill(); ctx.fillStyle = '#14100e'; ctx.fillRect(x + 12, 160, 40, 22);
      ctx.fillStyle = '#000'; [x + 26, x + 94].forEach((wx) => { ctx.beginPath(); ctx.arc(wx, 210, 13, 0, TAU); ctx.fill(); });
      txt(ctx, 'THE RIDE HOME', W / 2, 90, '700 18px ' + SANS, '#ECE8E1', 'center');
    } else if (scene === 1) {
      [shade(game.color, -0.5), shade(game.color, -0.25), game.color, shade(game.color, 0.3)].forEach((c, i) => { ctx.fillStyle = c; rr(ctx, 170 + (i % 2) * 8, 210 - i * 28, 170, 24, 4); ctx.fill(); });
      txt(ctx, 'NEW SCHOOL YEAR SMELL', W / 2, 90, '700 18px ' + SANS, '#ECE8E1', 'center');
    } else {
      const a = Math.abs(Math.sin(t * 3)) * 0.5; ctx.strokeStyle = '#ECE8E1'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.moveTo(W / 2, 190); ctx.lineTo(W / 2 + d * Math.sin(0.15 + a) * 110, 190 - Math.cos(0.15 + a) * 110); ctx.stroke(); });
      ctx.strokeStyle = game.color; [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(W / 2 + d * 24, 214, 13, 0, TAU); ctx.stroke(); });
      txt(ctx, 'A HAIRCUT AT THE LOCAL SALON', W / 2, 90, '700 18px ' + SANS, '#ECE8E1', 'center');
    }
    ctx.globalAlpha = 1; hud(ctx, game, 'AMBIENT · ' + (scene + 1) + ' / 3');
  };

  // Wordle — gentle muted grid, flips in rows
  function wordleDrawer(words, answer, label) {
    const score = (g) => { const res = Array(5).fill('x'), pool = answer.split(''); for (let i = 0; i < 5; i++) if (g[i] === answer[i]) { res[i] = 'g'; pool[i] = null; } for (let i = 0; i < 5; i++) if (res[i] === 'x') { const k = pool.indexOf(g[i]); if (k > -1) { res[i] = 'y'; pool[k] = null; } } return res; };
    return (ctx, t, game) => {
      frame(ctx, game, t); hud(ctx, game, label);
      const tt = t % 9, cell = 38, gap = 6, x0 = (W - (cell * 5 + gap * 4)) / 2, y0 = 44, COL = { g: '#3DBE8B', y: '#F0A04B', x: '#262626' };
      for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) {
        const x = x0 + c * (cell + gap), y = y0 + r * (cell + gap - 1);
        let flip = 0, letter = '', col = null;
        if (r < words.length) { const start = r * 1.8 + c * 0.12; flip = clamp01((tt - start) / 0.35); if (tt > start - 0.25) letter = words[r][c]; if (flip > 0.5) col = COL[score(words[r])[c]]; }
        const sy = Math.abs(Math.cos(flip * Math.PI));
        ctx.save(); ctx.translate(x + cell / 2, y + cell / 2); ctx.scale(1, flip > 0 && flip < 1 ? Math.max(0.05, sy) : 1);
        ctx.fillStyle = col || 'rgba(255,255,255,.05)'; rr(ctx, -cell / 2, -cell / 2, cell, cell, 5); ctx.fill();
        if (!col) { ctx.strokeStyle = letter ? '#555' : '#222'; ctx.lineWidth = 2; ctx.stroke(); }
        txt(ctx, letter, 0, 1, '800 22px ' + SANS, '#ECE8E1', 'center'); ctx.restore();
      }
    };
  }
  drawers['wordle'] = wordleDrawer(['CRANE', 'SPITE', 'PRIDE'], 'PRIDE', 'DAILY · INFINITE');

  // Your Life in Numbers — counters ticking over slow orbit rings
  drawers['your-life-in-numbers'] = (ctx, t, game) => {
    frame(ctx, game, t);
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1; [60, 100, 140].forEach((r, i) => { ctx.beginPath(); ctx.arc(W - 90, 160, r, 0, TAU); ctx.stroke(); ctx.fillStyle = [game.color, shade(game.color, -0.3), shade(game.color, 0.3)][i]; ctx.beginPath(); ctx.arc(W - 90 + Math.cos(t * (0.7 - i * 0.2) + i) * r, 160 + Math.sin(t * (0.7 - i * 0.2) + i) * r, 4, 0, TAU); ctx.fill(); });
    const rows = [['DAYS ALIVE', 9842 + t / 86400, 1], ['HEARTBEATS', 780114230 + t * 1.2, 0], ['BREATHS', 215903400 + t * 0.27, 0], ['ORBITS OF THE SUN', 27, 0]];
    rows.forEach(([lab, v, f], i) => {
      const y = 70 + i * 50;
      txt(ctx, lab, 30, y, '700 11px ui-monospace, Menlo, monospace', '#85837E', 'left');
      txt(ctx, Math.floor(v).toLocaleString('en-US'), 30, y + 22, '800 26px "Oxanium", ' + SANS, i === 0 ? game.color : '#ECE8E1', 'left');
    });
    hud(ctx, game, 'ENTER A BIRTHDAY');
  };

  /* Build a screen: returns { canvas, ctx, draw(t) } */
  VL.makeScreenArt = function (game) {
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    // CPU-backed context: canvas -> WebGL texture uploads are synchronous and tear-free on every GPU/driver
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const fn = drawers[game.slug] || ((c, t, g) => { frame(c, g, t); hud(c, g); });
    return { canvas, ctx, w: W, h: H, read() { return ctx.getImageData(0, 0, W, H).data; }, draw(t) { ctx.save(); try { fn(ctx, t, game); } catch (e) { /* never break the render loop */ } ctx.restore(); } };
  };
})();
