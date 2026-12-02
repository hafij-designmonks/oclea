// Oclea anatomical eye: sclera, cornea, iris, lens, retina, optic nerve, extraocular muscles, vessels.
// Front of the eye = +Z. Every part is its own mesh so the eye can turn, peel and open into layers.
import * as THREE from './three.module.js';
import { RoomEnvironment } from './RoomEnvironment.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const span = (p, a, b) => clamp((p - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;

function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function rnd(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// a point on the unit sphere: theta from +Z (front), phi around Z
const sph = (theta, phi, r = 1) => new THREE.Vector3(Math.sin(theta) * Math.cos(phi) * r, Math.sin(theta) * Math.sin(phi) * r, Math.cos(theta) * r);

export function buildScene(canvas, o = {}) {
  const W = o.w || 1440, H = o.h || 900;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(W, H, false);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new THREE.PerspectiveCamera(26, W / H, .1, 100); cam.position.set(0, 0, 9);
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(-3, 4, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xfff1e8, .7); fill.position.set(4, -1, 3); scene.add(fill);
  return { renderer, scene, cam };
}

export function buildEye() {
  const R = rnd(21);
  const eye = new THREE.Group();
  const parts = {};
  const add = (name, obj, home = new THREE.Vector3(), group = eye) => { obj.userData.home = home.clone(); obj.position.copy(home); group.add(obj); parts[name] = obj; return obj; };

  // ---------- sclera: front ring + two back halves (so it can open like a shell)
  const scleraTex = tex(1024, 512, (g, w, h) => { g.fillStyle = '#f4f1ee'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 28; i++) { g.strokeStyle = `rgba(205,70,60,${.08 + R() * .12})`; g.lineWidth = .6 + R(); let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 8; s++) { x += (R() - .5) * 50; y += (R() - .5) * 30; g.lineTo(x, y); } g.stroke(); } });
  const scleraM = new THREE.MeshPhysicalMaterial({ map: scleraTex, roughness: .28, clearcoat: 1, clearcoatRoughness: .12, sheen: .3, side: THREE.DoubleSide });
  const shell = (t0, t1, p0, p1) => { const g = new THREE.SphereGeometry(1, 128, 96, p0, p1 - p0, t0, t1 - t0); g.rotateX(Math.PI / 2); return g; };
  // after rotateX(+90°) the sphere's +Y pole points to +Z (front)
  const sclera = new THREE.Group(); eye.add(sclera); parts.sclera = sclera;
  add('scleraFront', new THREE.Mesh(shell(.46, 1.2, 0, Math.PI * 2), scleraM), undefined, sclera);
  add('scleraBackL', new THREE.Mesh(shell(1.2, Math.PI, 0, Math.PI), scleraM), undefined, sclera);
  add('scleraBackR', new THREE.Mesh(shell(1.2, Math.PI, Math.PI, Math.PI * 2), scleraM), undefined, sclera);

  // ---------- retina lining the back
  const retTex = tex(2048, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d4622a'); gr.addColorStop(1, '#b9471b'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const disc = [w * .52, h * .82];
    const vein = (x, y, a, len, wd, d) => { if (d > 6 || wd < .6) return; g.strokeStyle = `rgba(${110 + d * 10},18,20,${.75 - d * .07})`; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y);
      let X = x, Y = y; for (let s = 0; s < 12; s++) { a += (R() - .5) * .35; X += Math.cos(a) * len / 12; Y += Math.sin(a) * len / 12; g.lineTo(X, Y); } g.stroke(); vein(X, Y, a - .45, len * .72, wd * .7, d + 1); vein(X, Y, a + .45, len * .72, wd * .7, d + 1); };
    for (let i = 0; i < 7; i++) vein(disc[0], disc[1], -Math.PI / 2 + (i - 3) * .55, 300, 7, 0);
    const o = g.createRadialGradient(disc[0], disc[1], 2, disc[0], disc[1], 52); o.addColorStop(0, '#ffe8a8'); o.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = o; g.fillRect(0, 0, w, h);
  });
  const retG = new THREE.SphereGeometry(.955, 96, 64, 0, Math.PI * 2, 1.25, Math.PI - 1.25); retG.rotateX(Math.PI / 2);
  add('retina', new THREE.Mesh(retG, new THREE.MeshPhysicalMaterial({ map: retTex, roughness: .5, clearcoat: .3, side: THREE.DoubleSide })));

  // ---------- iris (blue-grey fibres, amber collarette), pupil
  const irisTex = tex(1024, 1024, (g, w) => { const c = w / 2;
    g.fillStyle = '#2d3a48'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 9000; i++) { const a = R() * Math.PI * 2, r0 = c * (.3 + R() * .62), l = c * (.04 + R() * .14), k = (r0 / c - .3) / .62;
      const amber = k < .25 && R() < .8; g.strokeStyle = amber ? `hsla(${28 + R() * 12},70%,${48 + R() * 16}%,.75)` : `hsla(${205 + R() * 15},${18 + R() * 20}%,${55 + R() * 22 - k * 18}%,.6)`;
      g.lineWidth = .8 + R() * 1.4; g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * (r0 + l), c + Math.sin(a) * (r0 + l)); g.stroke(); }
    const lim = g.createRadialGradient(c, c, c * .82, c, c, c); lim.addColorStop(0, 'rgba(30,40,55,0)'); lim.addColorStop(1, 'rgba(22,30,42,.95)'); g.fillStyle = lim; g.fillRect(0, 0, w, w);
    g.fillStyle = '#07080a'; g.beginPath(); g.arc(c, c, c * .3, 0, 7); g.fill(); });
  const iris = new THREE.Mesh(new THREE.CircleGeometry(.44, 96), new THREE.MeshPhysicalMaterial({ map: irisTex, roughness: .45, clearcoat: .4 }));
  add('iris', iris, new THREE.Vector3(0, 0, .885));

  // ---------- cornea: clear dome over the iris
  const corG = new THREE.SphereGeometry(.56, 96, 48, 0, Math.PI * 2, 0, .82); corG.rotateX(Math.PI / 2);
  add('cornea', new THREE.Mesh(corG, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: .15, roughness: .02, ior: 1.37, clearcoat: 1, transparent: true, opacity: .55 })), new THREE.Vector3(0, 0, .5));

  // ---------- lens
  const lensG = new THREE.LatheGeometry(Array.from({ length: 33 }, (_, i) => { const t = i / 32 * Math.PI; return new THREE.Vector2(Math.sin(t) * .32, -Math.cos(t) * .13); }), 96); lensG.rotateX(Math.PI / 2);
  add('lens', new THREE.Mesh(lensG, new THREE.MeshPhysicalMaterial({ color: 0xfff3e2, transmission: .95, thickness: .5, roughness: .05, ior: 1.42, clearcoat: 1 })), new THREE.Vector3(0, 0, .7));

  // ---------- optic nerve
  const nerve = new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .9, 48), new THREE.MeshPhysicalMaterial({ color: 0xf0d9b8, roughness: .55, sheen: .5 }));
  nerve.rotation.x = Math.PI / 2; add('nerve', nerve, new THREE.Vector3(.08, -.05, -1.3));

  // ---------- extraocular muscles: domed bands from the back to tendons near the iris
  const muscleTex = tex(1024, 128, (g, w, h) => {
    const lg = g.createLinearGradient(0, 0, w, 0); lg.addColorStop(0, '#b8322a'); lg.addColorStop(.62, '#d9493b'); lg.addColorStop(.74, '#e7a993'); lg.addColorStop(.82, '#f3dccd'); lg.addColorStop(1, '#f6e6da');
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const y = R() * h; g.strokeStyle = `rgba(255,${190 + R() * 50},${170 + R() * 40},${.12 + R() * .18})`; g.lineWidth = .6 + R() * 1.2; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (R() - .5) * 8, w * .5, y + (R() - .5) * 8, w * .74, y + (R() - .5) * 6); g.stroke(); }
  });
  const muscleM = new THREE.MeshPhysicalMaterial({ map: muscleTex, roughness: .42, clearcoat: .55, clearcoatRoughness: .25, sheen: .4, side: THREE.DoubleSide });
  function band(phi, t0, t1, wid, hgt) {
    const NU = 64, NV = 16, pos = [], uv = [], idx = [];
    for (let i = 0; i <= NU; i++) { const u = i / NU, th = mix(t0, t1, u);
      const w = wid * (Math.sin(Math.PI * Math.pow(u, .7)) * .75 + .25) * (u > .8 ? 1 - (u - .8) * 1.2 : 1);
      const hh = hgt * (u > .78 ? mix(1, .25, (u - .78) / .22) : 1) * (u < .08 ? u / .08 : 1);
      for (let j = 0; j <= NV; j++) { const v = j / NV, a = v * Math.PI, s = Math.cos(a);
        const dphi = s * w / Math.max(.2, Math.sin(th));
        const p = sph(th, phi + dphi, 1.004 + Math.sin(a) * hh); pos.push(p.x, p.y, p.z); uv.push(1 - u, v); } }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const muscles = new THREE.Group(); eye.add(muscles); parts.muscles = muscles;
  const MN = 11;
  for (let i = 0; i < MN; i++) {
    const phi = i / MN * Math.PI * 2 + (R() - .5) * .15;
    const t1 = .78 + R() * .22, t0 = 2.55 + R() * .25;
    const m = new THREE.Mesh(band(phi, t0, t1, .13 + R() * .05, .06 + R() * .025), muscleM);
    const out = sph((t0 + t1) / 2, phi).normalize();
    m.userData = { home: new THREE.Vector3(), out, order: i / MN, spin: (R() - .5) * .6 };
    muscles.add(m);
  }
  // ---------- vessels: blue veins + red arteries meandering between muscles, with twigs near the front
  const vessels = new THREE.Group(); eye.add(vessels); parts.vessels = vessels;
  const veinM = new THREE.MeshPhysicalMaterial({ color: 0x2d5fd0, roughness: .3, clearcoat: .8 });
  const artM = new THREE.MeshPhysicalMaterial({ color: 0xc8302c, roughness: .3, clearcoat: .8 });
  function vesselPath(phi, t0, t1, wob, r) { const pts = []; for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push(sph(mix(t0, t1, u), phi + Math.sin(u * 7 + phi * 3) * wob, r)); } return new THREE.CatmullRomCurve3(pts); }
  for (let i = 0; i < MN; i++) {
    const phi = (i + .5) / MN * Math.PI * 2;
    const isVein = i % 3 !== 1, t1 = .95 + R() * .3;
    const curve = vesselPath(phi, 2.7, t1, .08, 1.035);
    const v = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, isVein ? .022 : .014, 10, false), isVein ? veinM : artM);
    const grp = new THREE.Group(); grp.add(v);
    for (let k = 0; k < 2; k++) { const u = .7 + k * .12, p0 = curve.getPoint(u); const th = Math.acos(p0.z / p0.length()), ph = Math.atan2(p0.y, p0.x);
      const twig = new THREE.CatmullRomCurve3([p0, sph(th - .12, ph + (k ? .1 : -.1), 1.03), sph(th - .22, ph + (k ? .18 : -.2), 1.025)]);
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(twig, 24, isVein ? .011 : .008, 8, false), isVein ? veinM : artM)); }
    grp.userData = { out: sph(1.9, phi).normalize(), order: i / MN };
    vessels.add(grp);
  }
  const nerveM = parts.nerve.material;
  return { eye, parts, mats: { scleraM, muscleM, veinM, artM, nerveM } };
}

// Swap the code-built sclera, muscles, vessels and nerve for the smooth Blender meshes (models/eye.glb).
export function upgradeEye(E, gltf) {
  const { parts, mats } = E;
  mats.scleraM.side = THREE.FrontSide; mats.muscleM.side = THREE.FrontSide; mats.scleraM.needsUpdate = mats.muscleM.needsUpdate = true;
  const byName = {}; gltf.scene.traverse((o) => { if (o.isMesh) byName[o.name] = o; });
  const swap = (name, mat) => { const src = byName[name]; if (!src) return;
    const old = parts[name]; old.geometry.dispose(); old.geometry = src.geometry; old.material = mat; };
  ['scleraFront', 'scleraBackL', 'scleraBackR'].forEach(n => swap(n, mats.scleraM));
  swap('nerve', mats.nerveM); parts.nerve.rotation.set(0, 0, 0); parts.nerve.position.set(0, 0, 0); parts.nerve.userData.home = new THREE.Vector3(0, 0, -.22);
  // muscles: rebuild the group from the GLB, keeping the peel data
  const mg = parts.muscles; mg.clear();
  Object.keys(byName).filter(n => /^muscle_\d+$/.test(n)).sort((a, b) => +a.split('_')[1] - +b.split('_')[1]).forEach((n, i, arr) => {
    const g = byName[n].geometry; g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mats.muscleM);
    m.userData = { home: new THREE.Vector3(), out: g.boundingSphere.center.clone().normalize(), order: i / arr.length, spin: (Math.sin(i * 12.9) * .5) * .6 };
    mg.add(m); });
  const vg = parts.vessels; vg.clear();
  Object.keys(byName).filter(n => /^vessel_\d+$/.test(n)).sort((a, b) => +a.split('_')[1] - +b.split('_')[1]).forEach((n, i, arr) => {
    const src = byName[n], g = src.geometry; g.computeBoundingSphere();
    const isVein = (+n.split('_')[1]) % 3 !== 1;
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(g, isVein ? mats.veinM : mats.artM));
    grp.userData = { out: g.boundingSphere.center.clone().normalize(), order: i / arr.length }; vg.add(grp); });
  E.upgraded = true;
}

// p: 0 hero (front view, gazing) → 1 turned three-quarter → 2 muscles peeled → 3 opened into layers
export function poseEye(E, p, t, gaze = { x: 0, y: 0 }) {
  const { eye, parts } = E;
  const turn = ease(span(p, 0, 1)), peel = span(p, 1, 2), open = ease(span(p, 2, 3));
  // gaze follows the cursor in the hero, then hands over to the scripted turn
  const gx = gaze.x * .45 * (1 - turn), gy = gaze.y * .3 * (1 - turn);
  eye.rotation.y = mix(.55, -1.05, turn) + gx + Math.sin(t * .4) * .03;
  eye.rotation.x = -gy + mix(-.12, .16, turn) + Math.sin(t * .33) * .02;
  eye.rotation.z = turn * .05;
  eye.position.y = Math.sin(t * .6) * .05 * (1 - open);
  eye.position.x = open * .45;
  // muscles + vessels lift off one by one and drift outward
  parts.muscles.children.forEach((m) => { const e = ease((peel * 1.5 - m.userData.order * .5)); const d = e * (.42 + m.userData.order * .18) + open * .25;
    const bob = Math.sin(t * .9 + m.userData.order * 9) * .035 * e;
    m.position.copy(m.userData.out).multiplyScalar(d + bob); m.rotation.set(e * m.userData.spin + bob, e * m.userData.spin * .6, bob * .5); });
  parts.vessels.children.forEach((v) => { const e = ease((peel * 1.5 - v.userData.order * .5 - .05)); v.position.copy(v.userData.out).multiplyScalar(e * .7 + open * .2 + Math.sin(t * .8 + v.userData.order * 7) * .03 * e); });
  // the eye opens: front structures forward, back shell opens like a clam, retina and nerve back
  const fwd = (name, z) => parts[name].position.set(0, 0, parts[name].userData.home.z + z * open);
  fwd('cornea', 1.35); fwd('iris', .9); fwd('lens', .55); fwd('scleraFront', .3);
  if (E.upgraded) { parts.scleraBackL.position.set(-open * .42, 0, -open * .12); parts.scleraBackR.position.set(open * .42, 0, -open * .12); }
  else { parts.scleraBackL.rotation.y = -open * .55; parts.scleraBackL.position.x = -open * .35; parts.scleraBackR.rotation.y = open * .55; parts.scleraBackR.position.x = open * .35; }
  parts.retina.position.set(0, 0, -open * .35);
  parts.nerve.position.set(parts.nerve.userData.home.x, parts.nerve.userData.home.y, parts.nerve.userData.home.z - open * .6);
  return { turn, peel, open };
}
