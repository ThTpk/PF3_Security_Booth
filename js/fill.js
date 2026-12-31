// ชั้นถมกันน้ำ: แกน s เริ่มห่างเส้นเหลืองเส้นใน 20 ซม. (s=0) ไปสิ้นสุดที่แนวตรงขนานหลังคา ซึ่งคลุมขอบนอกสุดของแอสฟัลต์เดิม
// ความหนาที่จุดต่าง ๆ เชื่อมกันเป็นเส้นตรง และเทเต็มความกว้างจากขอบทางถึงขอบทาง ยกเว้นเกาะป้อม
import * as THREE from 'three';
import { K, dK, offK, noise, smooth, ROAD_W, LINE_IN, asphaltEnd } from './ground.js';

const GAP = LINE_IN - .065 - .2;                 // เส้นเหลืองหนา 13 ซม. วัด 20 ซม. จากขอบเส้น
const start = (x) => K(x) + GAP * Math.hypot(1, dK(x));
// A, B = แนวขอบหลังคาหน้า/หลัง ช่วงระหว่างนั้นตรงกับตำแหน่งจริง ส่วนหัวท้ายยืดหดตามขอบเขตที่กำหนด
const A = 2.2, B = -6.4, Z0 = start(0), BACK = -15.8, LEN0 = Z0 - BACK; // BACK = แนวตรงขนานหลังคา ห่างแนวหลังคาหลัง 9.5 ม. คลุมขอบแอสฟัลต์เดิม และเหลือระยะลาดลงอย่างน้อย 1 ม.
export const XE = 15.4, EXT = 2, MIN = .3, SMAX = LEN0 + EXT + .5;  // EXT = ขยายขอบเขตด้านหลังออกได้, MIN = ห่างแนวหลังคาอย่างน้อย
export let LEN = LEN0;                            // ความยาวแกน s เพิ่มขึ้นเมื่อขยายขอบเขตด้านหลัง
export const zOf = (s) => Z0 - s, sOfZ = (z) => Z0 - z;
// แนวเริ่มต้นด้านหน้า: ห่างเส้นเหลือง 20 ซม. แล้วโค้งต่อออกไปชนขอบฟุตบาทที่ราว ±15.4 ม.
const XC = 10.4, frontZ = (x) => {
  const a = Math.abs(x), S = Math.sign(x), ZE = K(S * XE) - .11; if (a <= XC) return start(x);
  const w = XE - XC, t = (a - XC) / w, z = start(S * XC), m = (z - start(S * (XC - .02))) / .02 * w; if (t >= 1) return ZE;
  return (2 * t ** 3 - 3 * t * t + 1) * z + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * ZE;
};
export const limitZ = (front, x) => front ? frontZ(x) : BACK;
export const extOf = (front, x) => front ? start(x) - frontZ(x) : EXT; // ขยายพ้นแนวเริ่มต้นได้อีกเท่าไร ด้านหน้าไม่เกินแนวห่างเส้นเหลือง 20 ซม.
let ins = [[{ x: 0, d: 0 }], [{ x: 0, d: 0 }]];   // ระยะร่น [หน้า, หลัง]
const inset = (a, x) => {
  if (x <= a[0].x) return a[0].d;
  for (let i = 1; i < a.length; i++) if (x <= a[i].x) return a[i - 1].d + (a[i].d - a[i - 1].d) * (x - a[i - 1].x) / Math.max(1e-6, a[i].x - a[i - 1].x);
  return a.at(-1).d;
};
const zF = (x) => Math.max(A + MIN, Math.min(start(x), frontZ(x) - inset(ins[0], x))), zB = (x) => Math.min(B - MIN + .05, BACK + inset(ins[1], x));
export function sOf(x, z) {
  if (z > A) return Z0 - (A + (z - A) * (zF(0) - A) / (zF(x) - A));
  if (z < B) return Z0 - (B + (z - B) * (zB(0) - B) / (zB(x) - B));
  return Z0 - z;
}

export function createFill(ground) {
  let pts = [{ s: 0, t: 0 }, { s: LEN, t: 0 }], water = null, shown = true;
  const profile = (s) => {
    if (s < pts[0].s - .02 || s > pts.at(-1).s + .02) return 0; // นอกช่วงจุดแรก–จุดสุดท้ายไม่ถม
    for (let i = 1; i < pts.length; i++) if (s <= pts[i].s + 1e-6) { const a = pts[i - 1], b = pts[i], d = b.s - a.s; return d < 1e-6 ? b.t : a.t + (b.t - a.t) * Math.max(0, s - a.s) / d; }
    return pts.at(-1).t;
  };
  const side = (x) => 1 - smooth(XE - 1, XE, Math.abs(x)); // ลบชายให้เสมอถนนที่ปลายสุดทั้งสองข้าง
  const thick = (x, z) => z > zF(x) + .004 || z < zB(x) - .004 ? 0 : profile(sOf(x, z)) * side(x);
  // ส่วนที่ขยายพ้นขอบแอสฟัลต์เดิม ปรับพื้นเป็นลิ่มให้ลาดเสมอถนนคอนกรีตที่ขอบใหม่
  const wedge = (x, z) => { const e = asphaltEnd(x), b = zB(x); return z < e - .02 && e - b > .05 ? ground.over(x, z) * Math.min(1, Math.max(0, (z - b) / (e - b))) : 0; };
  const base = (x, z) => z < asphaltEnd(x) - .02 ? ground.base(x, z) - ground.over(x, z) + wedge(x, z) : ground.base(x, z);
  const top = (x, z) => { const t = thick(x, z); return base(x, z) + (t > .002 ? t : thick(x, z - .3) > .002 || thick(x, z + .3) > .002 ? t + .004 : -.02); }; // ปลายบางเรียบเสมอถนน ไม่จมเป็นรอยหยัก

  // ผืนถมแบ่งซีก ซ้าย/ขวา เพื่ออ้อมเกาะกลาง
  const mats = { asphalt: ground.M.patch.clone(), concrete: ground.M.slab.clone() };
  mats.asphalt.color.set(0xb9bec6); mats.concrete.color.set(0xffffff);
  let meshes = [], rim = null, shape = {}, cells = null;
  const rimMats = Object.fromEntries(Object.entries(mats).map(([k, m]) => { const c = m.clone(); c.side = 2; return [k, c]; })); // ผนังข้างใช้เนื้อวัสดุเดียวกับผิว
  // ขอบนอกของผิวที่ถม (ด้านของสามเหลี่ยมที่ไม่มีคู่) คืนเป็นคู่ลำดับจุด
  const outline = (mesh) => {
    const g = mesh.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, at = (i) => ix ? ix.getX(i) : i, key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getZ(i) * 500)}`, seen = new Map();
    for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const a = at(i + j), b = at(i + (j + 1) % 3), u = key(a), w = key(b); if (u === w) continue; const k = u < w ? u + '|' + w : w + '|' + u; seen.set(k, seen.has(k) ? null : [a, b]); }
    return [...seen.values()].filter((e) => e && Math.max(Math.abs(p.getX(e[0])), Math.abs(p.getX(e[1]))) > .002);
  };
  const cross = (p, q, f) => { const a = p[1] - f(p[0]), b = q[1] - f(q[0]), t = Math.abs(a - b) < 1e-6 ? 0 : Math.min(1, Math.max(0, a / (a - b))); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
  function build() { // สร้างผืนถมใหม่ตามขอบเขตหน้า–หลัง
    for (const m of [...meshes, rim]) if (m) { ground.G.remove(m); m.geometry.dispose(); }
    meshes = []; const rims = [];
    for (const m of [1, -1]) {
      const f = (x) => zF(m * x), b = (x) => zB(m * x), k = (m > 0 ? ground.R : ground.L).filter((p) => p.z > -30 && p.x < XE + 1.6).map((p) => ground.at(p, .1)); // เรียงจากในหมู่บ้านออกมาถนนใหญ่
      const lo = k.findIndex(([x, z]) => z >= b(x)); let hi = k.length - 1; while (k[hi][0] > XE || k[hi][1] > f(k[hi][0])) hi--;
      const last = lo ? cross(k[lo - 1], k[lo], b) : k[0], n = k[hi + 1], kerbZ = (x) => { for (let i = 1; i < k.length; i++) if (k[i][0] >= x && k[i][1] > A) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * Math.max(0, x - k[i - 1][0]) / Math.max(1e-6, k[i][0] - k[i - 1][0]); return -99; };
      const atXE = n[0] > XE && n[1] <= f(XE) + .5 && kerbZ(XE) < f(XE), first = atXE ? [XE, kerbZ(XE)] : cross(k[hi], n, f), xe = Math.min(XE, first[0]);
      const front = [], back = []; for (let x = 0; x < xe - .05; x += .2) front.push([x, x > 8.4 ? Math.max(f(x), kerbZ(x) + .003) : f(x)]); if (atXE) front.push([XE, f(XE)]);
      const kerb = [first, ...k.slice(lo, hi + 1).reverse(), last]; for (let x = last[0] - .1; x > 0; x -= .2) back.push([x, b(x)]); back.push([0, b(0)]);
      const M = (a) => a.map(([x, z]) => [m * x, z]);
      const h = ground.isl.slice(0, -1).map((p) => ground.at(p, .05)).filter((p) => p[0] * m >= .01), i = h.findIndex((p, j) => j && Math.abs(p[1] - h[j - 1][1]) > 4);
      const hole = i > 0 ? [...h.slice(i), ...h.slice(0, i)] : h; if (hole[0][1] > hole.at(-1)[1]) hole.reverse();
      const mesh = ground.area([...M(front), ...M(kerb), ...M(back), [0, hole[0][1]], ...hole, [0, hole.at(-1)[1]]], .25, base, mats.asphalt, '', { uv: 2 }); mesh.userData.name = 'ผิวที่ถม'; mesh.castShadow = false; meshes.push(mesh);
      shape[m] = { front: M([...front, first]), kerb: M(kerb), back: M([last, ...back]) }; rims.push([shape[m].front, true], [shape[m].back, false]);
    }
    // หน้าตัดตั้งที่ต้นทาง/ปลายทาง เห็นเมื่อจุดปลายไม่เป็นศูนย์ และผนังทึบริมฟุตบาท/รอบเกาะ เห็นเมื่อถมสูงกว่าขอบ
    const g = new THREE.BufferGeometry(), pos = [], idx = [], fr = [];
    rims.forEach(([r, isF]) => r.forEach((p, i) => { const b = pos.length / 3; pos.push(p[0], 0, p[1], p[0], 0, p[1]); fr.push(isF); if (i) idx.push(b - 2, b - 1, b, b - 1, b + 1, b); }));
    for (const m of meshes) for (const e of outline(m)) {
      const b = pos.length / 3, p = m.geometry.attributes.position;
      for (const i of e) { pos.push(p.getX(i), 0, p.getZ(i), p.getX(i), 0, p.getZ(i)); fr.push(null); }
      idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
    rim = new THREE.Mesh(g, rimMats.asphalt); rim.userData = { name: 'ผิวที่ถม', mat: rimMats.asphalt, fr }; ground.G.add(rim); cells = null;
  }
  const edge = (front) => front ? [...shape[-1].front.slice().reverse(), ...shape[1].front] : [...shape[-1].back, ...shape[1].back.slice().reverse()];
  const region = (front, roof) => { const c = (m) => shape[m].kerb.filter((p) => front ? p[1] >= roof - .25 : p[1] <= roof + .25), r = c(1), l = c(-1); return front ? [...edge(true), ...r, ...l.reverse()] : [...edge(false), ...r.reverse(), ...l]; };
  function setBounds(front, back) { ins = [front, back].map((a) => a.map((p) => ({ ...p })).sort((p, q) => p.x - q.x)); LEN = Math.max(LEN0, Z0 - zB(0)); build(); }
  build();

  // อ่านระดับทุกที่ในเว็บให้รวมชั้นถม
  const raw = ground.sample, road = /ลายพัด|ถนน|แอสฟัลต์/;
  ground.raw = raw;
  ground.sample = (x, z) => {
    const s = raw(x, z); if (!shown || !s || Math.abs(x) >= XE || !road.test(s.name) || /หญ้า|ทางเท้า/.test(s.name)) return s;
    const t = thick(x, z); return t > .002 ? { y: base(x, z) + t, name: `ผิวที่ถม หนา ${(t * 100).toFixed(0)} ซม.` } : s;
  };

  // ปริมาตร: รวมเฉพาะส่วนที่อยู่ในขอบทางและนอกเกาะ (ตาราง 20 ซม.)
  const q = .2, grid = [];
  for (let x = -XE + q / 2; x < XE; x += q) for (let z = -18.4; z < 10; z += q) { const g = raw(x, z); if (g && road.test(g.name) && !/หญ้า|ทางเท้า/.test(g.name)) grid.push([x, z]); }

  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3d7ea6, transparent: true, opacity: .55, roughness: .08, metalness: .2, side: 2, depthWrite: false });
  function setWater(level, zStop) { // ผืนน้ำฝั่งถนน หยุดที่สันสูงสุด หรือไหลเข้าไปถึงด้านในถ้าน้ำสูงกว่าสัน
    if (water) { ground.G.remove(water); water.geometry.dispose(); water = null; }
    if (level == null) return;
    const line = (path, m) => path.filter((p, i) => p.z > zStop && (i % 4 === 0 || p.x < 14)).map((p) => { const [x, z] = ground.at(p, p.w - .05); return [m * x, z]; });
    const r = line(ground.R, 1), l = line(ground.L, -1).reverse(), far = []; for (let x = 62; x >= -62; x -= 2) far.push(offK(x, ROAD_W + 1.6));
    const sh = new THREE.Shape([...r, ...far, ...l].map((p) => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    water = new THREE.Mesh(g, waterMat); water.position.y = level; water.userData.keep = true; ground.G.add(water);
  }

  function update(points, kind) {
    pts = points.slice().sort((a, b) => a.s - b.s);
    const any = shown && pts.some((p) => p.t > .002), e = .1, v = new THREE.Vector3();
    for (const m of meshes) {
      m.userData.on = m.visible = any; if (m.material === m.userData.mat || !m.userData.mat) m.material = mats[kind]; m.userData.mat = mats[kind];
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i); p.setY(i, top(x, z));
        v.set(top(x - e, z) - top(x + e, z), 2 * e, top(x, z - e) - top(x, z + e)).normalize(); n.setXYZ(i, v.x, v.y, v.z);
      }
      p.needsUpdate = n.needsUpdate = true; m.geometry.computeBoundingSphere();
    }
    if (rim.material === rim.userData.mat) rim.material = rimMats[kind]; rim.userData.mat = rimMats[kind];
    rim.visible = any; const uv = rim.geometry.attributes.uv, rg = rim.geometry, p = rg.attributes.position, tF = profile(Z0 - zF(0)), tB = profile(Z0 - zB(0));
    // ปลายทั้งสองใช้ค่าของจุดแรก/จุดสุดท้ายโดยตรง
    for (let i = 0; i < p.count; i += 2) { const x = p.getX(i), z = p.getZ(i), fr = rim.userData.fr[i / 2], t = fr === null ? thick(x, z) : (fr ? tF : tB) * side(x), b = base(x, z), y = b + (t > .002 ? t : -.06); p.setY(i, y); p.setY(i + 1, b - .06); uv.setXY(i, (x + z) / 2, y / 2); uv.setXY(i + 1, (x + z) / 2, (b - .06) / 2); }
    p.needsUpdate = uv.needsUpdate = true; rg.computeVertexNormals(); rg.computeBoundingSphere();
    cells ||= grid.filter(([x, z]) => z <= zF(x) && z >= zB(x)).map(([x, z]) => [sOf(x, z), side(x), wedge(x, z)]);
    let vol = 0, area = 0; for (const [s, w, u] of cells) { const t = profile(s) * w; if (t > .002) { vol += (t + u) * q * q; area += q * q; } }
    return { vol, area };
  }
  return { update, setBounds, edge, region, thickAt: thick, baseXZ: base, get sF() { return Z0 - zF(0); }, get sB() { return Z0 - zB(0); }, show: (on) => { shown = on; }, profile, thick, setWater, baseAt: (s) => base(0, zOf(s)) };
}
