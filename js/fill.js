// ชั้นถมกันน้ำ: แกน s เริ่มห่างเส้นเหลืองเส้นใน 20 ซม. (s=0) ไปสิ้นสุดที่ขอบนอกสุดของแอสฟัลต์ในหมู่บ้าน
// ความหนาที่จุดต่าง ๆ เชื่อมกันเป็นเส้นตรง และเทเต็มความกว้างจากขอบทางถึงขอบทาง ยกเว้นเกาะป้อม
import * as THREE from 'three';
import { K, offK, noise, smooth, ROAD_W, LINE_IN, asphaltEnd } from './ground.js';

const GAP = LINE_IN - .065 - .2;                 // เส้นเหลืองหนา 13 ซม. วัด 20 ซม. จากขอบเส้น
const start = (x) => K(x) + GAP * Math.hypot(1, x / 45);
const A = 2.2, B = -12.2, Z0 = start(0), Z1 = asphaltEnd(0), XE = 12.4;
export const LEN = Z0 - Z1;
export const zOf = (s) => Z0 - s, sOfZ = (z) => Z0 - z;
// ช่วงกลางตรงกับตำแหน่งจริงของเสา/ป้อม ส่วนหัวท้ายยืดตามแนวโค้งถนนและแนวเฉียงของแอสฟัลต์
export function sOf(x, z) {
  if (z > A) return Z0 - (A + (z - A) * (Z0 - A) / (start(x) - A));
  if (z < B) return Z0 - (B + (z - B) * (Z1 - B) / (asphaltEnd(x) - B));
  return Z0 - z;
}

export function createFill(ground) {
  let pts = [{ s: 0, t: 0 }, { s: LEN, t: 0 }], water = null, shown = true;
  const profile = (s) => {
    if (s < pts[0].s - 1e-6 || s > pts.at(-1).s + 1e-6) return 0; // นอกช่วงจุดแรก–จุดสุดท้ายไม่ถม
    for (let i = 1; i < pts.length; i++) if (s <= pts[i].s + 1e-6) { const a = pts[i - 1], b = pts[i], d = b.s - a.s; return d < 1e-6 ? b.t : a.t + (b.t - a.t) * Math.max(0, s - a.s) / d; }
    return pts.at(-1).t;
  };
  const side = (x) => 1 - smooth(10.6, XE, Math.abs(x)); // ลบชายให้เสมอถนนที่หัวมุมทั้งสอง
  const thick = (x, z) => profile(sOf(x, z)) * side(x);
  const base = ground.base, top = (x, z) => { const t = thick(x, z); return base(x, z) + (t > .002 ? t : -.02); };

  // ผืนถมแบ่งซีก ซ้าย/ขวา เพื่ออ้อมเกาะกลาง
  const mats = { asphalt: ground.M.patch.clone(), concrete: ground.M.slab.clone() };
  mats.asphalt.color.set(0xb9bec6); mats.concrete.color.set(0xffffff);
  const meshes = [], rims = [];
  for (const m of [1, -1]) {
    const path = m > 0 ? ground.R : ground.L, poly = [], front = [], back = [];
    for (let x = 0; x < XE; x += .4) front.push([m * x, start(m * x)]); front.push([m * XE, start(m * XE)]);
    const zEnd = asphaltEnd(m * 5.6), kerb = path.filter((p) => p.x <= XE && p.z >= zEnd).map((p) => { const [x, z] = ground.at(p, .1); return [m * x, z]; }).reverse();
    for (let x = 5.4; x > 0; x -= .3) back.push([m * x, asphaltEnd(m * x)]); back.push([0, Z1]);
    const h = ground.isl.slice(0, -1).map((p) => ground.at(p, .05)).filter((p) => p[0] * m >= .01), i = h.findIndex((p, j) => j && Math.abs(p[1] - h[j - 1][1]) > 4);
    let hole = i > 0 ? [...h.slice(i), ...h.slice(0, i)] : h; if (hole[0][1] > hole.at(-1)[1]) hole.reverse();
    poly.push(...front, ...kerb, ...back, [0, hole[0][1]], ...hole, [0, hole.at(-1)[1]]);
    const mesh = ground.area(poly, .25, base, mats.asphalt, '', { uv: 2 }); mesh.userData.name = 'ผิวที่ถม'; mesh.castShadow = false; meshes.push(mesh);
    const last = kerb.at(-1); rims.push(front, [last, ...back]);
  }
  // หน้าตัดตั้งที่ต้นทาง/ปลายทาง เห็นเมื่อจุดปลายไม่เป็นศูนย์
  const rimGeo = new THREE.BufferGeometry(), rimPos = [], rimIdx = [];
  rims.forEach((r) => r.forEach((p, i) => { const b = rimPos.length / 3; rimPos.push(p[0], 0, p[1], p[0], 0, p[1]); if (i) rimIdx.push(b - 2, b - 1, b, b - 1, b + 1, b); }));
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3)); rimGeo.setIndex(rimIdx);
  const rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: 0x55585c, side: 2, roughness: 1 })); rim.userData.name = 'ผิวที่ถม'; ground.G.add(rim);

  // อ่านระดับทุกที่ในเว็บให้รวมชั้นถม
  const raw = ground.sample, road = /ลายพัด|ถนน|แอสฟัลต์/;
  ground.raw = raw;
  ground.sample = (x, z) => {
    const s = raw(x, z); if (!shown || !s || Math.abs(x) >= XE || !road.test(s.name) || /หญ้า|ทางเท้า/.test(s.name)) return s;
    const t = thick(x, z); return t > .002 ? { y: base(x, z) + t, name: `ผิวที่ถม หนา ${(t * 100).toFixed(0)} ซม.` } : s;
  };

  // ปริมาตร: รวมเฉพาะส่วนที่อยู่ในขอบทางและนอกเกาะ (ตาราง 20 ซม.)
  const cells = [], q = .2;
  for (let x = -XE + q / 2; x < XE; x += q) for (let z = -19.6; z < 9; z += q) {
    const s = sOf(x, z); if (s < 0 || s > LEN) continue;
    const g = raw(x, z); if (g && road.test(g.name) && !/หญ้า|ทางเท้า/.test(g.name)) cells.push([s, side(x)]);
  }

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
    rim.visible = any; const p = rimGeo.attributes.position;
    // ปลายทั้งสองใช้ค่าของจุดแรก/จุดสุดท้ายโดยตรง
    for (let i = 0; i < p.count; i += 2) { const x = p.getX(i), z = p.getZ(i), t = profile(z > 0 ? 0 : LEN) * side(x), b = base(x, z); p.setY(i, b + (t > .002 ? t : -.06)); p.setY(i + 1, b - .06); }
    p.needsUpdate = true; rimGeo.computeVertexNormals(); rimGeo.computeBoundingSphere(); rim.userData.mat ||= rim.material;
    let vol = 0, area = 0; for (const [s, w] of cells) { const t = profile(s) * w; if (t > .002) { vol += t * q * q; area += q * q; } }
    return { vol, area };
  }
  return { update, show: (on) => { shown = on; }, profile, thick, setWater, baseAt: (s) => base(0, zOf(s)) };
}
