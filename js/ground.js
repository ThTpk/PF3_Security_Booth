// พื้นทั้งหมด: ถนน ขอบทาง ทางเท้า เนินหญ้า คูน้ำ เกาะกลาง
// หน่วยเป็นเมตร  x = ขวามือเมื่อมองเข้าหมู่บ้าน, z = ออกไปทางถนนใหญ่, y=0 ที่ท้องรางถนนหน้าหมู่บ้าน
import * as THREE from 'three';
import * as T from './textures.js';

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1;
}

// ---------- แนวโค้งถนนใหญ่ ----------
export const ROAD_W = 14.6, X_END = 62;
export const LINE_IN = .7; // เส้นเหลืองเส้นใน ห่างแนวขอบทาง
export const asphaltEnd = (x) => -13.8 + x * .05 + .1 * noise(x * .8, 8) + .05 * noise(x * 3, 6); // ขอบนอกสุดของแอสฟัลต์ในหมู่บ้าน
// แนวขอบทางฝั่งหมู่บ้าน วัดจากเส้นเหลืองในสแกน: โค้งพาราโบลา (R≈53 ม.) จุดยอดเยื้องขวา 2 ม. ซ้ายคลายเป็นทางตรงหลัง 26 ม. ขวาโค้งต่อเนื่อง
const KZ = 5.65, KX = 2, KR = 106;
export function K(x) {
  const lim = x < 0 ? 26 : 44, a = Math.abs(x - KX);
  return a < lim ? KZ + a * a / KR : KZ + lim * lim / KR + (a - lim) * 2 * lim / KR;
}
export const dK = (x) => (K(x + .01) - K(x - .01)) / .02;
export function offK(x, d) { const s = dK(x), l = Math.hypot(1, s); return [x - s / l * d, K(x) + d / l]; }

// ---------- ระดับผิวถนน ----------
// เส้นโค้งผ่านจุดวัดแบบไม่แกว่งเกินค่า (Fritsch–Carlson)
function curve(P) {
  const n = P.length, d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), m = P.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 1; while (x > P[i][0]) i++; const [a, ya] = P[i - 1], [b, yb] = P[i], h = b - a, t = (x - a) / h, u = 1 - t;
    return ya * (1 + 2 * t) * u * u + yb * t * t * (3 - 2 * t) + h * t * u * (u * m[i - 1] - t * m[i]);
  };
}
// รูปทรงมาจากสแกน LiDAR ส่วนระดับรวมสามจุด (ริมถนนใหญ่ 0, สันประตู +.195, ถนนในหมู่บ้าน ~0) คงค่าประมาณเดิมไว้จนกว่าจะมีค่าวัดจริง
// คู่ลำดับ [z, ระดับ] ช่วงหน้าสันประตู (z > 1) ยืดตามแนวโค้งถนนให้จบที่ขอบถนนพอดี
const CREST = 1, PROFILE = [[-66, -.04], [-20, 0], [-14, .01], [-8.6, .066], [-6, .108], [-4, .142], [-2, .167], [0, .183], [CREST, .195], [2.2, .16], [3.3, .105], [4.4, .046], [5.2, .012], [KZ, 0]];
const HUMP = [[-14, 0], [-13.5, .032], [-13, .065], [-12.5, .097], [-12, .12], [-11.5, .14], [-11, .147], [-10.5, .135], [-10, .105], [-9.5, .07], [-9, .028], [-8.6, 0]]; // เนินแอสฟัลต์ปูทับหลังป้อม: ความหนาเหนือถนนเดิม
const levelAt = curve(PROFILE), humpAt = curve(HUMP);
export function roadH(x, z) {
  const k = K(x), d = z - k;
  if (d >= 0) return .15 * (1 - ((d - ROAD_W / 2) / (ROAD_W / 2)) ** 2);
  const crown = .08 * smooth(-7, -13, z) * (.5 - Math.min(1, (x / 5.8) ** 2)); // ถนนในหมู่บ้านหลังเต่า กลางสูงกว่าริม ~8 ซม.
  return levelAt(z > CREST ? CREST + (z - CREST) * (KZ - CREST) / (k - CREST) : z) + crown;
}
const JOINT = -8.6; // รอยต่อลายพัด–แอสฟัลต์
export function hump(x, z) { // ปลายด้านในเลื่อนตามขอบแอสฟัลต์
  const e = asphaltEnd(x); return Math.max(.012, humpAt(z < -11 ? -11 - (z + 11) * 3 / (e + 11) : z) * (1 - .2 * Math.min(1, (x / 5.5) ** 2)));
}

// ---------- แนวขอบทางเท้าแต่ละฝั่ง (วัดจากสแกน คิดเป็นฝั่งขวา แล้วกลับด้านด้วย m) ----------
const KERB = {
  1: [[6.35, -62], [6.35, -40], [6.35, -21], [6.4, -14], [6.35, -10], [6.36, -8.3], [6.5, -7.4], [6.88, -6.78], [7.18, -6.37], [7.5, -5.95], [7.79, -5.55], [8.04, -5.1], [8.24, -4.3], [8.18, -3], [8, -1], [7.9, .8], [7.84, 2.5], [7.92, 3.6], [8.18, 4.32], [8.61, 5.12], [9.35, 5.8], [10.6, 6.2]],
  '-1': [[5.75, -62], [5.75, -40], [5.75, -21], [5.7, -14], [5.75, -9.5], [5.84, -8], [6.22, -7], [6.58, -6.4], [6.97, -5.8], [7.42, -5], [7.76, -4.2], [8, -3.2], [8.04, -1.5], [8.02, 1], [8.05, 3.3], [8.12, 3.93], [8.35, 4.58], [8.73, 5.42], [9.3, 6.2], [10.3, 6.85]],
};
export function sidePath(m) {
  const k = (x) => K(m * x);
  const p = [...KERB[m], [12.4, k(12.4) - .08]];
  for (let x = 15; x <= X_END; x += 4) p.push([x, k(x)]);
  const c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const n = Math.round(c.getLength() / .2), pts = c.getSpacedPoints(n);
  let s = 0;
  return pts.map((q, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (i) s += q.distanceTo(pts[i - 1]);
    const main = smooth(9.2, 13.5, q.x), bridge = q.x < 9 ? smooth(-6.6, -4.6, q.z) * (1 - smooth(2.4, 4.2, q.z)) : 0; // ช่วงสะพานสูงกว่าเล็กน้อย ไล่ระดับเข้าหากัน
    return {
      x: q.x, z: q.z, nx: (b.z - a.z) / l, nz: -(b.x - a.x) / l, s, main, bridge,
      w: lerp(lerp(2.1, Math.max(1.7, 9.85 - q.x), smooth(-8, -5, q.z)), 3.4, main), rise: lerp(lerp(.165, .2, main), .2, bridge), h: roadH(m * q.x, q.z),
    };
  });
}
const at = (p, o) => [p.x + p.nx * o, p.z + p.nz * o];
// ฟุตบาทเรียบเสมอแถบขอบทางตลอดความกว้าง มีเนินเฉพาะช่วงหญ้าริมถนน (x > 14)
const mound = (p, o) => {
  const u = o / p.w, g = smooth(14, 18, p.x);
  return g * .02 * o + g * Math.sin(Math.PI * Math.min(1, u * .85)) * (.17 + .06 * noise(p.s * .35, o * .8)) + g * .02 * noise(p.s * 1.7, o * 2);
};
const walkTop = (p, o) => p.h + p.rise + mound(p, o);

export function buildGround() {
  const G = new THREE.Group(), tris = [];
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .95, ...o });
  const fan = T.fanPaving();
  const M = {
    road: std({ map: T.asphalt(false), vertexColors: true, roughness: .82 }),
    patch: std({ map: T.asphalt(true), vertexColors: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    pave: std({ map: fan.map, bumpMap: fan.bump, bumpScale: 1.2, vertexColors: true, roughness: .8 }),
    slab: std({ map: T.concrete(0), vertexColors: true, color: 0xf3ecd8 }),
    walk: std({ map: T.concrete(4), side: 2 }),
    plain: std({ map: T.concrete(0), side: 2 }),
    grass: std({ map: T.grass(), side: 2 }),
    kerbOrange: std({ map: T.kerbPaint('#dba27c', '#d9d5c9'), side: 2 }),
    kerbRed: std({ map: T.kerbPaint('#7d2a30', '#cfc9bb', .2), side: 2 }),
    line: std({ color: 0xd9ac45, roughness: .75, side: 2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    dark: std({ color: 0x3c3a36, side: 2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    terrain: std({ map: T.grass(), vertexColors: true }),
  };
  function add(pos, uv, idx, mat, name, col) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.name = name; G.add(m);
    if (name) tris.push({ pos, idx, name });
    return m;
  }

  // ผืนรูปหลายเหลี่ยม ตัดเป็นตารางย่อยเพื่อให้ผิวโค้งตามระดับ แต่ขอบยังคม
  function clip(poly, ax, v, keepLess) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ia = keepLess ? a[ax] <= v : a[ax] >= v, ib = keepLess ? b[ax] <= v : b[ax] >= v;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (v - a[ax]) / (b[ax] - a[ax]); out.push(ax ? [a[0] + (b[0] - a[0]) * t, v] : [v, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  function area(poly, cell, hf, mat, name, { uv = 2, col, skirt } = {}) {
    const pos = [], uvs = [], idx = [], cols = [], xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    const vert = (x, z, y) => {
      pos.push(x, y ?? hf(x, z), z); uvs.push(x / uv, -z / uv);
      const c = col ? col(x, z) : [1, 1, 1].fill(1 + .09 * noise(x * .22, z * .22) + .05 * noise(x * .9, z * .9)); cols.push(...c);
    };
    for (let x = Math.floor(Math.min(...xs) / cell) * cell; x < Math.max(...xs); x += cell) {
      const strip = clip(clip(poly, 0, x, false), 0, x + cell, true); if (strip.length < 3) continue;
      const z0 = Math.min(...strip.map((p) => p[1])), z1 = Math.max(...strip.map((p) => p[1]));
      for (let z = Math.floor(z0 / cell) * cell; z < z1; z += cell) {
        const c = clip(clip(strip, 1, z, false), 1, z + cell, true); if (c.length < 3) continue;
        const v = c.map((p) => new THREE.Vector2(p[0], p[1])), b = pos.length / 3;
        c.forEach((p) => vert(p[0], p[1]));
        for (const f of THREE.ShapeUtils.triangulateShape(v, [])) {
          const [i, j, k] = f, cr = (v[j].x - v[i].x) * (v[k].y - v[i].y) - (v[j].y - v[i].y) * (v[k].x - v[i].x);
          if (Math.abs(cr) < 1e-7) continue;
          cr > 0 ? idx.push(b + i, b + k, b + j) : idx.push(b + i, b + j, b + k);
        }
      }
    }
    const mesh = add(pos, uvs, idx, mat, name, cols);
    // ใช้ normal จากฟังก์ชันระดับ เพื่อไม่ให้เห็นรอยต่อของตาราง
    const nn = mesh.geometry.attributes.normal, e = .08;
    for (let i = 0; i < nn.count; i++) {
      const x = pos[i * 3], z = pos[i * 3 + 2], v = new THREE.Vector3(hf(x - e, z) - hf(x + e, z), 2 * e, hf(x, z - e) - hf(x, z + e)).normalize();
      nn.setXYZ(i, v.x, v.y, v.z);
    }
    if (skirt) {
      const p2 = [], u2 = [], i2 = [], c2 = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length], k = p2.length / 3;
        p2.push(a[0], hf(...a), a[1], b[0], hf(...b), b[1], a[0], hf(...a) - skirt, a[1], b[0], hf(...b) - skirt, b[1]);
        u2.push(0, 0, .2, 0, 0, .1, .2, .1); c2.push(...Array(12).fill(.45)); i2.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      });
      const mm = mat.clone(); mm.side = 2; mm.polygonOffset = false; add(p2, u2, i2, mm, '', c2);
    }
    return mesh;
  }
  // แถบต่อเนื่องตามแนวเส้น: prof(p) คืน [[ระยะตั้งฉาก, ระดับ], ...]
  function ribbon(path, m, prof, mat, name, uScale = 1, vScale = 1, closed = false) {
    const pos = [], uv = [], idx = []; let n = 0;
    path.forEach((p, i) => {
      const pr = prof(p); n = pr.length; let v = 0;
      pr.forEach(([o, y], j) => {
        if (j) v += Math.hypot(o - pr[j - 1][0], y - pr[j - 1][1]);
        const [x, z] = at(p, o); pos.push(m * x, y, z); uv.push(p.s / uScale, v / vScale);
      });
      if (i) for (let j = 0; j < n - 1; j++) {
        const a = (i - 1) * n + j, b = i * n + j;
        m > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    });
    return add(pos, uv, idx, mat, name);
  }

  const R = sidePath(1), L = sidePath(-1), sides = [[1, R], [-1, L]];

  // ---------- ผิวจราจร ----------
  const edge = (path, m, z0, z1, o) => path.filter((p) => p.x < 16 && p.z >= z0 && p.z <= z1).map((p) => { const [x, z] = at(p, o); return [m * x, z]; });
  const throat = (z0, z1, o = .1) => {
    const r = edge(R, 1, z0, z1, o), l = edge(L, -1, z0, z1, o).reverse();
    for (const e of [r, l]) { const lo = e === r ? 0 : e.length - 1, hi = e.length - 1 - lo; e[lo] = [e[lo][0], z0]; e[hi] = [e[hi][0], z1]; }
    return [...r, ...l];
  };
  const PF = 3.95;
  area(throat(JOINT - .1, PF), .6, roadH, M.pave, 'พื้นคอนกรีตพิมพ์ลายพัด', { uv: 2.8 });
  area(throat(-61, JOINT - .1), 1, roadH, M.slab, 'ถนนคอนกรีตในหมู่บ้าน', { uv: 3 });
  const far = [], near = (path, m) => path.filter((p) => p.z > PF && p.x > 7.5).map((p) => { const [x, z] = at(p, .1); return [m * x, z]; });
  for (let x = -X_END; x <= X_END; x += 1) far.push(offK(x, ROAD_W + .1));
  const nr = near(R, 1), nl = near(L, -1); nr[0][1] = PF; nl[0][1] = PF;
  area([...nr, ...far.slice().reverse(), ...nl.slice().reverse()], .5, roadH, M.road, 'ถนนใหญ่ (แอสฟัลต์)', { uv: 4 });
  const pf = edge(R, 1, PF, 5.75, -.02), pl = edge(L, -1, PF, 5.9, -.02).reverse();
  area([...pf, ...pl], .6, (x, z) => roadH(x, z) + .008, M.patch, 'แอสฟัลต์ปะหน้าทางเข้า', { uv: 2 });

  // แอสฟัลต์ปูทับด้านใน: เป็นเนินสูงสุด ~15 ซม. ขอบขรุขระ เว้นร่องข้างขอบทาง
  const oh = (x, z) => roadH(x, z) + hump(x, z);
  const oz0 = (x) => -13.8 + x * .05, ov = [];
  const re = R.filter((p) => p.z > oz0(6) && p.z < JOINT - .05), le = L.filter((p) => p.z > oz0(-6) && p.z < JOINT - .05);
  re.forEach((p) => { const [x, z] = at(p, -.2 - .06 * noise(p.s * 3, 1)); ov.push([x, z]); });
  for (let x = 6; x > -5.4; x -= .25) ov.push([x, JOINT + .08 * noise(x * .7, 3) + .04 * noise(x * 3, 5)]);
  le.reverse().forEach((p) => { const [x, z] = at(p, -.2 - .06 * noise(p.s * 3, 9)); ov.push([-x, z]); });
  for (let x = -5.3; x < 5.9; x += .25) ov.push([x, asphaltEnd(x)]);
  area(ov, .6, oh, M.patch, 'เนินแอสฟัลต์ปูทับ', { uv: 2, skirt: .04 });

  // รอยต่อแผ่นคอนกรีต + คานคอนกรีตคั่นลายพัด
  const strip = (x0, x1, z0, z1, mat, hf = roadH, y = .003) => {
    const pos = [], uv = [], idx = [], n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, 0) / .5));
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); for (const z of [z0, z1]) { pos.push(x, hf(x, z) + y, z); uv.push(x / 2, z / 2); } if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
    add(pos, uv, idx, mat, '');
  };
  const band = M.plain.clone(); band.polygonOffset = true; band.polygonOffsetFactor = band.polygonOffsetUnits = -2; band.color.set(0xffffff);
  for (const z of [-1.3, -4.4]) for (const m of [1, -1]) strip(m * 1.9, m * (z < -4 ? 7.7 : 7.95), z, z + .42, band);
  for (let z = -17; z > -60; z -= 5) strip(-5.7, 6.3, z, z + .025, M.dark);
  for (let z = -14.2; z > -60; z -= 1) strip(-.012, .012, z - 1, z, M.dark);

  // เส้นจราจรเหลือง: เส้นขอบเว้นช่วงหน้าประตู, เส้นที่สองต่อเนื่อง, เส้นกลางคู่ประ
  const kline = (d, w, from, to, dash) => {
    let run = [], s = 0; const flush = () => { if (run.length > 1) ribbon(run, 1, () => [[-w / 2, 0], [w / 2, 0]], M.line, ''); run = []; };
    let prev;
    for (let x = from; x <= to; x += .25) {
      const [px, pz] = offK(x, d), [qx, qz] = offK(x + .1, d), l = Math.hypot(qx - px, qz - pz);
      if (prev) s += Math.hypot(px - prev[0], pz - prev[1]); prev = [px, pz];
      if (dash && s % 5 > 2.2) { flush(); continue; }
      run.push({ x: px, z: pz, nx: (qz - pz) / l, nz: -(qx - px) / l, s });
    }
    flush();
  };
  const L0 = G.children.length;
  kline(LINE_IN, .13, -X_END, -9.6); kline(LINE_IN, .13, -8.2, 8.2); kline(LINE_IN, .13, 9.6, X_END); kline(2.75, .13, -X_END, X_END);
  kline(7.2, .11, -X_END, X_END, true); kline(7.5, .11, -X_END, X_END, true); kline(ROAD_W - .6, .12, -X_END, X_END);
  G.children.slice(L0).forEach((mesh) => {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, roadH(p.getX(i), p.getZ(i)) + .006);
  });

  // ---------- ขอบทาง ทางเท้า เนินหญ้า กำแพงเตี้ย ----------
  const kerbProf = (p) => [[0, p.h - .3], [0, p.h + p.rise - .025], [.03, p.h + p.rise], [.17, p.h + p.rise]];
  for (const [m, path] of sides) {
    const cut = (f) => { const r = []; path.forEach((p, i) => { if (f(p) || (i && f(path[i - 1]))) r.push(p); }); return r; };
    const painted = (p) => p.z > -12 && p.x < 15;
    ribbon(cut((p) => p.z <= -12), m, kerbProf, M.plain, 'ขอบทาง', 2);
    ribbon(cut(painted), m, kerbProf, M.kerbOrange, 'ขอบทางทาสีส้ม–ขาว', 2, .5);
    ribbon(cut((p) => p.x >= 15), m, kerbProf, M.plain, 'ขอบทาง', 2);
    const prof = (p) => { const a = [[.17, p.h + p.rise]]; for (let i = 0; i <= 10; i++) { const o = lerp(.19, p.w, i / 10); a.push([o, walkTop(p, o)]); } return a; };
    ribbon(cut((p) => p.x < 14), m, prof, M.walk, 'ฟุตบาททางเดิน', 4, 4);
    ribbon(cut((p) => p.x >= 14), m, prof, M.grass, 'เนินหญ้าริมถนน', 3, 3);
    ribbon(path, m, (p) => [[p.w, walkTop(p, p.w)], [p.w, -1.6]], M.plain, '', 2, 2);
    // กำแพงกันดินเตี้ย เริ่มจากเสาราวสะพาน เลาะหลังเนินหญ้า
    ribbon(cut((p) => p.z > 3.6 && p.x > 7.9), m, (p) => {
      const b = walkTop(p, p.w - .12), t = b + lerp(.36, .24, smooth(12, 30, p.x));
      return [[p.w - .14, b - .1], [p.w - .14, t], [p.w + .14, t], [p.w + .14, -.2]];
    }, M.plain, 'กำแพงกันดินเตี้ย', 2, 2);

    // ฝาท่อบนทางเท้าด้านใน
    const lid = path.find((p) => p.z > -11.6);
    for (const [o, c] of m > 0 ? [[.95, M.dark]] : [[.6, band], [1.25, band]]) {
      const seg = path.filter((p) => p.s >= lid.s && p.s <= lid.s + .85);
      ribbon(seg, m, (p) => [[o - .34, walkTop(p, o - .34) + .003], [o + .29, walkTop(p, o + .29) + .003]], c, '', 2, 2);
    }

    // ---------- พื้นดินหลังทางเท้า + คูน้ำ ----------
    const outer = path.map((p) => { const [x, z] = at(p, p.w - .08); return [m * x, z]; });
    const zF = (x) => K(x) - 5.9;
    const dig = (x, z) => { const q = zF(x) - z; return smooth(0, 1.8, q) * (1 - smooth(4, 5.8, q)); };
    const hT = (x, z) => .19 + .045 * noise(x * .3, z * .3) - .02 - 1.45 * dig(x, z) + (dig(x, z) > .05 ? .06 * noise(x * 2.3, z * 2.3) : 0);
    area([...outer, [m * X_END, -61]], .8, hT, M.terrain, 'สนามหญ้า / ตลิ่งคูน้ำ', {
      uv: 3, col: (x, z) => { const d = dig(x, z), n = noise(x * 1.4, z * 1.4) * .1; return d > .06 ? [1.05 + n, .98 + n, 1.0 + n] : [1 + n, 1 + n, .95 + n]; },
    });
  }
  // ผิวน้ำในคู
  const wpos = [], widx = [];
  for (const m of [1, -1]) for (let i = 0; i <= 50; i++) {
    const x = m * (10.4 + i), b = wpos.length / 3;
    wpos.push(x, -.98, K(x) - 7, x, -.98, K(x) - 10.8);
    if (i) m > 0 ? widx.push(b - 2, b, b - 1, b - 1, b, b + 1) : widx.push(b - 2, b - 1, b, b - 1, b + 1, b);
  }
  add(wpos, new Array(wpos.length / 3 * 2).fill(0), widx, std({ color: 0x2c3a34, roughness: .12, metalness: .3, side: 2 }), 'ผิวน้ำในคู');

  // ---------- ฝั่งตรงข้ามถนนใหญ่ ----------
  const fp = []; let fs = 0;
  for (let x = -X_END; x <= X_END; x += .5) {
    const [a, b] = offK(x, ROAD_W), [c, d] = offK(x + .1, ROAD_W), l = Math.hypot(c - a, d - b);
    if (fp.length) fs += Math.hypot(a - fp.at(-1).x, b - fp.at(-1).z);
    fp.push({ x: a, z: b, nx: -(d - b) / l, nz: (c - a) / l, s: fs, h: 0, rise: .18, w: 3.2 });
  }
  const g1 = ribbon(fp, -1, (p) => kerbProf(p), M.plain, 'ขอบทางฝั่งตรงข้าม', 2);
  const g2 = ribbon(fp, -1, (p) => [[.17, .17], [1.7, .2]], M.walk, 'ทางเท้าฝั่งตรงข้าม', 4, 4);
  const g3 = ribbon(fp, -1, (p) => [[1.7, .2], [4, .3], [9, .32]], M.grass, 'เนินหญ้าฝั่งตรงข้าม', 3, 3);
  for (const g of [g1, g2, g3]) { // ribbon กลับด้าน x ให้ จึงคืนค่าเดิม
    const p = g.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
    g.geometry.computeVertexNormals();
    const t = tris.find((q) => q.name === g.userData.name); t.pos = Array.from(p.array);
  }

  const back = []; for (let x = -X_END; x <= X_END; x += 2) back.push(offK(x, ROAD_W + 8.6));
  area([...back, [72, 100], [-72, 100]], 3, () => .3, M.terrain, 'สนามหญ้า', { uv: 3 });

  // ---------- เกาะกลางรอบป้อม ----------
  const isl = islandPath(1.95, 1.5, -6.05, 2.6, 1.6);
  isl.forEach((p) => { p.h = roadH(p.x, p.z); p.rise = .19; });
  ribbon(isl, 1, (p) => kerbProf(p), M.kerbRed, 'ขอบเกาะกลาง ทาสีแดง–ขาว', 1.7, .5);
  area(isl.slice(0, -1).map((p) => at(p, .16)), .5, (x, z) => roadH(x, z) + .185, std({ map: T.concrete(0), vertexColors: true, color: 0xa39a88 }), 'เกาะกลาง', { uv: 2 });

  // ---------- ตัววัดระดับ: หาผิวบนสุดที่ตำแหน่ง (x,z) ----------
  const bins = new Map(), key = (i, j) => i * 4096 + j;
  tris.forEach((t) => {
    for (let i = 0; i < t.idx.length; i += 3) {
      const [a, b, c] = [t.idx[i] * 3, t.idx[i + 1] * 3, t.idx[i + 2] * 3], p = t.pos;
      const den = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]); if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.floor(Math.min(p[a], p[b], p[c])), x1 = Math.floor(Math.max(p[a], p[b], p[c])), z0 = Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2])), z1 = Math.floor(Math.max(p[a + 2], p[b + 2], p[c + 2]));
      const rec = [p, a, b, c, den, t.name];
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = key(x + 500, z + 500); bins.has(k) ? bins.get(k).push(rec) : bins.set(k, [rec]); }
    }
  });
  function sample(x, z) {
    let best = null;
    for (const [p, a, b, c, den, name] of bins.get(key(Math.floor(x) + 500, Math.floor(z) + 500)) || []) {
      const u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / den, v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / den, w = 1 - u - v;
      if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue;
      const y = u * p[a + 1] + v * p[b + 1] + w * p[c + 1]; if (!best || y > best.y) best = { y, name };
    }
    return best;
  }
  const base = (x, z) => z > PF ? roadH(x, z) + .008 : z < JOINT ? oh(x, z) : roadH(x, z); // ผิวเดิมก่อนถม
  return { G, sample, R, L, isl, at, area, M, base, over: hump };
}

// เกาะหัวท้ายมนเป็นครึ่งวงรี: bf, bb = ความลึกของส่วนโค้งด้านหน้า/หลัง
export function islandPath(hx, zf, zb, bf, bb) {
  const pts = [], arc = (cz, b, a0) => { for (let i = 0; i <= 18; i++) { const a = a0 + i / 18 * Math.PI / 2; pts.push([hx * Math.cos(a), cz + b * Math.sin(a)]); } };
  const line = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .3); for (let i = 1; i < n; i++) pts.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n)]); };
  arc(zf - bf, bf, 0); pts.pop(); arc(zf - bf, bf, Math.PI / 2); line(-hx, zf - bf, -hx, zb + bb);
  arc(zb + bb, bb, Math.PI); pts.pop(); arc(zb + bb, bb, Math.PI * 1.5); line(hx, zb + bb, hx, zf - bf);
  pts.push(pts[0]);
  const n = pts.length - 1; let s = 0;
  return pts.map(([x, z], i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n === 0 ? 0 : (i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    return { x, z, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l, s };
  });
}
