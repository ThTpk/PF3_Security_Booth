// ป้อมยาม หลังคา เสา ไม้กั้น กล้อง ราวสะพาน เสาไฟ ต้นไม้ และของประกอบฉาก
import * as THREE from 'three';
import * as T from './textures.js';
import { K, roadH, islandPath, noise } from './ground.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...o });
const mat = {
  steel: std(0x3b4046, { roughness: .5, metalness: .35 }), pipe: std(0x17191b, { roughness: .45 }),
  conc: std(0xffffff, { map: T.concrete(0), roughness: .95 }), white: std(0xe9e7df), cream: std(0xd8d2c2), panel: std(0xcfcabd, { roughness: .55 }),
  roof: std(0xb9ad98, { roughness: .6 }), glass: std(0xa9d6cc, { transparent: true, opacity: .32, roughness: .08, metalness: .1, side: 2, depthWrite: false }),
  tile: std(0xffffff, { map: T.tileWall() }), alu: std(0xe4e6e4, { roughness: .4 }), red: std(0xc3202a), yellow: std(0xf0a81c), black: std(0x17181a),
  orange: std(0xe2512c), hedge: std(0xffffff, { map: T.foliage(), roughness: 1 }), rail: std(0x3d444c, { roughness: .5 }),
  bark: std(0x5a4a3b, { roughness: 1 }), rubber: std(0x141414, { roughness: .9 }), wood: std(0x7a7466, { roughness: 1 }),
};
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const cyl = (r0, r1, h, m, x = 0, y = 0, z = 0, n = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m); o.position.set(x, y, z); o.castShadow = true; return o; };
function rod(a, b, r, m, n = 8) { const o = cyl(r, r, a.distanceTo(b), m, 0, 0, 0, n); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return o; }
const grp = (...c) => { const g = new THREE.Group(); c.flat().forEach((o) => g.add(o)); return g; };

// เปลือกผิวระหว่างวงแปดเหลี่ยม (สี่เหลี่ยมตัดมุม) สองวง
const ring = (hx, hz, c, y) => [[hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c], [-hx + c, -hz], [hx - c, -hz], [hx, -hz + c]].map(([x, z]) => V(x, y, z));
function loft(rings, m) {
  const pos = [];
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 8; i++) {
    const a = rings[r][i], b = rings[r][(i + 1) % 8], c = rings[r + 1][i], d = rings[r + 1][(i + 1) % 8];
    for (const p of [a, c, b, b, c, d]) pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const mm = m.clone(); mm.side = 2; const o = new THREE.Mesh(g, mm); o.castShadow = o.receiveShadow = true; return o;
}

export function buildStructures(ground) {
  const root = new THREE.Group(), lifts = [], lights = [], emissive = [], gy = (x, z) => ground.sample(x, z)?.y ?? 0;
  const parts = {};
  // วางของบนพื้น แล้วจำระดับพื้นไว้ใช้ตอนขยายสเกลความสูง
  const put = (o, x, z, y = gy(x, z), parent = root) => { o.position.set(x, y, z); lifts.push([o, y]); parent.add(o); return o; };
  const glowTex = T.glow();
  const glowAt = (parent, x, y, z, s, color = 0xffffff) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(x, y, z); sp.scale.setScalar(s); parent.add(sp); lights.push({ sprite: sp }); return sp;
  };
  const lampMat = (c) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: c, emissiveIntensity: 0 }); emissive.push(m); return m; };
  const point = (parent, x, y, z, color, power, dist) => { const l = new THREE.PointLight(color, 0, dist, 1.7); l.position.set(x, y, z); parent.add(l); lights.push({ light: l, power }); return l; };

  // ================= 1. ป้อม =================
  const booth = new THREE.Group(); parts.booth = booth;
  const bx = 1.15, BZ = -2.7, HB = 1.8; // ลึก 3.6 ม. ตามสแกน
  booth.add(box(2.3, .16, 3.5, mat.conc, 0, .02, 0));
  // มุมผนังทึบสี่มุม ด้านข้างเป็นช่องประตู
  for (const sx of [1, -1]) for (const sz of [1, -1]) booth.add(box(.14, 2.15, .85, mat.panel, sx * bx, 1.15, sz * .97));
  const bay = (s) => { // ช่องหน้าต่างยื่น หน้า/หลัง
    const g = new THREE.Group(), z0 = 1.38, z1 = HB, w0 = 1.12, w1 = .86;
    const shape = (e) => { const q = new THREE.Shape(); q.moveTo(-w0 - e, -z0); q.lineTo(w0 + e, -z0); q.lineTo(w1 + e, -z1 - e); q.lineTo(-w1 - e, -z1 - e); q.closePath(); return q; };
    const slab = (e, y, h, m) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(e), { depth: h, bevelEnabled: false }), m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); };
    const tm = mat.tile.clone(); tm.map = mat.tile.map.clone(); tm.map.repeat.set(1.1, 1.1); slab(0, .08, .82, tm); slab(.07, .9, .06, mat.alu); slab(.02, 2.02, .2, mat.white);
    const pane = (a, b, n) => { // แผงกระจก + วงกบ
      const l = a.distanceTo(b), p = new THREE.Group(); p.position.copy(a).add(b).multiplyScalar(.5); p.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      p.add(box(l, 1.04, .012, mat.glass, 0, 1.49)); p.children[0].castShadow = false;
      for (let i = 0; i <= n; i++) p.add(box(.045, 1.06, .05, mat.alu, -l / 2 + l * i / n, 1.49));
      p.add(box(l, .045, .05, mat.alu, 0, .98), box(l, .045, .05, mat.alu, 0, 2)); g.add(p);
    };
    pane(V(-w1, 0, z1), V(w1, 0, z1), 3); pane(V(w1, 0, z1), V(w0, 0, z0), 1); pane(V(-w1, 0, z1), V(-w0, 0, z0), 1);
    if (s < 0) g.rotation.y = Math.PI; booth.add(g);
  };
  bay(1); bay(-1);
  // ผนังบนผายออก + บานเกล็ดเอียงสี่ด้าน
  const lo = [1.2, 1.82], hi = [1.5, 2.12], y0 = 2.18, y1 = 3.16;
  booth.add(loft([ring(lo[0], lo[1], .3, y0), ring(hi[0], hi[1], .42, y1)], mat.panel));
  for (const [ry, d0, d1, w0, w1] of [[0, lo[1], hi[1], 1.5, 1.8], [Math.PI, lo[1], hi[1], 1.5, 1.8], [Math.PI / 2, lo[0], hi[0], 1.7, 2.1], [-Math.PI / 2, lo[0], hi[0], 1.7, 2.1]]) {
    const g = new THREE.Group(); g.rotation.y = ry; const tilt = Math.atan2(d1 - d0, y1 - y0), a = new THREE.Group(); a.position.set(0, y0, d0 + .015); a.rotation.x = tilt; g.add(a);
    const H = Math.hypot(d1 - d0, y1 - y0);
    a.add(box((w0 + w1) / 2, H - .22, .01, mat.black, 0, H / 2, .004));
    for (let i = 0; i < 9; i++) { const y = .16 + i * (H - .3) / 8.4, s = box(w0 + (w1 - w0) * y / H, .075, .05, mat.white, 0, y, .03); s.rotation.x = -.5; a.add(s); }
    for (const x of [-1, 0, 1]) { const f = box(.06, H - .12, .07, mat.white, x * (w0 + w1) / 4, H / 2, .035); f.rotation.z = -x * (w1 - w0) / 2 / H; a.add(f); }
    for (const [y, w] of [[.1, w0], [H - .08, w1]]) a.add(box(w + .06, .06, .07, mat.white, 0, y, .035));
    booth.add(g);
  }
  // ชายคาหนา + หลังคาทรงปั้นหยาตัดมุม
  const e = [1.85, 2.4];
  booth.add(loft([ring(hi[0] - .1, hi[1] - .1, .4, 3.12), ring(e[0] - .1, e[1] - .1, .56, 3.2), ring(e[0], e[1], .6, 3.28), ring(e[0] - .03, e[1] - .03, .6, 3.4)], mat.white));
  const rr0 = ring(e[0] - .03, e[1] - .03, .6, 3.4), rr1 = ring(.05, .4, .04, 4.62); booth.add(loft([rr0, rr1], mat.roof));
  rr0.forEach((p, i) => booth.add(rod(p.clone().add(V(0, .012, 0)), rr1[i].clone().add(V(0, .012, 0)), .014, mat.cream, 5)));
  for (const t of [.35, .68]) { const r = rr0.map((p, i) => p.clone().lerp(rr1[i], t).add(V(0, .006, 0))); r.forEach((p, i) => booth.add(rod(p, r[(i + 1) % 8], .008, mat.cream, 4))); }
  // ประตูสองข้าง (ข้างซ้ายเปิดให้ รปภ. ประจำฝั่งขาเข้า)
  const door = grp(box(.04, 1.95, .8, mat.alu, 0, 1.06, 0), box(.05, 1.5, .6, mat.glass, 0, 1.2, 0)); door.position.set(bx, 0, 0); booth.add(door);
  const dl = grp(box(.04, 1.95, .8, mat.alu, 0, 1.06, .4), box(.05, 1.5, .6, mat.glass, 0, 1.2, .4)); dl.position.set(-bx, 0, -.4); dl.rotation.y = -1.9; booth.add(dl);
  // ภายใน: เคาน์เตอร์ ถังน้ำ เก้าอี้
  booth.add(box(1.9, .05, .5, mat.wood, 0, .95, 1.1), box(.3, .9, .3, mat.white, -.75, .55, -.85), cyl(.13, .13, .36, std(0x3d7fd6, { transparent: true, opacity: .7 }), -.75, 1.2, -.85), box(.45, .07, .45, mat.black, .1, .55, .3), box(.45, .5, .06, mat.black, .1, .85, .08), box(.5, .32, .03, mat.black, .35, 1.16, 1.05));
  booth.add(box(.16, .62, .5, mat.red, -bx - .12, 1.45, .82), box(.02, .34, .3, mat.glass, -bx - .21, 1.45, .82));
  for (const [x, z] of [[-1.22, 1.12], [1.22, 1.12], [-1.22, -1.12], [1.22, -1.12]]) booth.add(cyl(.05, .05, .2, mat.alu, x, 1.85, z), cyl(.11, .11, .02, mat.alu, x, 1.97, z));
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.75, .52, .05), [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? std(0xffffff, { map: T.sign(1024, 304, (g, w, h) => {
    g.fillStyle = '#1c2fa3'; g.fillRect(0, 0, w, h); g.strokeStyle = '#dfe5ff'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 108px Anuphan, Tahoma, sans-serif'; g.fillText('นิติบุคคลหมู่บ้านจัดสรร', w / 2, h / 2 + 6, w - 80);
  }) }) : std(0x1c2fa3)));
  board.position.set(0, 2.32, HB + .2); board.rotation.x = .1; booth.add(board);
  put(booth, 0, BZ); booth.position.y -= .02; lifts.at(-1)[1] -= .02;
  point(booth, 0, 1.9, 0, 0xfff1d8, 5, 6);
  // ขั้นบันไดประตู ทาแดง–ขาว
  for (const m of [1, -1]) put(grp(box(.4, .1, .9, mat.conc, 0, .05, 0)), m * 2.08, BZ);

  // ================= พุ่มไม้ กระสอบทราย ไฟประดับ =================
  const garden = new THREE.Group(); root.add(garden);
  const hedge = (zf, zb, bf, bb) => {
    const path = islandPath(1.72, zf, zb, bf, bb), sh = new THREE.Shape(); path.forEach((p, i) => i ? sh.lineTo(p.x, -p.z) : sh.moveTo(p.x, -p.z));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .56, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, curveSegments: 4 }); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat.hedge); m.castShadow = m.receiveShadow = true; const g = grp(m);
    const n = 2600, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(.17, .17), leafMat, n), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), cz = (zf + zb) / 2, hz = (zf - zb) / 2;
    for (let i = 0; i < n; i++) {
      let x, y, z; if (i % 2) { x = T.rr(-1.6, 1.6); z = T.rr(-hz, hz) * .97; const w = z + cz, v = w > zf - bf ? (w - zf + bf) / bf : w < zb + bb ? (zb + bb - w) / bb : 0; x *= Math.sqrt(Math.max(0, 1 - v * v)); y = .67; z += cz; }
      else { const p = path[(T.rnd() * path.length) | 0]; x = p.x - p.nx * .07; z = p.z - p.nz * .07; y = T.rr(.02, .66); }
      q.setFromEuler(new THREE.Euler(T.rr(-1.2, 1.2), T.rr(0, 6), T.rr(-1, 1))); im.setMatrixAt(i, M4.compose(V(x, y, z), q, V(1, 1, 1).multiplyScalar(T.rr(.7, 1.3))));
    }
    g.add(im); put(g, 0, 0, gy(0, cz), garden);
    const cols = [0xff3b30, 0x3a5bff, 0x2bd45a, 0xffc22e, 0xd63bff], per = cols.map((c) => lampMat(c));
    path.forEach((p, i) => { if (i % 2) return; const c = i / 2 % 5 | 0, b = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 5), per[c]); b.position.set(p.x - p.nx * .13, .42 + .09 * Math.sin(i * .9), p.z - p.nz * .13); g.add(b); if (i % 4 === 0) glowAt(g, b.position.x - p.nx * .03, b.position.y, b.position.z - p.nz * .03, .26, cols[c]); });
  };
  const leafMat = new THREE.MeshStandardMaterial({ map: T.leafCard(), alphaTest: .4, side: 2, roughness: .9 });
  hedge(1.36, -.72, 1.6, .3); hedge(-4.68, -5.92, .1, 1.1);
  const bagGeo = new THREE.SphereGeometry(1, 12, 8); { const p = bagGeo.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v, k) => Math.sign(v) * Math.abs(v) ** k; p.setXYZ(i, f(p.getX(i), .55) * .29, f(p.getY(i), .75) * .085, f(p.getZ(i), .6) * .16); } bagGeo.computeVertexNormals(); }
  const bags = ground.isl.filter((p) => p.z > -.8), bagG = new THREE.Group(), bm = [0xb9bfae, 0xcfcbb8, 0xa9b1a4, 0xc4b27a].map((c) => std(c, { roughness: .9 }));
  const total = bags.length;
  for (const [out, l] of [[.5, 0], [.46, 1], [.2, 0], [.18, 1], [.15, 2]]) for (let i = 0, last = -9; i < total; i++) { // กระสอบวางบนถนนรอบหัวเกาะ เว้นรอบเสา
    const p = bags[i]; if (i && Math.abs(p.s - last) < .34) continue; if (out > .4 && p.z < .3) continue; last = p.s; const o = out, x = p.x - p.nx * o, z = p.z - p.nz * o;
    if (Math.abs(x - (x < 0 ? -1.22 : 1.01)) < .32 && Math.abs(z - 1.45) < .24) continue;
    const b = new THREE.Mesh(bagGeo, bm[(T.rnd() * 4) | 0]); b.position.set(x, roadH(x, z) + .085 + l * .15, z); b.rotation.set(T.rr(-.1, .1), Math.atan2(p.nx, p.nz) + T.rr(-.15, .15), T.rr(-.06, .06)); b.castShadow = b.receiveShadow = true; bagG.add(b);
  }
  lifts.push([bagG, .1]); garden.add(bagG);

  // ================= 5. หลังคาเหล็ก + เสา + ฐานปูน =================
  const canopy = new THREE.Group(); parts.canopy = canopy; root.add(canopy);
  const roofG = new THREE.Group(); parts.roof = roofG; canopy.add(roofG);
  const ZF = 1.45, ZB = -5.95, SL = .048, top = (z) => 5.69 + (z - ZB) * SL; // ขนาดและตำแหน่งเสาวัดจากสแกน // ลาดลงด้านในหมู่บ้าน
  const base = .16, zE = [ZF + .685, ZB - .15], xE = 9.6;
  const cols = [];
  for (const m of [1, -1]) cols.push(...(m > 0 ? [[7.63, 1.52, 'c'], [1.01, ZF, 'm'], [1.15, ZB, 'm', 1], [7.38, -5.68, 'c', 1]] : [[-7.62, 1.35, 'c'], [-1.22, ZF, 'm'], [-1.07, ZB, 'm', 1], [-6.7, -5.8, 'c', 1]])); // เทียบรูปถ่าย: ทุกต้นตั้งบนผิวถนน เสามุมชิดขอบทาง เสากลางชิดนอกขอบเกาะ
  for (const [x, z, kind, back] of cols) {
    const y = roadH(x, z), h = top(z) + base - y - .1, g = new THREE.Group(), fh = kind === 'c' ? .14 : .2;
    // ฐานปูนยื่นพ้นพื้น + แผ่นเพลท + น็อต
    g.add(box(kind === 'c' ? .5 : .42, fh + .3, kind === 'c' ? .78 : .42, mat.conc, kind === 'c' ? Math.sign(x) * .04 : 0, fh / 2 - .15, 0));
    g.add(box(.26, .015, kind === 'c' ? .62 : .3, mat.steel, 0, fh + .008, 0));
    for (const a of [1, -1]) for (const b of [1, -1]) g.add(cyl(.013, .013, .05, mat.alu, a * .1, fh + .03, b * (kind === 'c' ? .27 : .12), 6));
    if (kind === 'c') for (const dz of [-.21, 0, .21]) g.add(box(.15, h - fh, .1, mat.steel, 0, fh + (h - fh) / 2, dz)); // เสามุม: เหล็กกล่องสามท่อนเรียงกัน
    else g.add(box(.15, h - fh, .2, mat.steel, 0, fh + (h - fh) / 2, 0));
    if (back) { const px = kind === 'c' ? 0 : .17 * Math.sign(x), pz = kind === 'c' ? -.36 : -.1; g.add(cyl(.05, .05, h - fh - .3, mat.pipe, px, (h + fh) / 2 + .1, pz, 10), rod(V(px, h - .05, pz), V(px, h + .1, -.45), .05, mat.pipe), rod(V(px, fh + .12, pz), V(px, fh + .02, pz - .16), .055, mat.pipe)); }
    put(g, x, z, y, canopy);
  }
  const Y = (z) => top(z) + base, sl = Math.atan(SL);
  for (const z of [ZF, ZB]) for (const d of [-.09, .09]) roofG.add(box(2 * xE - .1, .2, .07, mat.steel, 0, Y(z), z + d));
  const rl = (zE[0] - zE[1]) / Math.cos(sl), zc = (zE[0] + zE[1]) / 2;
  for (let i = 0; i <= 16; i++) { const o = box(.06, .14, rl, mat.steel, -xE + i * 2 * xE / 16, Y(zc) + .17, zc); o.rotation.x = -sl; roofG.add(o); }
  for (let i = 0; i <= 9; i++) { const z = zE[1] + (zE[0] - zE[1]) * i / 9; roofG.add(box(2 * xE, .07, .05, mat.steel, 0, Y(z) + .275, z)); }
  const under = T.corrugated(); under.repeat.set(1, 10); const over = std(0x4a4f55, { metalness: .3, roughness: .5 });
  const underM = std(0xffffff, { map: under, roughness: .6, emissive: 0xffffff, emissiveMap: under }); underM.userData.glow = [.2, .34]; emissive.push(underM);
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(2 * xE + .1, .03, rl + .06), [over, over, over, underM, over, over]); sheet.position.set(0, Y(zc) + .33, zc); sheet.rotation.x = -sl; sheet.castShadow = sheet.receiveShadow = true; roofG.add(sheet);
  roofG.add(box(2 * xE + .14, .26, .05, mat.steel, 0, Y(zE[0]) + .23, zE[0] + .04), box(2 * xE + .1, .2, .2, mat.pipe, 0, Y(zE[1]) + .2, zE[1] - .1)); // ปิดชายหน้า / รางน้ำหลัง
  for (const m of [1, -1]) {
    const s = box(.05, .26, rl, mat.steel, m * (xE + .03), Y(zc) + .22, zc); s.rotation.x = -sl; roofG.add(s);
    const lm = lampMat(0xffffff); roofG.add(box(.34, .06, .22, lm, m * 4.4, Y(-2) + .08, -2)); glowAt(roofG, m * 4.4, Y(-2), -2, 1.9);
    const l = new THREE.SpotLight(0xf3f7ff, 0, 24, 1.25, .6, 1.4); l.position.set(m * 4.4, Y(-2) - .05, -2); l.target.position.set(m * 4.2, 0, -1.9); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .03; root.add(l, l.target); lights.push({ light: l, power: 150 });
    for (const z of [.2, -4.6]) for (const x of [2.4, 6.3]) roofG.add(box(.17, .26, .17, mat.black, m * x, Y(z) + .02, z));
  }

  // ================= 3. ไม้กั้น + กล้องอ่านป้ายทะเบียน =================
  const arms = []; parts.barriers = [];
  const armTex = T.stripes('#d3222b', '#f4f2ec', 9);
  for (const m of [1, -1]) {
    const g = new THREE.Group();
    g.add(box(.5, .1, .5, mat.conc, 0, .05, 0), box(.36, .92, .3, mat.white, 0, .56, 0), box(.37, .34, .31, mat.yellow, 0, .85, 0), box(.02, .26, .2, mat.white, m * .19, .45, 0));
    const a = new THREE.Group(); a.position.set(0, .93, .2);
    const bar = box(3.5, .09, .045, std(0xffffff, { map: armTex }), 1.85, 0, 0); a.add(bar, cyl(.08, .08, .08, mat.black), box(.35, .13, .06, mat.black, -.1, 0, 0)); a.children[1].rotation.x = Math.PI / 2;
    if (m < 0) { const f = new THREE.Group(); f.rotation.y = Math.PI; a.position.z = -.2; f.add(a); g.add(f); } else g.add(a);
    arms.push(a); put(g, m * 2.22, m > 0 ? -1.9 : -3.5); parts.barriers.push(g);
  }
  const lpr = (x, z, ry) => {
    const g = new THREE.Group(); g.rotation.y = ry; // ry=0 หันไปทาง +z
    g.add(cyl(.13, .17, .05, mat.steel, 0, .025, 0, 4));
    for (let i = 0; i < 8; i++) g.add(cyl(.045, .045, .15, i % 2 ? mat.yellow : mat.black, 0, .12 + i * .15, 0));
    g.add(box(.05, .06, .22, mat.black, 0, 1.28, .04));
    const h = new THREE.Group(); h.position.set(0, 1.4, .05); h.rotation.x = .3;
    h.add(box(.15, .13, .5, mat.white), box(.19, .02, .6, mat.white, 0, .075, .04), box(.12, .1, .01, mat.black, 0, 0, .255), cyl(.035, .035, .02, std(0x223a66, { roughness: .1, metalness: .4 }), 0, 0, .262)); h.children[3].rotation.x = Math.PI / 2;
    const lab = T.sign(256, 80, (c, w, H) => { c.fillStyle = '#e9e7df'; c.fillRect(0, 0, w, H); c.fillStyle = '#333'; c.font = '700 54px Arial'; c.textAlign = 'center'; c.fillText('LPR', w / 2, 60); });
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.22, .07), std(0xffffff, { map: lab })); p.position.set(s * .077, 0, 0); p.rotation.y = s * Math.PI / 2; h.add(p); }
    g.add(h); const lm = lampMat(0xffffff); g.add(box(.17, .13, .05, mat.black, 0, .62, .08), box(.14, .1, .02, lm, 0, .62, .11)); glowAt(g, 0, .62, .2, .9);
    put(g, x, z); return g;
  };
  parts.lpr = [lpr(-2.5, -.6, -.35), lpr(2.5, -.6, .35), lpr(-2.5, -5.2, Math.PI + .35), lpr(2.4, -6.5, Math.PI - .35)];
  point(root, -3.1, .75, .5, 0xffffff, 5, 7); point(root, 3, .75, -7.3, 0xffffff, 5, 7);
  { // ป้ายไฟ LED หลังไม้กั้นขาออก
    const s = T.sign(256, 96, (c, w, h) => { c.fillStyle = '#140404'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff4a35'; c.font = '700 58px monospace'; c.textAlign = 'center'; c.fillText('LPR OK', w / 2, 68); });
    const m = new THREE.MeshBasicMaterial({ map: s }), d = new THREE.Mesh(new THREE.PlaneGeometry(.52, .2), m); d.position.set(0, 1.35, .06); d.rotation.y = Math.PI; d.position.z = -.06;
    put(grp(cyl(.025, .025, 1.3, mat.steel, 0, .65, 0), box(.56, .24, .1, mat.black, 0, 1.35, 0), d), 2.3, -1.2);
  }

  // ================= ราวสะพานข้ามคู =================
  const rail = new THREE.Group(); parts.rail = rail; root.add(rail);
  for (const m of [1, -1]) {
    const X = m * 9.68, zs = m > 0 ? [2.4, -.95, -4.3] : [3.3, -.2, -3.7];
    for (const z of zs) {
      const g = new THREE.Group(); // เสาปูนขาวเจาะช่อง
      for (const s of [1, -1]) g.add(box(.3, 1, .1, mat.white, 0, .5, s * .24)); g.add(box(.3, .13, .4, mat.white, 0, .065, 0), box(.36, .13, .62, mat.white, 0, 1, 0));
      for (const s of [-.09, 0, .09]) g.add(box(.05, .82, .022, mat.rail, 0, .52, s)); for (const y of [.3, .45, .62, .78]) g.add(box(.05, .022, .36, mat.rail, 0, y, 0));
      put(g, X - m * .02, z, gy(m * 9.6, z), rail);
    }
    for (let i = 0; i < 2; i++) {
      const a = zs[i] - .3, b = zs[i + 1] + .3, l = a - b, g = new THREE.Group();
      g.add(box(.05, .06, l, mat.rail, 0, .84, 0), box(.05, .06, l, mat.rail, 0, .16, 0), box(.07, .92, .07, mat.rail, 0, .46, 0));
      for (let j = 1; j < 22; j++) g.add(box(.025, .66, .03, mat.rail, 0, .5, -l / 2 + j * l / 22)); put(g, X, (a + b) / 2, gy(m * 9.6, (a + b) / 2), rail);
    }
    // ท่อลอดใต้สะพาน
    for (const z of [-.7, -2.3]) { const zz = z - .1; const c = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .5, 24, 1, true), mat.conc.clone()); c.material.side = 2; c.rotation.z = Math.PI / 2; const d = new THREE.Mesh(new THREE.CircleGeometry(.46, 24), std(0x0b0c0c)); d.rotation.y = m * Math.PI / 2; d.position.x = m * .1; put(grp(c, d), m * 10.1, zz, -.72, rail); }
  }

  // ================= ของประกอบ =================
  const props = new THREE.Group(); root.add(props);
  for (const n of ['cars', 'cones', 'fences']) { parts[n] = new THREE.Group(); parts[n].userData.movable = true; props.add(parts[n]); } // แยกชุดเพื่อเปิด–ปิดได้
  const cone = (x, z) => { const g = grp(box(.36, .04, .36, mat.orange, 0, .02, 0), cyl(.03, .14, .7, mat.orange, 0, .39, 0, 20), cyl(.068, .09, .13, std(0xf36a3d), 0, .46, 0, 20)); put(g, x, z, undefined, parts.cones); };
  [[-6.6, -2.6], [-5.9, -2.7], [-7.3, -2.6], [2.8, -5.1], [2.7, -5.7], [3.1, -6.5], [2.8, -7.2]].forEach((p) => cone(...p));
  const fence = (x, z, ry, w, c1, panel) => {
    const g = new THREE.Group(), r = (a, b) => g.add(rod(a, b, .02, c1)); r(V(-w / 2, 1.02, 0), V(w / 2, 1.02, 0)); r(V(-w / 2, .22, 0), V(w / 2, .22, 0)); r(V(-w / 2, .12, 0), V(-w / 2, 1.02, 0)); r(V(w / 2, .12, 0), V(w / 2, 1.02, 0));
    const n = Math.round(w / .24); for (let i = 1; i < n; i++) g.add(cyl(.013, .013, .8, i % 2 ? mat.red : mat.alu, -w / 2 + i * w / n, .62, 0, 6));
    for (const s of [-1, 1]) { const x2 = s * (w / 2 - .25); r(V(x2, .12, -.25), V(x2, .12, .25)); for (const t of [-1, 1]) { const q = cyl(.1, .1, .05, mat.rubber, x2, .1, t * .25); q.rotation.z = Math.PI / 2; g.add(q); } }
    if (panel) g.add(panel); g.rotation.y = ry; put(g, x, z, undefined, parts.fences);
  };
  fence(-6.75, -3.1, .04, 2.5, mat.alu); fence(6.75, -2.6, .45, 2.4, mat.alu);
  const stop = new THREE.Mesh(new THREE.BoxGeometry(.8, .6, .02), std(0xffffff, { map: T.sign(512, 384, (g, w, h) => {
    g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a3141c'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#a3141c'; g.textAlign = 'center';
    g.font = '700 118px Anuphan, Tahoma, sans-serif'; g.fillText('หยุดตรวจ', w / 2, 160, w - 50); g.font = '600 66px Anuphan, Tahoma, sans-serif'; g.fillText('กรุณาแลกบัตร', w / 2, 300, w - 60);
  }) })); stop.position.set(0, .72, .03); fence(-2.55, 1.2, -.6, 1.25, mat.red, stop);

  const scooter = (x, z, ry, body) => {
    const g = new THREE.Group(), bm2 = std(body, { roughness: .35 }), wheel = (zz) => { const t = new THREE.Mesh(new THREE.TorusGeometry(.23, .055, 10, 24), mat.rubber); t.rotation.y = Math.PI / 2; t.position.set(0, .28, zz); t.castShadow = true; g.add(t); const d = cyl(.13, .13, .05, mat.alu, 0, .28, zz); d.rotation.z = Math.PI / 2; g.add(d); };
    wheel(.62); wheel(-.62);
    const sh = (pts, w, m) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: .025, bevelThickness: .04, bevelSegments: 2 }), m); o.rotation.y = -Math.PI / 2; o.position.x = w / 2; o.castShadow = true; g.add(o); };
    sh([[.28, .35], [.5, .45], [.6, .62], [.44, .98], [.34, .96], [.38, .6], [.2, .4]], .2, bm2); sh([[-.75, .72], [-.1, .62], [-.1, .4], [-.3, .38], [-.55, .5]], .2, bm2); sh([[-.72, .76], [-.02, .7], [-.05, .64], [-.7, .7]], .2, mat.black); sh([[-.5, .3], [.3, .28], [.3, .36], [-.3, .4]], .18, mat.black);
    g.add(rod(V(0, .3, .62), V(0, 1.0, .36), .03, mat.steel), rod(V(-.32, 1.04, .28), V(.32, 1.04, .28), .017, mat.black), rod(V(.1, .22, -.1), V(.26, .02, -.16), .014, mat.steel));
    for (const s of [1, -1]) g.add(rod(V(s * .22, 1.04, .3), V(s * .28, 1.22, .28), .007, mat.black, 5), box(.12, .07, .02, mat.black, s * .28, 1.24, .28));
    g.rotation.set(0, ry, 0); g.rotateZ(-.1); put(g, x, z, undefined, parts.cars);
  };
  scooter(-.2, -7.0, 1.65, 0x9c1f27); scooter(0, -8.3, 1.75, 0xe8eaea);

  // ================= เสาไฟฟ้า โคมไฟ สายไฟ =================
  const poleM = std(0x9b9688, { roughness: 1 });
  const lampPost = (x, z) => { const g = new THREE.Group(), lm = lampMat(0xfff2d4); const h = cyl(.2, .1, .22, lm, 0, 3.42, 0, 4); h.rotation.y = .78; const c = cyl(.03, .24, .1, mat.steel, 0, 3.58, 0, 4); c.rotation.y = .78; g.add(cyl(.05, .07, 3.3, mat.steel, 0, 1.65, 0), h, c); glowAt(g, 0, 3.42, 0, 2.2, 0xfff0d0); point(g, 0, 3.3, 0, 0xffeccb, 22, 15); put(g, x, z); };
  lampPost(15.4, K(15.4) - 4.2); lampPost(-16.4, K(-16.4) - 4.2);
  const pole = (x, z, h, ry, arm, power) => {
    const g = new THREE.Group(); g.add(box(.24, h, .2, poleM, 0, h / 2, 0)); g.children[0].scale.set(1, 1, 1);
    if (arm) { g.add(box(1.9, .1, .1, poleM, 0, h - .35, .1)); for (const a of [-.8, 0, .8]) g.add(cyl(.05, .05, .16, mat.pipe, a, h - .2, .1)); g.add(rod(V(0, h - 3, .1), V(0, h - 1.4, 1.5), .03, mat.alu)); const lm = lampMat(0xf4f8ff); const b = box(.16, .08, .5, lm, 0, h - 1.38, 1.7); g.add(b); glowAt(g, 0, h - 1.45, 1.75, 3.6, 0xeef4ff); point(g, 0, h - 1.7, 1.75, 0xeaf1ff, power, 32); }
    g.rotation.y = ry; put(g, x, z); return g;
  };
  pole(-12.7, 2.4, 9.2, .35, true, 130); pole(-8.15, -7.9, 9.2, 2.2, true, 110);
  { const p = pole(8.75, -6.6, 7.4, .2, false); p.rotation.z = -.09; } put(rod(V(0, 0, 0), V(1.1, 5.2, -.1), .04, mat.alu), -12.1, 1.9);
  const wire = (a, b, sag) => { const c = a.clone().lerp(b, .5); c.y -= sag; const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), 24, .012, 4), mat.pipe); root.add(o); };
  for (let i = 0; i < 6; i++) { wire(V(-8.15, 6.6 + i * .13, -7.9), V(8.3, 6.6 + i * .1, -6.6), .5 + i * .13); wire(V(-12.7, 6.4 + i * .16, 2.4), V(-8.15, 6.6 + i * .12, -7.9), .3 + i * .1); }
  for (const a of [-.8, 0, .8]) wire(V(-12.7 + a, 9.05, 2.45), V(-46 + a, 9.6, 19), .9);
  put(grp(cyl(.13, .16, .5, mat.orange, 0, .25, 0), cyl(.05, .13, .14, mat.orange, 0, .57, 0), rod(V(-.24, .36, 0), V(.24, .36, 0), .06, mat.orange)), -8.4, -9.2);

  // ================= ต้นไม้ (ใบเป็น instanced card) =================
  const spots = [[13.6, 1.6, 7, 2.3], [19, 3.6, 8, 2.8], [25, 6, 8, 3], [33, 12, 9, 3.2], [42, 19, 9, 3.4], [-15.4, 1.8, 7.5, 2.6], [-20.5, 3.4, 8.5, 3], [-27, 7.5, 9, 3.2], [-35, 13, 9, 3.4], [-45, 19, 9, 3.4], [-12.6, -10.5, 5.5, 2.1], [-10, -22, 8.5, 2.3], [-10, -29, 8.5, 2.3], [-10, -36, 8, 2.3], [12, -31, 7, 2.3], [16, -9.6, 6, 2.2]];
  for (const x of [-40, -30, -20, -10, 0, 30, 40]) { const s = K(x) + 14.6 + 7 + 3 * noise(x, 2); spots.push([x * .72, s, 8, 3]); }
  const PER = 330, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leafMat, PER * spots.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0; im.castShadow = true; parts.trees = new THREE.Group(); root.add(parts.trees);
  for (const [x, z, h, r] of spots) {
    const g = new THREE.Group(), y = gy(x, z); g.add(cyl(.12, .24, h * .6, mat.bark, 0, h * .3, 0, 9));
    const blobs = [];
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + T.rr(-.4, .4), d = r * T.rr(.2, .62), b = V(Math.cos(a) * d, h * T.rr(.5, .92), Math.sin(a) * d); blobs.push(b); g.add(rod(V(0, h * T.rr(.25, .5), 0), b, .045, mat.bark, 5)); }
    put(g, x, z, y, parts.trees);
    for (let i = 0; i < PER; i++) { const b = blobs[i % 7], u = V(T.rr(-1, 1), T.rr(-1, 1), T.rr(-1, 1)).normalize().multiplyScalar(r * .56 * Math.cbrt(T.rnd())); q.setFromEuler(new THREE.Euler(T.rr(0, 6), T.rr(0, 6), T.rr(0, 6))); im.setMatrixAt(n, M4.compose(V(x + b.x + u.x, y + b.y + u.y * .8, z + b.z + u.z), q, V(1, 1, 1).multiplyScalar(T.rr(.55, 1.05)))); im.setColorAt(n++, new THREE.Color().setHSL(.26, .1, T.rr(.62, 1))); }
  }
  parts.trees.add(im);

  // ================= บ้านโดยรอบ (มวลคร่าว ๆ) =================
  const house = (x, z, ry, wall, roof, warm) => {
    const g = new THREE.Group(), w = std(wall), rf = std(roof, { roughness: .6 }), hip = (a, b, h, y, px = 0, pz = 0) => { const o = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1), rf); o.geometry.rotateY(Math.PI / 4); o.scale.set(a * .707, h, b * .707); o.position.set(px, y + h / 2, pz); o.castShadow = true; g.add(o); };
    g.add(box(9, 6, 8, w, 0, 3, 0)); hip(10.4, 9.4, 2, 6); g.add(box(6, .2, 3.4, mat.white, 0, 2.9, 5.6)); hip(6.8, 4.2, 1.2, 3, 0, 5.6);
    for (const a of [-2.7, 0, 2.7]) g.add(cyl(.17, .17, 2.8, mat.white, a, 1.4, 7));
    const win = lampMat(warm); win.color.set(0x57666e); for (const a of [-2.6, 2.2]) { g.add(box(1.7, 1.3, .06, win, a, 4.5, 4.02), box(1.9, 1.5, .04, mat.white, a, 4.5, 4)); } g.add(box(3.4, 2.1, .06, win, 0, 1.2, 4.02));
    for (let i = -14; i <= 14; i++) g.add(box(.03, 1.1, .03, mat.white, i * .33, .9, 8.6)); g.add(box(9.6, .4, .15, mat.white, 0, .2, 8.6)); for (const a of [-4.8, 4.8]) g.add(box(.35, 1.7, .35, mat.conc, a, .85, 8.6)); g.add(box(9, .7, .7, mat.hedge, 0, .35, 9.3));
    g.rotation.y = ry; put(g, x, z);
  };
  house(20, -21, -Math.PI / 2, 0xb9c98d, 0x2d6b45, 0xffb84d); house(21, -36, -Math.PI / 2, 0xd9d6cc, 0x3d444c, 0xffdca0); house(-27, -20, Math.PI / 2, 0xcfcabf, 0x3b424b, 0xd8f0e0); house(-27, -34, Math.PI / 2, 0xd8d0bd, 0x3f444a, 0xffdca0);

  // ================= คน 1.70 ม. เทียบสเกล =================
  { const skin = std(0xc79a78), c = std(0x2b3a55), g = grp(cyl(.075, .06, .8, c, -.09, .42, 0), cyl(.075, .06, .8, c, .09, .42, 0), new THREE.Mesh(new THREE.CapsuleGeometry(.155, .36, 6, 16).translate(0, 1.14, 0), std(0xdfe3e6)), cyl(.045, .04, .58, skin, -.23, 1.1, 0), cyl(.045, .04, .58, skin, .23, 1.1, 0)); const h = new THREE.Mesh(new THREE.SphereGeometry(.115, 16, 12), skin); h.position.y = 1.585; h.castShadow = true; g.add(h); put(g, -8.9, .4, undefined, props); }

  const marks = { roofF: zE[0] + .065, roofB: zE[1] - .2, colF: ZF, colB: ZB, boothF: BZ + HB, boothB: BZ - HB, islF: 1.5, islB: -6.05, barriers: [-1.9, -3.5], colBase: .14, floor: booth.position.y + .1, roofH: Y(ZB) - .1 };
  return { root, lifts, lights, emissive, arms, parts, marks };
}
