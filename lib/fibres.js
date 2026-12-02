// Oclea fibre field: thousands of micro amber fibres that move between four states.
// p = 0 scattered dust, 1 stream along a curve, 2 iris ring, 3 lit eye (pupil + catchlight + tear-film halo).
export function Fibres(canvas, o = {}) {
  const W = 1440, H = 900, dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const N = o.count || 2600;
  const cx = o.cx ?? 720, cy = o.cy ?? 450, R = o.R ?? 260;
  const curve = o.curve || [[-80, 700], [420, 820], [900, 260], [cx, cy]];
  const scatter = o.scatter || { x: 0, y: 0, w: W, h: H };
  const pal = o.palette || ['#7A3B12', '#A9561C', '#D07A2C', '#EBA04E', '#F6C27E', '#FFE6C2'];
  const rnd = mulberry(o.seed || 7);
  const bez = (t) => {
    const [a, b, c, d] = curve, m = 1 - t;
    return [m*m*m*a[0] + 3*m*m*t*b[0] + 3*m*t*t*c[0] + t*t*t*d[0], m*m*m*a[1] + 3*m*m*t*b[1] + 3*m*t*t*c[1] + t*t*t*d[1]];
  };
  const F = [];
  for (let i = 0; i < N; i++) {
    const g = gauss(rnd);
    // scatter: drifting dust, denser toward the middle band
    const sx = scatter.x + rnd() * scatter.w, sy = scatter.y + scatter.h * (0.5 + 0.32 * gauss(rnd));
    const sa = rnd() * Math.PI * 2;
    // stream
    const u = rnd();
    const p0 = bez(u), p1 = bez(Math.min(1, u + 0.002));
    const ta = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    const off = g * (o.streamWidth || 34) * (1 - u * 0.7);
    const tx = p0[0] - Math.sin(ta) * off, ty = p0[1] + Math.cos(ta) * off;
    // iris: radial fibres from collarette to limbus
    const a = rnd() * Math.PI * 2;
    const k = Math.pow(rnd(), 0.85);
    const rr = R * (0.34 + 0.66 * k);
    const ix = cx + Math.cos(a) * rr, iy = cy + Math.sin(a) * rr;
    const ci = Math.min(pal.length - 1, Math.max(0, Math.floor((1 - k) * (pal.length - 1) + gauss(rnd) * 0.8 + (rnd() < 0.08 ? 2 : 0))));
    F.push({
      s: [sx, sy, sa], t: [tx, ty, ta], r: [ix, iy, a],
      len: 5 + rnd() * 12, rlen: R * (0.05 + rnd() * 0.13),
      d: rnd() * 0.4, ph: rnd() * 6.28, c: ci, w: 0.7 + rnd() * 1.1,
    });
  }
  const buckets = pal.map(() => []);
  const ease = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const lerpA = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };

  function render(p, time = performance.now() / 1000, extra = {}) {
    ctx.clearRect(0, 0, W, H);
    if (o.bg) { ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H); }
    const stage = Math.min(2, Math.floor(p)), lp = p - stage;
    const lit = ease(Math.max(0, p - 2));
    const spin = (extra.spin || 0) + time * 0.02 * lit;
    const scale = extra.scale ?? 1, ox = extra.ox ?? 0, oy = extra.oy ?? 0;
    buckets.forEach(b => b.length = 0);
    for (const f of F) {
      const e = ease((Math.min(1, lp) - f.d) / 0.6);
      const A = stage === 0 ? f.s : stage === 1 ? f.t : f.r;
      const B = stage === 0 ? f.t : f.r;
      let x, y, ang, len;
      if (stage >= 2) { x = f.r[0]; y = f.r[1]; ang = f.r[2]; len = f.rlen; }
      else {
        x = A[0] + (B[0] - A[0]) * e; y = A[1] + (B[1] - A[1]) * e; ang = lerpA(A[2], B[2], e);
        len = stage === 1 ? f.len + (f.rlen - f.len) * e : f.len;
      }
      // living wobble, calmer as the eye forms
      const calm = stage >= 2 ? 0.12 : stage === 1 ? 1 - e * 0.85 : 1;
      x += Math.sin(time * 0.6 + f.ph) * 6 * calm; y += Math.cos(time * 0.5 + f.ph * 1.3) * 6 * calm;
      ang += Math.sin(time * 0.4 + f.ph) * 0.5 * calm;
      if (spin) { const dx = x - cx, dy = y - cy, cs = Math.cos(spin), sn = Math.sin(spin); x = cx + dx * cs - dy * sn; y = cy + dx * sn + dy * cs; ang += spin; }
      x = cx + (x - cx) * scale + ox; y = cy + (y - cy) * scale + oy;
      buckets[f.c].push(x, y, ang, len * scale, f.w);
    }
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = o.additive ? 'lighter' : 'source-over';
    for (let c = 0; c < pal.length; c++) {
      const b = buckets[c]; if (!b.length) continue;
      ctx.strokeStyle = pal[c]; ctx.globalAlpha = o.alpha ?? 0.85;
      for (const wgrp of [0.9, 1.5]) {
        ctx.lineWidth = wgrp; ctx.beginPath();
        for (let i = 0; i < b.length; i += 5) {
          if ((b[i + 4] > 1.2) !== (wgrp > 1)) continue;
          const hx = Math.cos(b[i + 2]) * b[i + 3] / 2, hy = Math.sin(b[i + 2]) * b[i + 3] / 2;
          ctx.moveTo(b[i] - hx, b[i + 1] - hy); ctx.lineTo(b[i] + hx, b[i + 1] + hy);
        }
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const X = cx + ox, Y = cy + oy, Rs = R * scale;
    if (lit > 0) {
      // pupil
      const g = ctx.createRadialGradient(X, Y, Rs * 0.05, X, Y, Rs * 0.36);
      g.addColorStop(0, `rgba(8,5,3,${lit})`); g.addColorStop(0.82, `rgba(12,7,4,${lit})`); g.addColorStop(1, 'rgba(12,7,4,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, Rs * (0.36 - 0.04 * (extra.dilate || 0)), 0, 7); ctx.fill();
      // limbal ring
      ctx.strokeStyle = `rgba(60,28,10,${0.55 * lit})`; ctx.lineWidth = Rs * 0.035; ctx.beginPath(); ctx.arc(X, Y, Rs * 1.01, 0, 7); ctx.stroke();
      // catchlight
      ctx.fillStyle = `rgba(255,246,232,${0.92 * lit})`;
      ctx.beginPath(); ctx.ellipse(X + Rs * 0.2, Y - Rs * 0.22, Rs * 0.075, Rs * 0.05, -0.6, 0, 7); ctx.fill();
    }
    if (extra.halo) {
      // tear-film halo: a stippled ring of micro dots, same material as the fibres
      const h = extra.halo, n = 900;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + time * 0.03;
        const jitter = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const rr = Rs * (1.42 + jitter * 0.12);
        ctx.fillStyle = `rgba(255,226,180,${(0.25 + Math.abs(jitter) * 0.6) * h})`;
        ctx.fillRect(X + Math.cos(a) * rr, Y + Math.sin(a) * rr, 1.6, 1.6);
      }
    }
  }
  return { render, cx, cy, R };
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// shared helpers
export const logoSVG = (stroke = 'currentColor') => {
  let t = '';
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r1 = 7.5, r2 = i % 2 ? 11 : 12.5; t += `<line x1="${14 + Math.cos(a) * r1}" y1="${14 + Math.sin(a) * r1}" x2="${14 + Math.cos(a) * r2}" y2="${14 + Math.sin(a) * r2}"/>`; }
  return `<svg viewBox="0 0 28 28" fill="none" stroke="${stroke}" stroke-width="1.4" stroke-linecap="round">${t}<circle cx="14" cy="14" r="3.2" fill="${stroke}" stroke="none"/></svg>`;
};
export const icon = {
  arrowR: '<svg class="i" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
  arrowUR: '<svg class="i" viewBox="0 0 24 24"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>',
  bag: '<svg class="i" viewBox="0 0 24 24"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  zap: '<svg class="i" viewBox="0 0 24 24"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>',
  eye: '<svg class="i" viewBox="0 0 24 24"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>',
  cycle: '<svg class="i" viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
};
export function nav(el, dark = false) {
  el.className = 'nav' + (dark ? ' dark' : '');
  el.innerHTML = `<div class="logo">${logoSVG()}<span>oclea</span></div>
  <div class="links"><span>Science</span><span>Formula</span><span>Routine</span><span>Reviews</span></div>
  <div class="nav-r"><span>Cart (0)</span><span class="chip">Take the eye check ${icon.arrowUR}</span></div>`;
}
// time loop helper: returns progress 0..1 over `dur` seconds, ping-pong with holds
export function loop(dur, hold = 0.18) {
  const t = (performance.now() / 1000) % (dur * 2);
  let x = t < dur ? t / dur : 2 - t / dur;
  x = Math.min(1, Math.max(0, (x - hold * 0.5) / (1 - hold)));
  return x;
}
