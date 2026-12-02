// Nutrient iris for the footer CTA: thousands of small beads (marigold = lutein, bilberry = anthocyanins,
// pearl = omega-3) drift in scattered and gather into an iris as the section scrolls in: dark pupil,
// bilberry collar, marigold iris with radial flecks, darker rim. It keeps flowing clockwise, the surface
// ripples, and the pupil narrows as the eye "focuses" (gathers).
// Motion borrowed from Hematogenix's particle loop; the form and colours are Oclea's own.
import * as THREE from './three.module.js';

export function createIris(n = 12000) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const mat = new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: .8, clearcoatRoughness: .18, sheen: .4, envMapIntensity: 1.15 });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(R() * a.length)];
  const PUPIL = ['#1B1440', '#241A55', '#15102F'];
  const COLLAR = ['#4B3BB5', '#5B49C8', '#6B5BD6'];
  const IRIS = ['#E8650C', '#FF8A1F', '#FFB044', '#F07A1A', '#FFC266'];
  const RIM = ['#B44A08', '#3A2C8F', '#C9520A'];
  const PEARL = '#FFF4E8';
  const P = [], col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const th = R() * Math.PI * 2;
    // radius: 14% pupil, the rest spread over the iris band
    const pupil = R() < .14;
    const r = pupil ? Math.sqrt(R()) * .58 : .6 + Math.pow(R(), .9) * 1.42;
    let c;
    if (pupil) c = pick(PUPIL);
    else if (R() < .05) c = PEARL;                                  // omega-3 glints
    else if (r < .88) c = pick(COLLAR);                              // collarette
    else if (r > 1.82) c = pick(RIM);                                // limbal rim
    else c = Math.sin(th * 46 + r * 3) > .82 ? pick(COLLAR) : pick(IRIS); // radial bilberry flecks
    col.set(c); mesh.setColorAt(i, col);
    P.push({ th, r, z: (R() - .5) * (pupil ? .06 : .16), pupil, s: .014 + R() * .022,
      sx: (R() - .5) * 10, sy: (R() - .5) * 7, sz: (R() - .5) * 5, lag: R() * .4, spd: .7 + R() * .6 });
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  // g: 0 scattered → 1 gathered; t: seconds
  function update(t, g) {
    const focus = Math.min(1, Math.max(0, (g - .6) / .4)); // pupil narrows over the last part of the gather
    for (let i = 0; i < n; i++) {
      const a = P[i];
      let e = Math.min(1, Math.max(0, (g - a.lag) / .6)); e = e * e * (3 - 2 * e);
      const th = a.th - t * .05 * a.spd - (1 - e) * 1.4;
      let r = a.r;
      if (a.pupil) r *= 1.25 - .3 * focus; else r = .6 * (1.2 - .25 * focus) + (r - .6) * (1 - .06 * (1 - focus));
      r *= 1 + .035 * Math.sin(5 * th - t * .6);
      const z = a.z + .1 * Math.sin(3 * th + t * .7 + r * 2) * (a.pupil ? 0 : 1) - (a.pupil ? .05 : 0);
      const rx = r * Math.cos(th), ry = r * Math.sin(th);
      p.set(a.sx + (rx - a.sx) * e, a.sy + (ry - a.sy) * e, a.sz + (z - a.sz) * e);
      const s = a.s * (.5 + .5 * e);
      sc.set(s, s, s); m.compose(p, q, sc); mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return { mesh, update };
}
