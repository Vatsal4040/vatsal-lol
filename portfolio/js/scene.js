/* ============================================================
   THREE.JS STAGE — PC + portal screen, hall, 10 live
   screens, dust, and the scroll -> camera rig.
   The camera pose is a function of scrollY (keyframes pinned to the
   real DOM section offsets), so it can never drift out of sync.
   ============================================================ */
(function () {
  'use strict';
  const VL = (window.VL = window.VL || {});
  const T = window.THREE;
  const { MathUtils } = T;
  const lerp = MathUtils.lerp;
  const smooth = (t) => t * t * (3 - 2 * t);
  const TH = VL.theme || {};
  const ACC = new T.Color(TH.accent || '#3DBE8B').getHex(), BG = 0x000000; // colour grade comes from the CSS tokens (see data.js)

  VL.createScene = function (canvas) {
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { return null; }
    if (!renderer.getContext()) return null;

    const coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.6 : 2));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = T.SRGBColorSpace;

    const scene = new T.Scene();
    scene.background = new T.Color(BG);
    scene.fog = new T.FogExp2(BG, 0.034);

    const camera = new T.PerspectiveCamera(48, 1, 0.1, 140);
    camera.position.set(-3.2, 0.5, 9.5);

    /* ---------- lights ---------- */
    scene.add(new T.AmbientLight(0xffffff, 0.55));
    const frontLight = new T.PointLight(ACC, 22, 30, 2); frontLight.position.set(0, 3.2, 5); scene.add(frontLight);
    const rim = new T.DirectionalLight(0x9CA5B4, 1.3); rim.position.set(-4, 6, 6); scene.add(rim);
    const doorLight = new T.PointLight(0xE6E2D6, 0, 36, 1.6); doorLight.position.set(0, 0.6, -2.2); scene.add(doorLight);
    const hallLight = new T.PointLight(ACC, 0, 40, 1.8); hallLight.position.set(0, 3, -14); scene.add(hallLight);

    /* ---------- helpers ---------- */
    function radialTex(stops) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      stops.forEach(([o, col]) => grd.addColorStop(o, col));
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
      return new T.CanvasTexture(c);
    }
    const tint = (hex, op) => new T.MeshBasicMaterial({ color: hex, transparent: op != null, opacity: op == null ? 1 : op });
    const dimMats = [], brightMats = [];   // re-coloured by setTheme(): dim = the 30% shade, bright = the 10% accent
    const dim = (hex) => { const m = tint(hex); dimMats.push(m); return m; };

    /* ---------- A. The PC: wall, monitor, desk — the screen becomes the portal ---------- */
    const portal = new T.Group(); scene.add(portal);
    const steel = new T.MeshStandardMaterial({ color: 0x252526, roughness: 0.5, metalness: 0.3 });
    const trimMat = new T.MeshStandardMaterial({ color: ACC, emissive: ACC, emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.9 });
    const SW = 5.2, SH = 2.9, MY = 0.7;   // screen width / height / centre height
    let accCss = TH.accent || '#3DBE8B';
    // 01 Portal is multicolour: five muted, dusty hues (emerald, azure, violet, rose, amber) — rich, never neon
    const HERO_PAL = ['#4FB28E', '#6A9FD0', '#9C8BD0', '#CC7F9C', '#D7A263'].map((h) => new T.Color(h));
    const palAt = (u, out) => { u = ((u % 1) + 1) % 1; const f = u * HERO_PAL.length, i = Math.floor(f); return (out || new T.Color()).copy(HERO_PAL[i % 5]).lerp(HERO_PAL[(i + 1) % 5], f - i); };
    const palHex = (u) => '#' + palAt(u).getHexString();
    const palRgba = (u, a) => { const c = palAt(u); return 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',' + a.toFixed(3) + ')'; };
    // gradient-coloured run of thin boxes (used for the monitor lip, desk edge, tower light, wall lines)
    function gradRun(n, w, h, d, at, along, uFrom, uTo, k) {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, u = uFrom + (uTo - uFrom) * t, sw = along === 'x' ? w / n : w, sh = along === 'y' ? h / n : h;
        const m = new T.Mesh(new T.BoxGeometry(sw, sh, d), new T.MeshBasicMaterial({ color: palAt(u).multiplyScalar(k) }));
        m.position.set(at[0] + (along === 'x' ? -w / 2 + w * t : 0), at[1] + (along === 'y' ? h / 2 - h * t : 0), at[2]); portal.add(m);
      }
    }
    // soft coloured wash on the wall and desk (replaces the single green front light for the hero)
    const heroLights = [[0x6A9FD0, -5.2, 1.6, 4.5, 16], [0xCC7F9C, 5.6, 1.0, 4.5, 16], [0xD7A263, 0.5, -0.9, 5.2, 9]].map(([c, x, y, z, i]) => { const l = new T.PointLight(c, i, 16, 2); l.position.set(x, y, z); scene.add(l); return { l, base: i }; });

    function rr(path, cx, cy, w, h, r) {   // rounded rectangle on a Shape / Path
      const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
      path.moveTo(x0 + r, y0); path.lineTo(x1 - r, y0); path.quadraticCurveTo(x1, y0, x1, y0 + r);
      path.lineTo(x1, y1 - r); path.quadraticCurveTo(x1, y1, x1 - r, y1); path.lineTo(x0 + r, y1);
      path.quadraticCurveTo(x0, y1, x0, y1 - r); path.lineTo(x0, y0 + r); path.quadraticCurveTo(x0, y0, x0 + r, y0);
    }

    // back wall with a monitor-shaped opening (this opening is what the camera flies through)
    const slabShape = new T.Shape();
    slabShape.moveTo(-9, -3.2); slabShape.lineTo(9, -3.2); slabShape.lineTo(9, 6); slabShape.lineTo(-9, 6); slabShape.closePath();
    const hole = new T.Path(); rr(hole, 0, MY, SW, SH, 0.1); slabShape.holes.push(hole);
    const slab = new T.Mesh(new T.ExtrudeGeometry(slabShape, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 12 }), steel);
    slab.position.z = -0.3; portal.add(slab);

    // monitor casing around the opening
    const casingShape = new T.Shape(); rr(casingShape, 0, MY, SW + 0.46, SH + 0.46, 0.22);
    const casingHole = new T.Path(); rr(casingHole, 0, MY, SW, SH, 0.1); casingShape.holes.push(casingHole);
    const casingMat = new T.MeshStandardMaterial({ color: 0x131415, roughness: 0.42, metalness: 0.5 });
    const casing = new T.Mesh(new T.ExtrudeGeometry(casingShape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 12 }), casingMat);
    casing.position.z = 0.3; portal.add(casing);
    // gradient lip on the inner edge (one continuous ring through the palette) + power LED
    gradRun(16, SW + 0.1, 0.045, 0.05, [0, MY + SH / 2 + 0.02, 0.6], 'x', 0, 1, 0.95);
    gradRun(16, SW + 0.1, 0.045, 0.05, [0, MY - SH / 2 - 0.02, 0.6], 'x', 1, 0, 0.95);
    gradRun(9, 0.045, SH + 0.1, 0.05, [-SW / 2 - 0.02, MY, 0.6], 'y', 1, 0, 0.95);
    gradRun(9, 0.045, SH + 0.1, 0.05, [SW / 2 + 0.02, MY, 0.6], 'y', 1, 0, 0.95);
    const led = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), new T.MeshBasicMaterial({ color: palAt(0) })); led.position.set(SW / 2 - 0.1, MY - SH / 2 - 0.2, 0.62); portal.add(led);

    // stand, desk, keyboard, mouse, tower
    const deskMat = new T.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.55, metalness: 0.25 });
    const box = (w, h, d, x, y, z, mat) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); portal.add(m); return m; };
    box(0.7, 0.66, 0.18, 0, -1.27, 0.5, casingMat);                 // neck
    box(1.8, 0.05, 0.9, 0, -1.525, 0.8, casingMat);                 // foot
    box(8.2, 0.1, 2.4, 0, -1.6, 1.55, deskMat);                     // desk top
    [[-3.95, 0.5], [3.95, 0.5], [-3.95, 2.6], [3.95, 2.6]].forEach(([x, z]) => box(0.12, 0.75, 0.12, x, -2.025, z, deskMat));
    gradRun(24, 8.2, 0.03, 0.03, [0, -1.6, 2.77], 'x', 0, 1, 0.8);
    // keyboard (canvas keys)
    const kbCv = document.createElement('canvas'); kbCv.width = 512; kbCv.height = 150;
    { const g = kbCv.getContext('2d'); g.fillStyle = '#0d0e10'; g.fillRect(0, 0, 512, 150);
      for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { const sp = r === 4 && c > 2 && c < 9; if (sp && c !== 3) continue; g.fillStyle = ({ '0,0': '#7a4a5c', '0,13': '#7d6340', '2,0': '#4a5f7d', '4,0': '#5e5483', '2,13': '#3f6f5e' })[r + ',' + c] || '#24272b'; g.fillRect(12 + c * 35.5, 12 + r * 25.5, sp ? 35.5 * 6 - 6 : 30, 20); } }
    const kbTex = new T.CanvasTexture(kbCv); kbTex.colorSpace = T.SRGBColorSpace;
    box(2.1, 0.05, 0.7, -0.1, -1.525, 2.0, casingMat);
    const kbTop = new T.Mesh(new T.PlaneGeometry(2.0, 0.6), new T.MeshBasicMaterial({ map: kbTex })); kbTop.rotation.x = -Math.PI / 2; kbTop.position.set(-0.1, -1.4985, 2.0); portal.add(kbTop);
    box(0.24, 0.05, 0.4, 1.55, -1.525, 2.05, casingMat);            // mouse
    box(0.8, 1.6, 1.4, 3.3, -0.75, 1.5, casingMat);                 // tower
    gradRun(8, 0.05, 1.2, 0.01, [3.15, -0.75, 2.206], 'y', 0.05, 0.75, 0.85);

    // decorative slab lines — each in its own dim hue
    [-5.6, -3.7, 3.7, 5.6].forEach((x, i) => {
      const h = Math.abs(x) > 5 ? 7.4 : 5.2;
      const bar = new T.Mesh(new T.BoxGeometry(0.035, h, 0.02), new T.MeshBasicMaterial({ color: palAt([0.2, 0.4, 0.6, 0.8][i]).multiplyScalar(0.3) })); bar.position.set(x, Math.abs(x) > 5 ? 1.2 : 0.2, 0.37); portal.add(bar);
    });
    gradRun(20, 11.2, 0.035, 0.02, [0, 4.95, 0.37], 'x', 0, 1, 0.26);

    // brand sign on the wall (canvas text, redrawn once the logo font is ready)
    const signCv = document.createElement('canvas'); signCv.width = 1024; signCv.height = 200;
    const signTex = new T.CanvasTexture(signCv); signTex.colorSpace = T.SRGBColorSpace;
    function drawSign() {
      const g = signCv.getContext('2d'); g.clearRect(0, 0, 1024, 200);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const sgr = g.createLinearGradient(200, 0, 824, 0); for (let k = 0; k < 5; k++) sgr.addColorStop(k / 4, palHex(k / 5)); g.fillStyle = sgr;
      g.shadowColor = 'rgba(156,139,208,.4)'; g.shadowBlur = 16;
      g.font = '96px vatsallogofont, "Vatsal-logo", Didot, Georgia, serif'; g.fillText('VATSAL.LOL', 512, 90);
      g.shadowBlur = 0; g.fillStyle = '#85837E'; g.font = '700 22px ui-monospace, Menlo, Consolas, monospace';
      g.fillText('THE  PORTAL  ·  2026  EDITION', 512, 168);
      signTex.needsUpdate = true;
    }
    drawSign();
    if (document.fonts && document.fonts.load) document.fonts.load('96px vatsallogofont').then(drawSign).catch(() => {});
    const sign = new T.Mesh(new T.PlaneGeometry(5.6, 1.1), new T.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false }));
    sign.position.set(0, 3.55, 0.4); portal.add(sign);

    // --- the PC screen: name + terminal, drawn live; it dissolves as the portal opens ---
    const scCv = document.createElement('canvas'); scCv.width = 1024; scCv.height = 572;
    const sg = scCv.getContext('2d');
    const scTex = new T.CanvasTexture(scCv); scTex.colorSpace = T.SRGBColorSpace; scTex.minFilter = T.LinearFilter; scTex.generateMipmaps = false;
    const scMat = new T.MeshBasicMaterial({ map: scTex, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    const scMesh = new T.Mesh(new T.PlaneGeometry(SW, SH), scMat); scMesh.position.set(0, MY, 0.12); scMesh.renderOrder = 2; portal.add(scMesh);
    let compact = false;   // phone layout of the PC screen (set from setLayout; desktop never sets it)
    const SCREEN_LINES = [['user', 'VATSAL BHAVSAR'], ['role', 'Customer Support Specialist'], ['also', 'Frontend Development'], ['made', 'VATSAL.LOL · 40+ browser games']];
    const MONO = '700 27px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
    function drawScreen(now, open) {
      const W = 1024, H = 572, g = sg, t0 = Math.max(0, now - 0.5);
      g.globalAlpha = 1; g.shadowBlur = 0;
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#04130d'); bg.addColorStop(1, '#010503'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // window bar
      g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 0, W, 46);
      [0, 1, 2].forEach((i) => { g.fillStyle = i === 0 ? accCss : 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(30 + i * 26, 23, 7, 0, 6.2832); g.fill(); });
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '700 ' + (compact ? 25 : 19) + 'px "JetBrains Mono", ui-monospace, Consolas, monospace'; g.fillStyle = 'rgba(236,232,225,.55)'; g.fillText('vatsal.exe  —  portal.sys', 120, 24);
      g.textAlign = 'right'; g.fillStyle = palHex(0); g.fillText('● ONLINE', W - 28, 24);
      const hgrad = (x0, x1) => { const lg = g.createLinearGradient(x0, 0, x1, 0); for (let k = 0; k < 5; k++) lg.addColorStop(k / 4, palHex(k / 5)); return lg; };
      [3, 4, 0].forEach((u, i) => { g.fillStyle = palHex(u / 5); g.beginPath(); g.arc(30 + i * 26, 23, 7, 0, 6.2832); g.fill(); });
      if (compact) {
        // phone layout: two-line name, three big lines, short prompt — readable at ~330px wide
        const X0 = 44;
        g.textAlign = 'left'; g.font = '800 112px Oxanium, "JetBrains Mono", sans-serif'; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.fillStyle = hgrad(X0, 640);
        g.fillText('VATSAL', X0, 118); g.fillText('BHAVSAR', X0, 228); g.shadowBlur = 0;
        g.fillStyle = hgrad(X0, 320); g.fillRect(X0 + 2, 292, 272, 5);
        let budget = Math.floor(t0 * 46), caret = null; g.font = '700 44px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
        const pct = Math.round(open * 100), dimC = 'rgba(236,232,225,.42)';
        const lines = [['role', 'Customer Support Specialist', 0.2], ['made', 'VATSAL.LOL · 40+ games', 0.8], ['gate', pct < 2 ? 'sealed — scroll to open' : 'opening  ' + pct + '%', 0]];
        lines.forEach(([k, v, hu], i) => {
          const y = 348 + i * 60; let cx = X0, any = false;
          [['> ', dimC], [k, palHex(hu)], [': ', dimC], [v, i === 2 ? palHex(0) : '#ECE8E1']].forEach(([txt, col]) => {
            const n = Math.max(0, Math.min(txt.length, budget)); budget -= txt.length;
            if (n > 0) { const part = txt.slice(0, n); g.fillStyle = col; g.fillText(part, cx, y); cx += g.measureText(part).width; any = true; }
          });
          if (any) caret = [cx + 6, y];
        });
        if (caret && Math.floor(now * 2) % 2 === 0) { g.fillStyle = palHex(0.6); g.fillRect(caret[0], caret[1] - 21, 15, 38); }
        g.textAlign = 'center'; g.font = '800 27px "JetBrains Mono", ui-monospace, Consolas, monospace';
        g.globalAlpha = 0.6 + 0.4 * Math.sin(now * 3); g.fillStyle = hgrad(250, 774); g.fillText('▼  SCROLL TO OPEN  ▼', W / 2, H - 62); g.globalAlpha = 1;
        g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(W / 2 - 220, H - 34, 440, 6); g.fillStyle = hgrad(W / 2 - 220, W / 2 + 220); g.fillRect(W / 2 - 220, H - 34, 440 * open, 6);
      } else {
      // name — gradient fill, no neon glow
      g.textAlign = 'left'; g.font = '800 82px Oxanium, "JetBrains Mono", sans-serif'; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.fillStyle = hgrad(56, 640); g.fillText('VATSAL BHAVSAR', 56, 128); g.shadowBlur = 0;
      g.fillStyle = hgrad(58, 330); g.fillRect(58, 178, 272, 4);
      // typed lines — every key in its own hue
      let budget = Math.floor(t0 * 46), caret = null; g.font = MONO;
      const pct = Math.round(open * 100);
      const lines = SCREEN_LINES.concat([['gate', pct < 2 ? 'sealed — scroll to open' : 'opening  ' + pct + '%']]);
      const dimC = 'rgba(236,232,225,.42)';
      lines.forEach(([k, v], i) => {
        const y = 232 + i * 46, hue = palHex((i + 1) / 5);
        let cx = 56, any = false;
        [['> ', dimC], [k.padEnd(5), hue], [': ', dimC], [v, i === lines.length - 1 ? palHex(0) : '#ECE8E1']].forEach(([txt, col]) => {
          const n = Math.max(0, Math.min(txt.length, budget)); budget -= txt.length;
          if (n > 0) { const part = txt.slice(0, n); g.fillStyle = col; g.fillText(part, cx, y); cx += g.measureText(part).width; any = true; }
        });
        if (any) caret = [cx + 6, y];
      });
      if (caret && Math.floor(now * 2) % 2 === 0) { g.fillStyle = palHex(0.6); g.fillRect(caret[0], caret[1] - 18, 14, 32); }
      // scroll prompt + charge bar
      g.textAlign = 'center'; g.font = '800 24px "JetBrains Mono", ui-monospace, Consolas, monospace';
      g.globalAlpha = 0.6 + 0.4 * Math.sin(now * 3); g.fillStyle = hgrad(300, 724); g.fillText('▼  SCROLL TO OPEN THE PORTAL  ▼', W / 2, H - 70); g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(W / 2 - 200, H - 38, 400, 5); g.fillStyle = hgrad(W / 2 - 200, W / 2 + 200); g.fillRect(W / 2 - 200, H - 38, 400 * open, 5);
      }
      // scanlines + vignette
      g.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
      const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
      // glitch tear while the portal starts opening
      if (open > 0.01 && open < 0.7) {
        const n = Math.round(4 + open * 26);
        for (let i = 0; i < n; i++) { const y = Math.random() * H, h = 4 + Math.random() * 26; g.drawImage(scCv, 0, y, W, h, (Math.random() - 0.5) * 140 * Math.min(1, open * 3), y, W, h); }
      }
      scTex.needsUpdate = true;
    }
    if (document.fonts && document.fonts.load) { document.fonts.load('800 40px Oxanium').catch(() => {}); document.fonts.load('700 20px "JetBrains Mono"').catch(() => {}); }

    // --- the portal: glowing rim + tunnel rings drawn live; fades in as the screen dissolves ---
    const pCv = document.createElement('canvas'); pCv.width = 640; pCv.height = 357;
    const pg = pCv.getContext('2d');
    const pTex = new T.CanvasTexture(pCv); pTex.colorSpace = T.SRGBColorSpace; pTex.minFilter = T.LinearFilter; pTex.generateMipmaps = false;
    const portalMat = new T.MeshBasicMaterial({ map: pTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false });
    const portalMesh = new T.Mesh(new T.PlaneGeometry(SW, SH), portalMat); portalMesh.position.set(0, MY, 0.13); portalMesh.renderOrder = 3; portalMesh.visible = false; portal.add(portalMesh);
    const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')'; };
    function rrPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function drawPortal(now, po) {
      const W = 640, H = 357, g = pg; g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      // rings racing inward (tunnel feel), each ring a different hue that slowly cycles
      for (let k = 0; k < 7; k++) {
        const f = (k / 7 + now * 0.11) % 1, sc = 1 - f * 0.94, w = W * sc, h = H * sc;
        const a = Math.pow(1 - f, 1.4) * Math.min(1, f * 9) * 0.5 * po;
        g.lineWidth = 1.5 + 4 * (1 - f); g.strokeStyle = palRgba(k / 7 + now * 0.03, a); rrPath(g, (W - w) / 2, (H - h) / 2, w, h, 14 * sc); g.stroke();
      }
      // rim: three layers, gradient through the palette (soft body + crisp highlight), gently breathing
      const br = 0.85 + 0.15 * Math.sin(now * 2.2), dr = now * 0.025;
      const rim = g.createLinearGradient(0, 0, W, H); for (let k = 0; k <= 5; k++) rim.addColorStop(k / 5, palRgba(k / 5 + dr, 1));
      g.shadowColor = palRgba(0.45 + dr, 0.5); g.shadowBlur = 22;
      [[18, 0.3], [10, 0.62], [3, 0.5]].forEach(([lw, al], i) => { g.globalAlpha = al * po * br; g.lineWidth = lw; g.strokeStyle = i === 2 ? '#F2EEE8' : rim; rrPath(g, 8, 8, W - 16, H - 16, 12); g.stroke(); });
      g.globalAlpha = 1;
      g.shadowBlur = 0; g.globalCompositeOperation = 'source-over';
      pTex.needsUpdate = true;
    }

    // glow spilling from the hall once the portal is open
    const glowTex = radialTex([[0, 'rgba(236,232,225,1)'], [0.35, 'rgba(150,140,205,.38)'], [1, 'rgba(150,140,205,0)']]);
    const spill = new T.Mesh(new T.PlaneGeometry(6.5, 4.4), new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
    spill.position.set(0, MY, -1.1); portal.add(spill);

    /* ---------- B. Hall: floor grid, ribs, strip lights, dust ---------- */
    const gridCv = document.createElement('canvas'); gridCv.width = gridCv.height = 128;
    { const g = gridCv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); }
    const gridTex = new T.CanvasTexture(gridCv); gridTex.wrapS = gridTex.wrapT = T.RepeatWrapping; gridTex.repeat.set(40, 110);
    const floorMat = new T.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.34, metalness: 0.75, emissive: ACC, emissiveMap: gridTex, emissiveIntensity: 0.16 });
    const floor = new T.Mesh(new T.PlaneGeometry(80, 220), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.4, -80); scene.add(floor);

    // hero floor: the same grid, but tinted through the palette (only in front of the wall; the hall behind keeps its section colour)
    const hfTex = new T.CanvasTexture(gridCv); hfTex.wrapS = hfTex.wrapT = T.RepeatWrapping; hfTex.repeat.set(40, 40);
    const HF_SEG = 64, hfGeo = new T.PlaneGeometry(80, 80, HF_SEG, 1), hfCol = new Float32Array((HF_SEG + 1) * 2 * 3);
    hfGeo.setAttribute('color', new T.BufferAttribute(hfCol, 3));
    const heroFloor = new T.Mesh(hfGeo, new T.MeshBasicMaterial({ map: hfTex, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    heroFloor.rotation.x = -Math.PI / 2; heroFloor.position.set(0, -2.39, 10.3); scene.add(heroFloor);
    const _hc = new T.Color();
    function paintHeroFloor(now) {
      for (let i = 0; i <= HF_SEG; i++) {
        palAt(0.5 + (-40 + i * 80 / HF_SEG) / 30 + now * 0.015, _hc).multiplyScalar(0.3);
        for (let r = 0; r < 2; r++) { const o = (r * (HF_SEG + 1) + i) * 3; hfCol[o] = _hc.r; hfCol[o + 1] = _hc.g; hfCol[o + 2] = _hc.b; }
      }
      hfGeo.attributes.color.needsUpdate = true;
    }
    paintHeroFloor(0);

    const ribMat = dim(0x232d27), stripMat = tint(0x3DBE8B); brightMats.push(stripMat);
    for (let i = 0; i < 4; i++) {   // ribs stop before the gallery wall (z=-15) so they never clutter the screens
      const z = -3 - i * 3.4, f = new T.Group(); f.position.z = z;
      [-4.4, 4.4].forEach((x) => { const p = new T.Mesh(new T.BoxGeometry(0.1, 5.8, 0.1), ribMat); p.position.set(x, 0.5, 0); f.add(p); });
      const beam = new T.Mesh(new T.BoxGeometry(8.9, 0.1, 0.1), ribMat); beam.position.set(0, 3.4, 0); f.add(beam);
      scene.add(f);
    }
    [-3.2, 3.2].forEach((x) => { const s = new T.Mesh(new T.BoxGeometry(0.06, 0.03, 34), stripMat); s.position.set(x, -2.37, -17); scene.add(s); });

    const N_DUST = coarse ? 260 : 520;
    const dpos = new Float32Array(N_DUST * 3);
    for (let i = 0; i < N_DUST; i++) { dpos[i * 3] = (Math.random() - 0.5) * 34; dpos[i * 3 + 1] = Math.random() * 11 - 2.4; dpos[i * 3 + 2] = 8 - Math.random() * 60; }
    const dgeo = new T.BufferGeometry(); dgeo.setAttribute('position', new T.BufferAttribute(dpos, 3));
    const dust = new T.Points(dgeo, new T.PointsMaterial({ color: ACC, size: 0.06, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }));
    scene.add(dust);

    /* ---------- C. Eight live screens ---------- */
    const games = VL.games, N = games.length, SPACING = 3.7;
    const gallery = new T.Group(); scene.add(gallery);
    const screens = [];
    const bezelMat = () => new T.MeshStandardMaterial({ color: 0x171717, roughness: 0.4, metalness: 0.7, emissive: ACC, emissiveIntensity: 0.0 });
    const spillTex = radialTex([[0, 'rgba(255,255,255,.9)'], [0.5, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']]);

    function labelTexture(game) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96;
      const g = c.getContext('2d'); g.textBaseline = 'middle';
      g.fillStyle = '#ECE8E1'; g.font = '700 34px system-ui, "Segoe UI", sans-serif'; g.textAlign = 'left'; g.fillText(game.title, 8, 36);
      g.fillStyle = '#3DBE8B'; g.font = '700 20px ui-monospace, Menlo, Consolas, monospace'; g.fillText(game.tag.toUpperCase() + '  ·  ↗ OPEN', 8, 74);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    }

    games.forEach((game, i) => {
      const x = (i - (N - 1) / 2) * SPACING;
      const holder = new T.Group(); holder.position.set(x, 0.45, -15 + Math.abs(x) * 0.045);
      const art = VL.makeScreenArt(game); art.draw(0);
      // Raw RGBA upload (DataTexture) — deterministic on every GPU/driver, unlike canvas-element uploads
      const tex = new T.DataTexture(new Uint8Array(art.read()), art.w, art.h, T.RGBAFormat, T.UnsignedByteType);
      tex.flipY = true; tex.colorSpace = T.SRGBColorSpace; tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
      const screenMat = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
      const plane = new T.Mesh(new T.PlaneGeometry(2.8, 1.575), screenMat); plane.position.z = 0.058; // bezel front face is at 0.045 — stay clear of it (z-fighting)
      plane.userData.index = i;
      const bMat = bezelMat();
      const bezel = new T.Mesh(new T.BoxGeometry(2.96, 1.74, 0.09), bMat);
      const glow = new T.Mesh(new T.PlaneGeometry(6.4, 4.4), new T.MeshBasicMaterial({ map: spillTex, color: new T.Color(game.color || TH.accent || '#3DBE8B'), transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false }));
      glow.position.z = -0.25;
      const label = new T.Mesh(new T.PlaneGeometry(2.4, 0.45), new T.MeshBasicMaterial({ map: labelTexture(game), transparent: true, depthWrite: false, toneMapped: false }));
      label.position.set(-0.28, -1.15, 0.06);
      holder.add(glow, bezel, plane, label); gallery.add(holder);
      const entry = { holder, plane, art, tex, bMat, glow, base: holder.position.clone(), x, tilt: 0, s: 1, video: null, screenMat };
      screens.push(entry);

      // optional compressed video loops (http/https only; canvas art is the fallback)
      if (VL.config.useVideos && /^https?:/.test(location.protocol)) {
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.preload = 'metadata';
        v.src = 'assets/videos/' + game.slug + '.mp4';
        v.addEventListener('canplay', () => {
          if (entry.video) return;
          const vt = new T.VideoTexture(v); vt.colorSpace = T.SRGBColorSpace; vt.minFilter = T.LinearFilter; vt.generateMipmaps = false;
          screenMat.map = vt; screenMat.needsUpdate = true; entry.video = v;
        });
        v.addEventListener('error', () => { entry.video = null; });
      }
    });
    const galleryXs = screens.map((s) => s.x);

    /* ---------- D. Scroll -> camera rig ---------- */
    let keys = [], layout = null;
    function setLayout(L) {
      layout = L;
      const aspect = L.width / L.height, wide = aspect > 1.15;
      camera.fov = aspect < 0.8 ? 58 : 48; camera.aspect = aspect; camera.updateProjectionMatrix();
      const tanH = Math.tan(MathUtils.degToRad(camera.fov / 2));
      const dist = Math.max(5.6, 3.9 / (2 * tanH * aspect));
      const gz = -15 + dist;
      const K = (y, pos, look, doors, dim, linear) => ({ y, pos, look, doors, dim, linear: !!linear });
      // Each pinned (sticky) section HOLDS its pose from its top to its bottom, then eases to the next.
      compact = !wide; sign.visible = wide;   // phones: compact PC screen, no wall sign (it collides with the hero text)
      let about;
      if (wide) about = [[2.2, 0.5, 8.5], [2.2, 0.4, -6]];
      else {
        // phones: park the portal in the top band (under the nav) so the About text never covers it, whatever the screen height
        const Hh = L.height, zc = 13 + MathUtils.clamp((800 - Hh) / 150, 0, 1) * 2.5, d = zc - 0.3;
        const portalPx = Hh * 3.34 / (2 * tanH * d);
        const f = MathUtils.clamp((84 + portalPx / 2 + 8) / Hh, 0.18, 0.4);
        const pitch = Math.atan((1 - 2 * f) * tanH) - Math.atan(0.9 / d);   // tilt so the portal centre sits at f * height
        about = [[0, -0.2, zc], [0, -0.2 - (zc + 6) * Math.tan(pitch), -6]];
      }
      const skills = [[0, 5.6, -1.5], [0, 0.2, -16]];
      keys = [
        K(0, wide ? [-3.2, 1.1, 10.2] : [0, 2.5, 12.4], wide ? [-3.2, 1.0, 0] : [0, 2.7, 0], 0, 0),
        K(L.aboutTop, about[0], about[1], 1, 0.05),
        K(L.aboutBottom, about[0], about[1], 1, 0.05),
        K(L.journeyTop, [0, 0.3, -2.8], [0, 0.1, -14], 1, 0.18),
        K(L.journeyBottom, [0, 0.3, -2.8], [0, 0.1, -14], 1, 0.18),
        K(L.galleryTop, [galleryXs[0], 0.5, gz], [galleryXs[0], 0.5, -15], 1, 0.0),
        K(L.galleryBottom, [galleryXs[N - 1], 0.5, gz], [galleryXs[N - 1], 0.5, -15], 1, 0.0, true), // linear pan along the wall
        K(L.skillsTop, skills[0], skills[1], 1, 0.62),
        K(L.skillsBottom, skills[0], skills[1], 1, 0.62),
        K(L.resumeTop, [0, 8.2, 4], [0, 0, -16], 1, 0.88),
        K(Math.max(L.endY, L.resumeTop + 1), [0, 9.2, 6], [0, 0, -18], 1, 0.92)
      ];
      // keep keyframes strictly increasing even when a section is shorter than the viewport
      for (let i = 1; i < keys.length; i++) if (keys[i].y <= keys[i - 1].y) keys[i].y = keys[i - 1].y + 1;
    }

    const pose = { pos: [0, 0, 0], look: [0, 0, 0], doors: 0, dim: 0 };
    function poseAt(y) {
      if (!keys.length) return pose;
      let i = 0;
      while (i < keys.length - 2 && y > keys[i + 1].y) i++;
      const a = keys[i], b = keys[i + 1];
      let t = MathUtils.clamp((y - a.y) / (b.y - a.y), 0, 1);
      if (!b.linear) t = smooth(t);
      for (let k = 0; k < 3; k++) { pose.pos[k] = lerp(a.pos[k], b.pos[k], t); pose.look[k] = lerp(a.look[k], b.look[k], t); }
      pose.doors = lerp(a.doors, b.doors, t); pose.dim = lerp(a.dim, b.dim, t);
      return pose;
    }

    /* ---------- E. picking ---------- */
    const raycaster = new T.Raycaster();
    const ndc = new T.Vector2(-9, -9);
    const planes = screens.map((s) => s.plane);
    let hoverIdx = -1, forcedIdx = -1, galleryActive = false;
    function pick(clientX, clientY) {
      ndc.x = (clientX / window.innerWidth) * 2 - 1; ndc.y = -(clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(planes, false)[0];
      return hit ? hit.object.userData.index : -1;
    }

    /* ---------- F. frame ---------- */
    let lastTex = 0, lastHF = 0, lastScr = 0, lastPortal = 0, introK = 0;
    const px = { x: 0, y: 0 }, look = new T.Vector3();
    function update(y, dt, now, pointer, opts) {
      const p = poseAt(y);
      px.x = lerp(px.x, pointer.x, 1 - Math.exp(-dt * 3)); px.y = lerp(px.y, pointer.y, 1 - Math.exp(-dt * 3));
      const par = opts.reduced ? 0 : 1;
      camera.position.set(p.pos[0] + px.x * 0.4 * par, p.pos[1] + px.y * 0.22 * par + introK * 1.4, p.pos[2] + introK * 7);
      look.set(p.look[0] + px.x * 0.25 * par, p.look[1] + px.y * 0.12 * par, p.look[2]);
      camera.lookAt(look);

      // screen -> portal + light
      const open = smooth(MathUtils.clamp(p.doors, 0, 1));
      const scrOp = 1 - smooth(MathUtils.clamp(open / 0.45, 0, 1));
      scMat.opacity = scrOp; scMesh.visible = scrOp > 0.01;
      if (scMesh.visible && now - lastScr > 1 / 30) { lastScr = now; drawScreen(now, open); }
      const po = smooth(MathUtils.clamp((open - 0.2) / 0.7, 0, 1));
      portalMesh.visible = po > 0.001 && camera.position.z > -1.5;
      if (portalMesh.visible && now - lastPortal > 1 / 30) { lastPortal = now; drawPortal(now, po); }
      const hfa = MathUtils.clamp((camera.position.z + 0.5) / 3, 0, 1);   // fades out as the camera flies through the portal
      heroFloor.material.opacity = hfa; heroFloor.visible = hfa > 0.01;
      if (heroFloor.visible && now - lastHF > 1 / 12) { lastHF = now; paintHeroFloor(now); }
      const hl = 1 - open * 0.85; heroLights.forEach((o) => { o.l.intensity = o.base * hl; });
      spill.material.opacity = open * 0.4; spill.visible = camera.position.z > -0.4;
      doorLight.intensity = open * 26; hallLight.intensity = open * 14;
      frontLight.intensity = 22 * (1 - open * 0.7);
      trimMat.emissiveIntensity = 0.45 + open * 0.5;

      dust.rotation.y = now * 0.012 * par; dust.position.y = Math.sin(now * 0.35) * 0.12 * par;

      // gallery behaviour
      galleryActive = !!layout && y > layout.galleryTop - layout.height * 0.9 && y < layout.galleryBottom + layout.height * 0.9;
      const doTex = galleryActive && now - lastTex > 1 / 24;   // ~24fps is plenty for a screen
      if (doTex) lastTex = now;
      const active = forcedIdx >= 0 ? forcedIdx : hoverIdx;
      // screens materialise as the camera leaves the journey hall (hidden while the dial is on screen)
      const reveal = layout ? smooth(MathUtils.clamp((y - layout.journeyBottom) / (layout.height * 0.55), 0, 1)) : 1;
      gallery.visible = reveal > 0.01;
      screens.forEach((s, i) => {
        const hot = i === active;
        const face = Math.atan2(camera.position.x - s.x, camera.position.z - s.base.z) * 0.55;
        s.holder.rotation.y = lerp(s.holder.rotation.y, -s.x * 0.022 + face, 1 - Math.exp(-dt * 5));
        s.s = lerp(s.s, hot ? 1.09 : 1, 1 - Math.exp(-dt * 9));
        s.holder.scale.setScalar(Math.max(0.001, s.s * (0.55 + 0.45 * reveal)));
        s.holder.position.y = s.base.y + Math.sin(now * 0.8 + i * 0.9) * 0.07 * par + (hot ? 0.06 : 0);
        s.bMat.emissiveIntensity = lerp(s.bMat.emissiveIntensity, hot ? 0.95 : 0.0, 1 - Math.exp(-dt * 10));
        s.glow.material.opacity = lerp(s.glow.material.opacity, hot ? 0.5 : 0.18, 1 - Math.exp(-dt * 8));
        // only screens near the camera re-upload their texture (cuts GPU bandwidth ~60%)
        if (doTex && !s.video && Math.abs(s.x - camera.position.x) < 6.2) { s.art.draw(now); s.tex.image.data.set(s.art.read()); s.tex.needsUpdate = true; }
        if (s.video) { if (galleryActive && s.video.paused) s.video.play().catch(() => {}); else if (!galleryActive && !s.video.paused) s.video.pause(); }
      });

      // hover raycast only while the gallery is on screen
      if (galleryActive && pointer.inside) {
        const idx = pick(pointer.cx, pointer.cy);
        if (idx !== hoverIdx) { hoverIdx = idx; if (VL.scene.onHover) VL.scene.onHover(idx); }
      } else if (hoverIdx !== -1) { hoverIdx = -1; if (VL.scene.onHover) VL.scene.onHover(-1); }

      renderer.render(scene, camera);
      return p.dim;
    }

    function resize(w, h) {
      renderer.setSize(w, h, false);
      if (layout) { layout.width = w; layout.height = h; setLayout(layout); } else { camera.aspect = w / h; camera.updateProjectionMatrix(); }
    }

    return {
      renderer, camera, screens, setLayout, update, resize, pick,
      isGalleryActive: () => galleryActive,
      // palette per section: accent (10%) + shaded tints (30%) over pure black (60%)
      setTheme: (hex) => {
        const c = new T.Color(hex);
        accCss = '#' + c.getHexString();
        trimMat.color.copy(c); trimMat.emissive.copy(c); frontLight.color.copy(c); hallLight.color.copy(c);
        floorMat.emissive.copy(c); dust.material.color.copy(c);
        brightMats.forEach((m) => m.color.copy(c)); dimMats.forEach((m) => m.color.copy(c).multiplyScalar(0.17));
      },
      // engine-boot intro: camera starts pulled back/up and glides in (k eases 1 -> 0)
      setIntro: (k) => { introK = k; },
      setForced: (i) => { forcedIdx = i; },
      getHover: () => hoverIdx,
      onHover: null
    };
  };
})();
