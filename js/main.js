import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { buildGround, K, dK } from './ground.js';
import { buildStructures } from './structures.js';
import { createDesigner } from './designer.js';

const $ = (id) => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const narrow = matchMedia('(max-width:820px)'); let small = narrow.matches; narrow.onchange = () => { small = narrow.matches; }; // เปลี่ยนเมื่อหมุนจอ
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
if (small) { $('panel').open = false; }
await Promise.race([document.fonts?.load('600 40px Anuphan', 'นิติบุคคล'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true }); }
catch (e) { $('load').textContent = 'เบราว์เซอร์นี้ไม่รองรับ WebGL จึงแสดงฉาก 3D ไม่ได้'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, .1, 400);
const controls = new OrbitControls(camera, $('view')); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * .53; controls.minDistance = .8; controls.maxDistance = 95; controls.zoomToCursor = true;

const ground = buildGround(), S = buildStructures(ground); scene.add(ground.G, S.root);
const hemi = new THREE.HemisphereLight(0xdcebf7, 0x8c8064, 1.5), sun = new THREE.DirectionalLight(0xfff0d6, 3.1);
sun.position.set(-26, 30, 24); sun.target.position.set(0, 0, -3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26, near: 1, far: 100 }); scene.add(hemi, sun, sun.target);
const sky = (stops) => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); stops.forEach((s, i) => q.addColorStop(i / (stops.length - 1), s)); g.fillStyle = q; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const skyDay = sky(['#8db4d2', '#c9dae3', '#dfe3dc']), skyNight = sky(['#05070e', '#0b101d', '#151a26']);

// วาดเฉพาะเมื่อมีการเปลี่ยนแปลง
let dirty = 5; const redraw = (n = 3) => { dirty = Math.max(dirty, n); }, reshadow = () => { renderer.shadowMap.needsUpdate = true; redraw(); };

// ---------- โหมดระบายสีตามระดับ ----------
let k = 1;
const tintMat = new THREE.ShaderMaterial({
  side: 2, uniforms: { k: { value: 1 } },
  vertexShader: 'varying float h; varying vec3 n; void main(){ h=position.y; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying float h; varying vec3 n;
  vec3 ramp(float x){ vec3 c=mix(vec3(.11,.31,.47),vec3(.31,.58,.72),smoothstep(-1.2,-.1,x));
    c=mix(c,vec3(.91,.89,.78),smoothstep(-.04,0.,x)); c=mix(c,vec3(.56,.75,.42),smoothstep(0.,.13,x)); c=mix(c,vec3(.94,.70,.24),smoothstep(.13,.24,x)); c=mix(c,vec3(.85,.33,.17),smoothstep(.24,.37,x)); return mix(c,vec3(.55,.11,.25),smoothstep(.37,.55,x)); }
  void main(){ vec3 c=ramp(h); float s=h/.05, w=fwidth(s), d=abs(fract(s-.5)-.5); float l=(1.-smoothstep(0.,1.3*w,d))*(1.-smoothstep(.25,.7,w));
    c*=.72+.28*abs(normalize(n).y*.6+normalize(n).z*.6); gl_FragColor=vec4(mix(c,c*.45,l*.8),1.); }`,
});
ground.G.children.forEach((m) => { m.userData.mat = m.material; });
let tinted = false;
function tint(on) { tinted = on; ground.G.children.forEach((m) => { if (m.userData.keep) return; m.material = on ? tintMat : m.userData.mat; if (!m.userData.name && [0xd9ac45].includes(m.userData.mat.color?.getHex())) m.visible = !on; }); $('legend').hidden = !on; redraw(); }

// ของที่ย้ายได้ (กรวย รั้วล้อ รถ) ยกตามผิวที่ถม ส่วนเสา ตู้ไม้กั้น และเสากล้องอยู่ที่เดิม จึงเห็นว่าจมเท่าไร
let design = null;
const lift = (o) => { if (!design || !o.parent.userData.movable) return 0; const { x, z } = o.position, s = ground.sample(x, z); return /ถม/.test(s?.name) ? design.fill.thick(x, z) : 0; };
function setK(v) {
  k = v; ground.G.scale.y = v; S.lifts.forEach(([o, y]) => { o.position.y = (y + lift(o)) * v; }); S.parts.roof.position.y = .16 * (v - 1);
  $('kval').textContent = '×' + v; $('k').value = v; reshadow();
}
function setNight(on) {
  document.body.classList.toggle('night', on); scene.background = on ? skyNight : skyDay; scene.fog = new THREE.Fog(on ? 0x10151f : 0xd3dfe3, 70, 190);
  hemi.intensity = on ? .32 : 1.9; hemi.color.set(on ? 0x8fa3cc : 0xdcebf7); sun.intensity = on ? 0 : 3.1; sun.castShadow = !on; renderer.toneMappingExposure = on ? 1.05 : .95;
  S.lights.forEach((l) => { if (l.light) { l.light.intensity = on ? l.power : 0; l.light.visible = on; } else l.sprite.visible = on; });
  S.emissive.forEach((m) => { const g = m.userData.glow || [0, 2.4]; m.emissiveIntensity = g[on ? 1 : 0]; }); drawSection(); reshadow();
}

// ---------- มุมกล้อง ----------
const feats = [
  ['ป้อมยาม', [-5.2, 2.6, 5], [0, 1.7, -2.2], [0, 5, -2.7]],
  ['ถนนเข้า–ออกทั้งสองฝั่ง', [0, 5, 17.5], [0, .3, -2], [-5, .5, 0]],
  ['ไม้กั้นและกล้องอ่านป้ายทะเบียน', [-6.4, 2.1, 1.6], [-2.4, .8, -3.6], [-2.3, 1.5, -3.5]],
  ['ฟุตบาททางเดิน', [-10.9, 2.3, 8], [-8.8, .1, -1], [-8.9, .6, -1.6]],
  ['หลังคา เสาเหล็ก และฐานปูน', [5.7, .75, 3.2], [7.8, .5, 1], [7.64, .75, 1.4]],
  ['โค้งถนนหน้าหมู่บ้าน', [22, 17, 35], [-3, 0, 9], [0, .4, 12.4]],
];
const shots = [
  ['หน้าตรง', [0, 1.5, 18.2], [0, 1.9, 1], 82], ['โค้งซ้าย', [13.4, 1.7, 8.8], [-6, 1.9, 2.6], 67], ['โค้งขวา', [-12.4, 1.7, 9], [5, 1.4, 3.3], 67],
  ['ฝั่งขาเข้า', [-7, 1.6, -14.6], [-1.6, 1.7, -1], 67], ['ฝั่งขาออก', [7, 1.6, -15], [1.6, 1.6, -1], 67], ['เสาและราว', [3.2, 1.6, 5.5], [-9.6, .7, 2.3], 36],
];
let fly = null;
function go(p, t, fov = 48) {
  views.length = 0; const a = camera.aspect < .8 && fov === 48 ? 1.45 : 1, T = V(...t), P = V(...p).sub(T).multiplyScalar(a).add(T);
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, P, T, fov, s: performance.now(), d: calm ? 1 : 1300 }; $('tip').hidden = true; redraw();
}
const btn = (parent, html, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.onclick = () => fn(b); parent.append(b); return b; };
const fb = feats.map((f, i) => btn($('feats'), `<b>${i + 1}</b><span>${f[0]}</span>`, () => { fb.forEach((x, j) => x.setAttribute('aria-current', i === j)); if (i === 5) showSection(2); if (i === 1) showSection(1); if (i === 3) showSection(0); go(f[1], f[2]); if (small) $('panel').open = false; }));
shots.forEach((s) => btn($('shots'), s[0], () => { go(s[1], s[2], s[3]); if (small) $('panel').open = false; }));

// ---------- ป้ายในฉาก ----------
const tags = [], cm = (y) => { const c = Math.round(y * 100); return (c > 0 ? '+' : c < 0 ? '−' : '±') + Math.abs(c) + ' ซม.'; };
const tag = (cls, html, pos, near) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; $('labels').append(e); tags.push({ e, pos, near }); };
feats.forEach((f, i) => tag('tag', `<b>${i + 1}</b>`, V(...f[3]), 90));
const levels = [[-5, 6.4], [-5, -1.6], [-8.9, -1.6], [-8.9, 3], [5, -1.6], [8.9, -1.6], [-4, -8.5], [-4, -11], [4, -11], [-4, -16.5], [-16, K(-16) - 1.6], [18, K(18) - 1.6], [-13.4, -1], [-6, K(-6) + 7.3], [0, -5.2], [7.4, -10]];
levels.forEach(([x, z]) => { const y = ground.sample(x, z)?.y ?? 0; tag('lvl', cm(y), V(x, y, z), 26); tags.at(-1).xz = [x, z]; });
const refreshLevels = () => tags.forEach((t) => { if (t.xz) { t.pos.y = ground.sample(...t.xz)?.y ?? 0; t.e.textContent = cm(t.pos.y); } });
const v = V(0, 0, 0);
function placeTags() {
  const on = $('lab').checked, w = innerWidth, h = innerHeight;
  for (const t of tags) {
    v.copy(t.pos); if (t.near < 50) v.y *= k; const d = v.distanceTo(camera.position); v.project(camera);
    const vis = on && v.z < 1 && d < t.near && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; t.e.style.display = vis ? '' : 'none';
    if (vis) t.e.style.transform = `translate(${(v.x + 1) / 2 * w}px,${(1 - v.y) / 2 * h}px) translate(-50%,${t.near < 50 ? '-130%' : '-50%'})`;
  }
}

// ---------- รูปตัด ----------
const cx = -21, cs = dK(cx), cl = Math.hypot(1, cs), cut3 = (u) => [cx - cs / cl * u, K(cx) + u / cl]; // ตั้งฉากกับแนวโค้ง
const cuts = [
  { name: 'ก–ก′ ขวางประตู', from: -16, to: 16, at: (u) => [u, -1.6], marks: [[-13.4, 'คูน้ำ'], [-9.3, 'ฟุตบาท'], [-5, 'เลนเข้า'], [0, 'เกาะป้อม'], [5, 'เลนออก'], [9.3, 'ฟุตบาท'], [13.4, 'คูน้ำ']] },
  { name: 'ข–ข′ ตามเลนเข้า', from: -22, to: 22, at: (u) => [-4, -u], marks: [[-21, 'ฝั่งตรงข้าม'], [-13.4, 'กลางถนนใหญ่'], [-6.1, 'ริมถนน'], [-1, 'สันประตู'], [8.2, 'แอ่ง'], [11, 'สันเนิน'], [18, 'ถนนใน']] },
  { name: 'ค–ค′ ขวางโค้งถนน', from: 17, to: -14, at: cut3, marks: [[16.2, 'ทางเท้าตรงข้าม'], [7.3, 'กลางถนน'], [.25, 'ริมถนน'], [-1.5, 'เนินหญ้า'], [-3.4, 'กำแพง'], [-8.8, 'คูน้ำ']] },
];
const kind = (n) => n.replace(/ หนา .*/, ''); // ผิวถมที่หนาต่างกันนับเป็นผืนเดียว
const color = (n) => /ผิวที่ถม/.test(n) ? '#4f5464' : /แอสฟัลต์/.test(n) ? '#6d7278' : /ลายพัด/.test(n) ? '#b98474' : /หญ้า|ตลิ่ง/.test(n) ? '#7d8a4c' : /น้ำ/.test(n) ? '#3f6f86' : /ส้ม/.test(n) ? '#d9925f' : /แดง/.test(n) ? '#8d2f36' : '#a8a292';
const lineGeo = new THREE.BufferGeometry(), cutLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xff2e63, depthTest: false, transparent: true })); cutLine.renderOrder = 9; scene.add(cutLine);
const dot = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff2e63, depthTest: false, transparent: true })); dot.renderOrder = 10; dot.visible = false; scene.add(dot);
const bar = new THREE.Line(new THREE.BufferGeometry(), cutLine.material); bar.renderOrder = 9; bar.visible = false; scene.add(bar);
let cur = 0, data = [], barZ = null;
const tb = cuts.map((c, i) => btn($('tabs'), c.name, () => { showSection(i); $('section').open = true; }));
const FILL = 3;
tb.push(btn($('tabs'), 'ออกแบบการถม', () => { showSection(FILL); $('section').open = true; }));
design = createDesigner(ground, S, {
  onShow(on) { $('showfill').checked = on; },
  onChange() { $('showfill').disabled = !design.any; $('fillnote').textContent = design.any ? 'ปรับความหนาแต่ละจุดได้' : 'ยังไม่ได้ใส่ความหนา'; ground.G.children.forEach((m) => { if (tinted && m.userData.mat) m.material = tintMat; }); setK(k); refreshLevels(); if (cur === FILL) fillLine(); else drawSection(); drawBar(); },
  onActive(z) { barZ = z; drawBar(); },
  onView(i) { if (i === 1) go([0, 20, 14.5], [0, 0, 10.5]); else if (i === 2) go([0, 24, -5.5], [0, 0, -9.5]); },
});
$('section').append(design.el);
function drawBar() { // เส้นขวางถนนใน 3D ตรงกับจุดที่กำลังแก้
  bar.visible = barZ != null && cur === FILL && $('section').open; redraw(); if (!bar.visible) return;
  const p = []; if (Array.isArray(barZ)) for (const [x, z] of barZ) { const s = ground.sample(x, z); if (s) p.push(x, s.y * k + .03, z); }
  else for (let x = -12; x <= 12; x += .1) { const s = ground.sample(x, barZ); if (s) p.push(x, s.y * k + .02, barZ); }
  bar.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bar.geometry.computeBoundingSphere();
}
function fillLine() { data = []; for (let z = 6.6; z > -18; z -= .05) { const s = ground.sample(-5, z); if (s) data.push({ x: -5, z, y: s.y }); } updateCut(); }
function showSection(i) { cur = i; document.body.classList.toggle('filling', i === FILL); drawSection(); drawBar(); }
function drawSection() {
  tb.forEach((b, i) => b.setAttribute('aria-pressed', i === cur));
  if (cur === FILL) { design.draw(); fillLine(); return; }
  const c = cuts[cur], N = 620, W = Math.max(320, $('chart').clientWidth - 16 || 700), H = small ? 140 : 172, dir = Math.sign(c.to - c.from), len = Math.abs(c.to - c.from);
  data = []; for (let i = 0; i <= N; i++) { const u = c.from + (c.to - c.from) * i / N, [x, z] = c.at(u), s = ground.sample(x, z); if (s) data.push({ u, x, z, y: s.y, n: s.name }); }
  const lo = Math.min(...data.map((d) => d.y), -.12) - .08, hi = Math.max(...data.map((d) => d.y)) + .02, top = 44, bot = H - 22;
  const X = (u) => 8 + (u - c.from) * dir / len * (W - 16), Y = (y) => bot - (y - lo) / (hi - lo) * (bot - top), ve = ((bot - top) / (hi - lo)) / ((W - 16) / len);
  let s = '', run = [data[0]];
  for (let i = 1; i <= data.length; i++) { const d = data[i]; if (!d || kind(d.n) !== kind(run[0].n)) { if (d) run.push(d); s += `<path d="M${X(run[0].u)},${bot} ${run.map((p) => `L${X(p.u).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')} L${X(run.at(-1).u)},${bot}Z" fill="${color(run[0].n)}"/>`; run = d ? [d] : []; } else run.push(d); }
  s += `<path d="${data.map((p, i) => `${i ? 'L' : 'M'}${X(p.u).toFixed(1)},${Y(p.y).toFixed(1)}`).join('')}" fill="none" stroke="var(--ink)" stroke-width="1.5"/><line x1="8" x2="${W - 8}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink)" stroke-dasharray="3 4" opacity=".55"/>`;
  c.marks.forEach(([u, t], i) => {
    const [x, z] = c.at(u), y = ground.sample(x, z)?.y ?? 0, px = X(u), row = W < 620 && i % 2 ? 1 : 0, a = px < 50 ? 'start' : px > W - 50 ? 'end' : 'middle';
    s += `<line x1="${px}" x2="${px}" y1="${row ? 40 : 30}" y2="${Y(y)}" stroke="var(--sub)" stroke-width=".8"/>`;
    s += W < 620 ? `<text class="h" x="${px}" y="${row ? 32 : 14}" text-anchor="${a}">${cm(y).replace(' ซม.', '')}</text>` : `<text class="s" x="${px}" y="12" text-anchor="${a}">${t}</text><text class="h" x="${px}" y="27" text-anchor="${a}">${cm(y)}</text>`;
  });
  s += `<g id="cur" visibility="hidden"><line y1="30" y2="${bot}" stroke="#ff2e63" stroke-width="1.5"/><circle r="4" fill="#ff2e63"/></g><text class="s" x="8" y="${H - 5}">ระยะ ${len.toFixed(0)} ม.</text><text class="s" x="${W - 8}" y="${H - 5}" text-anchor="end">แกนตั้งขยาย ${ve.toFixed(1)} เท่า</text>`;
  $('chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="รูปตัด ${c.name}">${s}</svg>`;
  const svg = $('chart').firstChild;
  svg.onpointermove = (e) => {
    const r = svg.getBoundingClientRect(), u = c.from + Math.min(1, Math.max(0, ((e.clientX - r.left) / r.width * W - 8) / (W - 16))) * (c.to - c.from), d = data.reduce((a, b) => Math.abs(b.u - u) < Math.abs(a.u - u) ? b : a), g = svg.querySelector('#cur');
    g.setAttribute('visibility', 'visible'); g.firstChild.setAttribute('x1', X(d.u)); g.firstChild.setAttribute('x2', X(d.u)); g.lastChild.setAttribute('cx', X(d.u)); g.lastChild.setAttribute('cy', Y(d.y));
    dot.position.set(d.x, d.y * k, d.z); dot.visible = true; tip(e, d.y, d.n); redraw();
  };
  svg.onpointerleave = () => { svg.querySelector('#cur').setAttribute('visibility', 'hidden'); dot.visible = false; $('tip').hidden = true; redraw(); };
  updateCut();
}
function updateCut() { lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(data.flatMap((d) => [d.x, d.y * k + .02, d.z]), 3)); lineGeo.computeBoundingSphere(); cutLine.visible = $('section').open; redraw(); }

// ---------- ชี้เพื่ออ่านระดับ ----------
function tip(e, y, name) {
  const t = $('tip'); t.hidden = false; t.innerHTML = `<strong>${cm(y)}</strong>${name}`;
  const w = t.offsetWidth, x = Math.min(innerWidth - w - 8, e.clientX + 14); t.style.transform = `translate(${x}px,${Math.max(8, e.clientY - 58)}px)`;
}
// เดินตามรังสีแล้วเทียบกับระดับพื้น (เร็วกว่าการ raycast สามเหลี่ยมทั้งหมด)
const ray = new THREE.Raycaster();
function pick(e) {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -.002) return null;
  let t = Math.max(0, (1.6 * k - o.y) / d.y); const end = Math.min(120, (-1.6 * k - o.y) / d.y), st = .03 / Math.max(.15, -d.y);
  for (; t < end; t += st) { const s = ground.sample(o.x + d.x * t, o.z + d.z * t); if (s && o.y + d.y * t <= s.y * k) return s; }
  return null;
}
// ---------- คลิกเพื่อซูมเข้า คลิกขวาเพื่อซูมออก ----------
const views = []; // มุมก่อนซูมแต่ละครั้ง ใช้ย้อนกลับเมื่อคลิกขวา
function hitList() { const a = []; scene.traverseVisible((o) => { if (o.isMesh && o !== dot) a.push(o); }); return a; }
function flyTo(P, T, fov, after) { fly = { p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, P, T, fov, s: performance.now(), d: calm ? 1 : 650, after }; $('tip').hidden = true; redraw(); }
function freeCentre() { // กลางพื้นที่ที่แผงควบคุมไม่ได้บัง
  let x0 = 0, y0 = 0, y1 = innerHeight; const p = $('panel').getBoundingClientRect(), s = $('section').getBoundingClientRect();
  if (small) y0 = p.bottom; else if ($('panel').open) x0 = p.right;
  if (s.height > 80) y1 = s.top;
  return y1 - y0 < 80 ? null : new THREE.Vector2((x0 + innerWidth) / innerWidth - 1, 1 - (y0 + y1) / innerHeight);
}
function zoomIn(e) {
  camera.updateMatrixWorld(); const at = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), objs = hitList();
  ray.near = 0; ray.far = Infinity; ray.setFromCamera(at, camera); const h = ray.intersectObjects(objs, false)[0]; if (!h) return; // คลิกโดนท้องฟ้า
  const dist = Math.min(h.distance, Math.max(1.4, h.distance * .4)), fwd = camera.getWorldDirection(V(0, 0, 0)), aim = ray.ray.direction.clone(), c = freeCentre();
  if (c) { // เลื่อนจุดที่คลิกมากลางจอ ถ้ามุมใหม่ไม่มีอะไรบัง
    ray.setFromCamera(c, camera); const d = ray.ray.direction.clone(); ray.set(h.point.clone().addScaledVector(d, -.03), d.clone().negate()); ray.far = dist;
    if (!ray.intersectObjects(objs, false).length) aim.copy(d); ray.far = Infinity;
  }
  const P = h.point.clone().addScaledVector(aim, -dist); views.push([camera.position.clone(), controls.target.clone(), camera.fov]);
  flyTo(P, P.clone().addScaledVector(fwd, Math.max(1, dist)), camera.fov, () => { const q = h.point.clone().project(camera), s = ground.sample(h.point.x, h.point.z); if (s && Math.abs(s.y * k - h.point.y) < .06 * k) tip({ clientX: (q.x + 1) / 2 * innerWidth, clientY: (1 - q.y) / 2 * innerHeight }, s.y, s.name); });
}
function zoomOut() {
  const p = views.pop(); if (p) return flyTo(...p);
  const o = camera.position.clone().sub(controls.target), l = o.length(); flyTo(controls.target.clone().addScaledVector(o, Math.min(controls.maxDistance, l * 2) / l), controls.target.clone(), camera.fov);
}
$('view').addEventListener('wheel', () => { views.length = 0; fly = null; }, { passive: true });
$('view').addEventListener('contextmenu', (e) => e.preventDefault());
let touches = 0; // การหนีบสองนิ้วต้องไม่นับเป็นการแตะ
let pend = null, down = false;
$('view').addEventListener('pointermove', (e) => { if (!down && e.pointerType !== 'touch') { pend = e; redraw(1); } });
$('view').addEventListener('pointerdown', (e) => { touches = e.isPrimary ? 1 : touches + 1; down = [e.clientX, e.clientY, false]; $('tip').hidden = true; fly = null; });
addEventListener('pointermove', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 6) down[2] = true; });
addEventListener('pointercancel', () => { down = false; });
addEventListener('pointerup', (e) => {
  if (down && down[2]) views.length = 0; // หมุนหรือเลื่อนมุมเองแล้ว จึงไม่ย้อนไปมุมเก่า
  else if (down && e.target === $('view') && touches === 1) { if (e.button === 0) zoomIn(e); else if (e.button === 2) zoomOut(); }
  down = false;
});
$('view').addEventListener('pointerleave', () => { $('tip').hidden = true; pend = null; });

// ---------- ปุ่มควบคุมมุมมอง (ใช้นิ้วได้) ----------
let held = null, panMode = false; // held = ปุ่มที่กดค้างอยู่ แตะสั้น ๆ จะขยับหนึ่งช่วง
function hold(b) {
  const a = b.dataset.hold; fly = null; $('tip').hidden = true; camera.updateMatrixWorld(); let c = null;
  if (a === 'in' || a === 'out') { // ซูมเข้าหาสิ่งที่เห็นอยู่กลางพื้นที่ว่าง
    ray.near = 0; ray.far = Infinity; ray.setFromCamera(freeCentre() || new THREE.Vector2(0, 0), camera); const h = ray.intersectObjects(hitList(), false)[0]; c = h && h.distance < 1.3 * camera.position.distanceTo(controls.target) ? h.point : controls.target.clone(); // ถ้ากลางจอเป็นท้องฟ้าหรือของไกล ใช้จุดหมุนเดิม
  }
  if (a === 'in') views.push([camera.position.clone(), controls.target.clone(), camera.fov]); else views.length = 0;
  held = { b, a, c, t: 0, on: true }; b.classList.add('on'); redraw();
}
function release() { if (held) held.on = false; }
function drive(dt) {
  const { a, c } = held, P = camera.position, T = controls.target; held.t += dt;
  if (a === 'in' || a === 'out') {
    const d = P.distanceTo(c), want = a === 'in' ? Math.min(d, Math.max(1, d * Math.exp(-1.5 * dt))) : d * Math.exp(1.5 * dt), f = d > .01 ? want / d : 1;
    if (a === 'in' || want < controls.maxDistance) { const l = P.distanceTo(T); P.sub(c).multiplyScalar(f).add(c); T.copy(P).addScaledVector(camera.getWorldDirection(V(0, 0, 0)), Math.max(1, l * f)); }
  } else {
    const x = a === 'right' ? 1 : a === 'left' ? -1 : 0, y = a === 'up' ? 1 : a === 'down' ? -1 : 0, o = P.clone().sub(T);
    if (panMode) { // เลื่อนไปตามพื้น
      const r = V(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize(), s = Math.min(40, Math.max(3, o.length())) * .8 * dt, m = r.clone().multiplyScalar(x * s).addScaledVector(V(0, 1, 0).cross(r), y * s);
      if (T.clone().add(m).setY(0).length() < 60) { P.add(m); T.add(m); }
    } else { const s = new THREE.Spherical().setFromVector3(o); s.theta += x * .9 * dt; s.phi = Math.min(controls.maxPolarAngle, Math.max(.02, s.phi - y * .9 * dt)); P.copy(T).add(o.setFromSpherical(s)); }
  }
  if (!held.on && held.t >= .26) { held.b.classList.remove('on'); held = null; }
  redraw();
}
const padMore = (on) => { $('pad').classList.toggle('open', on); $('padmore').setAttribute('aria-expanded', on); };
const padNames = () => { $('padmode').textContent = panMode ? 'เลื่อน' : 'หมุน'; $('padmode').setAttribute('aria-label', panMode ? 'ลูกศรใช้เลื่อนอยู่ กดเพื่อเปลี่ยนเป็นหมุน' : 'ลูกศรใช้หมุนอยู่ กดเพื่อเปลี่ยนเป็นเลื่อน'); for (const [k, n] of [['up', 'ขึ้น'], ['down', 'ลง'], ['left', 'ซ้าย'], ['right', 'ขวา']]) { const b = $('pad').querySelector(`[data-hold=${k}]`), w = panMode ? { up: 'เดินหน้า', down: 'ถอยหลัง' }[k] || 'เลื่อน' + n : 'หมุน' + n; b.setAttribute('aria-label', w); b.title = w; } };
const taps = { home: () => go(...home), back: () => zoomOut(), top: () => go([0, 40, -2.9], [0, 0, -3]), front: () => go([0, 3, 17], [0, 1.6, -3], camera.aspect < .8 ? 82 : 62), mode: () => { panMode = !panMode; padNames(); }, more: () => padMore(!$('pad').classList.contains('open')) };
$('pad').querySelectorAll('[data-tap]').forEach((b) => { b.onclick = () => taps[b.dataset.tap](); });
$('pad').querySelectorAll('[data-hold]').forEach((b) => {
  b.onpointerdown = (e) => { if (e.button) return; if (held) held.b.classList.remove('on'); hold(b); b.setPointerCapture(e.pointerId); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = release;
  b.onclick = (e) => { if (!e.detail) { if (held) held.b.classList.remove('on'); hold(b); release(); } }; // กดจากแป้นพิมพ์หรือโปรแกรมอ่านจอ
});
$('pad').addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', release);
padNames(); padMore(innerWidth > 640);

// ---------- ปุ่มควบคุม ----------
$('k').oninput = (e) => { setK(+e.target.value); updateCut(); };
$('tint').onchange = (e) => tint(e.target.checked);
$('night').onchange = (e) => setNight(e.target.checked);
$('roof').onchange = (e) => { S.parts.roof.visible = e.target.checked; reshadow(); };
$('trees').onchange = (e) => { S.parts.trees.visible = e.target.checked; reshadow(); };
for (const n of ['cars', 'cones', 'fences']) $(n).onchange = (e) => { S.parts[n].visible = e.target.checked; reshadow(); };
for (const n of ['roof', 'trees', 'cars', 'cones', 'fences']) S.parts[n].visible = $(n).checked; // เริ่มต้นตามเมนูการแสดงผล (เปิดเฉพาะหลังคา)
reshadow();
$('showfill').onchange = (e) => design.show(e.target.checked);
$('lab').onchange = () => redraw();
$('design').onclick = () => { $('section').open = true; showSection(FILL); fb.forEach((x) => x.setAttribute('aria-current', false)); go([-14.5, 7.5, 14], [1.5, small ? 0 : -3.5, -3.5]); if (small) $('panel').open = false; };
$('section').ontoggle = () => { drawBar(); if ($('section').open) drawSection(); else { cutLine.visible = false; redraw(); } };
let open = 0, goal = 0;
$('gate').onclick = () => { goal = goal ? 0 : 1; $('gate').textContent = goal ? 'ลดไม้กั้น' : 'ยกไม้กั้น'; redraw(); };

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); drawSection(); redraw(); }
addEventListener('resize', resize); controls.addEventListener('change', () => redraw(2));

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const gap = (now - last) / 1000, dt = Math.min(.05, gap); last = now;
  if (fly) {
    const t = Math.min(1, (now - fly.s) / fly.d), e = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    camera.position.lerpVectors(fly.p0, fly.P, e); controls.target.lerpVectors(fly.t0, fly.T, e); camera.fov = fly.f0 + (fly.fov - fly.f0) * e; camera.updateProjectionMatrix(); if (t >= 1) { const f = fly.after; fly = null; if (f) { camera.lookAt(controls.target); camera.updateMatrixWorld(); f(); } } redraw();
  }
  if (held) drive(Math.min(.2, gap));
  if (open !== goal) { const s = calm ? 1 : dt / 1.6; open = goal > open ? Math.min(goal, open + s) : Math.max(goal, open - s); const e = open * open * (3 - 2 * open); S.arms.forEach((a) => { a.rotation.z = e * 1.48; }); reshadow(); }
  controls.update(); if (dirty <= 0) return; dirty--;
  // กันกล้องจมใต้พื้น
  const g = ground.sample(camera.position.x, camera.position.z); if (g && camera.position.y < g.y * k + .25) camera.position.y = g.y * k + .25;
  if (pend) { const s = pick(pend); s ? tip(pend, s.y, s.name) : $('tip').hidden = true; pend = null; }
  renderer.render(scene, camera); placeTags();
}
const home = [[-15, 9.5, 21], [0, .8, -3]];
camera.position.set(...home[0]); controls.target.set(...home[1]); if (camera.aspect && innerWidth < innerHeight) camera.position.multiplyScalar(1.5);
resize(); setNight(false); design.apply(); $('load').remove(); requestAnimationFrame(frame);
window.booth = { design, go, shots, feats, setNight, setK, tint, renderer, ground, camera, controls, S };
