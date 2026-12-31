// เครื่องมือออกแบบความสูงการถม: รูปตัดที่ลากจุดได้ + ช่องกรอกตัวเลข + ผลตรวจ
import { createFill, LEN, SMAX, EXT, zOf, sOfZ, sOf, limitZ, extOf, XE } from './fill.js';
import { createPlan, planDefault } from './plan.js';

const KEY = 'booth-fill-v1', MAX = 100, TOE = -8.6, TOP = -11; // ตำแหน่งโคนและสันเนินแอสฟัลต์หลังป้อม
const OLD = [0, 2.885, 4.785, 8.535, 11.535, 14.835, 15.585, 17.385, 25.085]; // ตำแหน่งจุดอ้างอิงก่อนแก้ขนาดตามสแกน (รุ่น v4)
export function createDesigner(ground, S, { onChange, onActive, onShow, onView }) {
  const fill = createFill(ground), M = S.marks, el = document.createElement('div'); el.id = 'fill';
  const feature = [
    ['เริ่มถม (ห่างเส้นเหลือง 20 ซม.)', 0], ['แนวขอบหลังคาด้านหน้า', sOfZ(M.roofF)], ['ฐานเสาหน้า', sOfZ(M.colF)], ['ขอบป้อมด้านหน้า', sOfZ(M.boothF)], ['ขอบป้อมด้านหลัง', sOfZ(M.boothB)],
    ['ฐานเสาหลัง', sOfZ(M.colB)], ['แนวขอบหลังคาด้านหลัง', sOfZ(M.roofB)], ['รอยต่อลายพัด–แอสฟัลต์', sOfZ(TOE)], ['สันเนินแอสฟัลต์เดิม', sOfZ(TOP)], ['ขอบนอกสุดของแอสฟัลต์', LEN],
  ].map(([name, s]) => ({ name, s, t: 0 }));
  function syncEnds() { // ชื่อจุดหัวท้ายเลื่อนตามขอบเขตที่กำหนด
    feature[0].s = fill.sF; feature[0].name = fill.sF < .05 ? 'เริ่มถม (ห่างเส้นเหลือง 20 ซม.)' : 'ขอบเขตด้านหน้า'; const E = feature[9]; E.s = fill.sB; E.name = Math.abs(fill.sB - sOfZ(limitZ(false, 0))) < .05 ? 'ขอบนอกสุดของแอสฟัลต์' : 'ขอบเขตด้านหลัง';
    for (const [i, z] of [[7, TOE], [8, TOP]]) { const j = sOfZ(z); feature[i].s = j < fill.sB - .2 ? j : (feature[i - 1].s + fill.sB) / 2; }
  }
  // ทุกจุดเป็นข้อมูลชุดเดียวกัน { s: ระยะ (ม.), t: ความหนา (ซม.) } เลื่อน เพิ่ม ลบได้เท่ากันหมด
  const start = (ts) => feature.map((f, i) => ({ s: f.s, t: ts ? ts[i] : 0 })).filter((_, i) => i !== 5); // เสาหลังห่างแนวหลังคาแค่ 40 ซม. ใช้จุดเดียวกัน
  // ค่าเริ่มต้น (ซม.): ลาดขึ้นถึงแนวเสาหน้า ทรงระดับผ่านป้อม ข้ามแอ่งไปหาสันเนินเดิม แล้วลาดลงจนเสมอถนนใน
  const DEFAULT = [0, 13, 14, 16, 16, 16, 14, 10, 2, 0];
  let st = { v: 5, pts: start(DEFAULT), kind: 'asphalt', flood: 30, water: false, front: planDefault(true), back: planDefault(false) };
  const edgeOk = (a, lo) => Array.isArray(a) && a.length >= 2 && a.every((p) => Math.abs(p?.x) <= XE && p.d >= lo - .01 && p.d < 12) && a.map((p) => ({ x: p.x, d: p.d }));
  try {
    const o = JSON.parse(localStorage.getItem(KEY)), ok = (v, hi) => typeof v === 'number' && v >= 0 && v <= hi;
    if (o && !o.pts && o.t?.length === OLD.length) o.pts = [...OLD.map((s, i) => ({ s, t: o.t[i] })), ...(o.extra || [])]; // ค่าที่บันทึกจากเวอร์ชันก่อน
    if (o?.pts && !(o.v >= 3)) { // เดิมขอบหลังเป็นแนวขรุขระตามแอสฟัลต์จริง แปลงเป็นระยะจากแนวตรง
      const old = Array.isArray(o.back) ? o.back : [], z0 = -20, asphaltEnd = (x) => -18.3 + x * .12, sb = OLD[6], s0 = Math.max(...o.pts.map((p) => p.s));
      if (old.every((p) => !p.d)) { o.back = null; const e = 5.085 - asphaltEnd(0); if (Math.abs(s0 - e) < .4) for (const p of o.pts) if (p.s > sb) p.s = sb + (p.s - sb) * (OLD[8] - sb) / (s0 - sb); }
      else o.back = old.map((p) => ({ x: p.x, d: asphaltEnd(p.x) + p.d - z0 }));
    }
    if (o && !(o.v >= 4) && Array.isArray(o.front)) o.front = o.front.every((p) => !p.d) ? null : o.front.map((p) => ({ x: p.x, d: p.d - extOf(true, p.x) })); // เดิมแนวหน้าสุดที่ ±12.4 ม. คงตำแหน่งที่เคยแก้ไว้
    if (o?.pts && !(o.v >= 5) && o.pts.every((p) => typeof p?.s === 'number')) { // ย้ายจุดเดิมไปตำแหน่งเดียวกันบนแบบที่แก้ขนาดแล้ว
      const to = [0, 1, 2, 3, 4, 5, 6, 7, 9].map((i) => feature[i].s), map = (s) => { if (s >= OLD[8]) return to[8] + s - OLD[8]; const i = Math.max(1, OLD.findIndex((v) => s < v)); return Math.max(0, to[i - 1] + (s - OLD[i - 1]) * (to[i] - to[i - 1]) / (OLD[i] - OLD[i - 1])); };
      for (const p of o.pts) p.s = map(p.s);
    }
    if (o?.pts?.length >= 2 && o.pts.every((p) => ok(p.s, SMAX) && ok(p.t, MAX)) && ok(o.flood, 150)) st = { v: 5, pts: !(o.v >= 2) && o.pts.every((p) => !p.t) ? start(DEFAULT) : o.pts.map((p) => ({ s: p.s, t: p.t })), flood: o.flood, kind: o.kind === 'concrete' ? 'concrete' : 'asphalt', water: !!o.water, front: edgeOk(o.front, -1.2) || st.front, back: edgeOk(o.back, -EXT) || st.back };
  } catch { /* ไม่มีค่าที่บันทึกไว้ */ }
  fill.setBounds(st.front, st.back); syncEnds();
  let pts = st.pts, shown = true;
  const show = (on) => { if (on === shown) return; shown = on; fill.show(on); onShow(on); schedule(); }; // ซ่อนเฉพาะในฉาก 3D ค่าที่ออกแบบไม่หาย
  const rebuild = () => { show(true); pts = st.pts.sort((a, b) => a.s - b.s); };
  const nameOf = (p) => feature.find((f) => Math.abs(f.s - p.s) < .051)?.name || 'จุดกำหนดเอง';
  const setT = (p, v) => { show(true); p.t = Math.min(MAX, Math.max(0, Math.round(v * 2) / 2)); };
  const GAPS = .1, clampS = (i, v) => Math.min((pts[i + 1]?.s ?? fill.sB + GAPS) - GAPS, Math.max((pts[i - 1]?.s ?? fill.sF - GAPS) + GAPS, v)); // ไม่ข้ามจุดข้างเคียง
  function remove(i) { if (pts.length <= 2) return; st.pts.splice(i, 1); active = -1; onActive(null); rebuild(); cards(); schedule(); }

  // แนวขอบฟุตบาท (ขอบบนของคันหิน) ตามแกน s
  let kerb; const kerbs = () => { kerb = ground.L.filter((p) => p.x < 12.3).map((p) => ({ s: sOf(-p.x, p.z), y: p.h + p.rise })).filter((p) => p.s >= 0 && p.s <= LEN).sort((a, b) => a.s - b.s); }; kerbs();
  const kerbAt = (s) => kerb.reduce((a, b) => Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a).y;
  const walkCrest = Math.max(...kerb.map((k) => k.y));

  // เปลี่ยนขอบเขต: จุดความหนาช่วงนอกแนวหลังคายืดหดตาม ความลาดจึงยังจบที่ขอบใหม่
  function bounds() {
    show(true); const a0 = fill.sF, b0 = fill.sB, sa = feature[1].s, sb = feature[6].s; fill.setBounds(st.front, st.back); syncEnds();
    for (const p of pts) p.s = p.s < sa ? sa - (sa - p.s) * (sa - fill.sF) / (sa - a0) : p.s > sb ? sb + (p.s - sb) * (fill.sB - sb) / (b0 - sb) : p.s;
    kerbs(); cards(); syncDel();
  }
  let moved = false; const change = () => { moved = true; schedule(); };
  el.innerHTML = `
    <div class="tabs ftabs"><button type="button">ความหนา (รูปตัด)</button><button type="button">ขอบเขตด้านหน้า</button><button type="button">ขอบเขตด้านหลัง</button></div><div id="f-prof">
    <div class="fbar">
      <label>วัสดุ <select id="f-kind"><option value="asphalt">แอสฟัลต์</option><option value="concrete">คอนกรีต</option></select></label>
      <label>ระดับน้ำท่วมที่ต้องการกัน <input id="f-flood" type="number" min="0" max="150" step="1" inputmode="decimal"> ซม.</label>
      <label class="sw"><input id="f-water" type="checkbox"><span>แสดงน้ำใน 3D</span></label>
      <span class="grow"></span>
      <button type="button" id="f-add">เพิ่มจุด</button><button type="button" id="f-del" disabled>ลบจุดที่เลือก</button><button type="button" id="f-demo">คืนค่าเริ่มต้น</button><button type="button" id="f-clear">ล้างค่า</button>
    </div>
    <div class="fscroll"><div id="f-chart"></div></div>
    <p class="fhelp"><strong>ปรับความหนาแต่ละจุดได้</strong> ค่าที่เห็นตอนแรกเป็นค่าเริ่มต้น ลากจุดหรือพิมพ์ในช่องด้านล่าง<br>คลิกบนแผนภาพเพื่อเพิ่มจุด ลากจุดขึ้น–ลงเพื่อปรับความหนา ลากซ้าย–ขวาเพื่อเลื่อนตำแหน่ง ช่วงก่อนจุดแรกและหลังจุดสุดท้ายจะไม่ถม</p>
    <div id="f-cards" class="cards"></div></div><div id="f-plan"></div>
    <div id="f-out" aria-live="polite"></div>`;
  const q = (s) => el.querySelector(s), esc = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(0);
  q('#f-kind').value = st.kind; q('#f-flood').value = st.flood; q('#f-water').checked = st.water;

  let active = -1;
  const setActive = (i) => { active = i; onActive(i < 0 ? null : zOf(pts[i].s)); q('#f-prof').querySelectorAll('.pt').forEach((c, j) => c.classList.toggle('on', j === i)); syncDel(); };
  const syncDel = () => { const b = q('#f-del'); b.disabled = active < 0 || pts.length <= 2; b.textContent = active < 0 ? 'ลบจุดที่เลือก' : `ลบจุดที่ ${active + 1}`; };
  function cards() {
    q('#f-cards').innerHTML = pts.map((p, i) => `<div class="pt"><div class="pn"><b>${i + 1}</b><span class="nm">${nameOf(p)}</span><button type="button" class="x" data-i="${i}" aria-label="ลบจุดที่ ${i + 1}" ${pts.length <= 2 ? 'disabled' : ''}>ลบ</button></div>
      <div class="pd"><label>ระยะ <input class="ps" data-i="${i}" type="number" min="${fill.sF.toFixed(1)}" max="${fill.sB.toFixed(1)}" step="0.1" inputmode="decimal" value="${p.s.toFixed(1)}"> ม.</label></div>
      <label>เทหนา <input class="ph" data-i="${i}" type="number" min="0" max="${MAX}" step="0.5" inputmode="decimal" value="${p.t}"> ซม.</label><div class="pr"></div></div>`).join('');
    q('#f-prof').querySelectorAll('.pt').forEach((c, i) => { c.onpointerenter = () => { setActive(i); draw(); }; c.onfocusin = () => { setActive(i); draw(); }; });
    el.querySelectorAll('.ph').forEach((n) => { n.oninput = () => { if (n.value !== '') { setT(pts[n.dataset.i], +n.value); schedule(); } }; n.onchange = () => { n.value = pts[n.dataset.i].t; }; });
    el.querySelectorAll('.ps').forEach((n) => { n.onchange = () => { // พิมพ์ระยะข้ามจุดอื่นได้ ระบบเรียงลำดับให้
      const p = pts[n.dataset.i], v = Math.min(fill.sB, Math.max(fill.sF, +n.value)); if (n.value === '' || pts.some((o) => o !== p && Math.abs(o.s - v) < .05)) { n.value = p.s.toFixed(1); return; }
      const old = pts.indexOf(p); p.s = v; rebuild(); const i = pts.indexOf(p); if (i !== old) { cards(); el.querySelectorAll('.ps')[i].focus(); } else n.value = v.toFixed(1); setActive(i); schedule();
    }; });
    q('#f-prof').querySelectorAll('.x').forEach((n) => { n.onclick = () => remove(+n.dataset.i); });
    syncDel();
  }

  // ---------- รูปตัด ----------
  let view = 0, geo = null, drag = null, res = { vol: 0, area: 0 };
  const lvl = (s) => fill.baseAt(s) + fill.profile(s);
  function draw() {
    if (view) { plans[view - 1].draw(); return; }
    const W = Math.max(680, q('.fscroll').clientWidth || 900), H = 268, L = 44, Rr = 14, top = 66, bot = H - 36;
    const peak = Math.max(...pts.map((p) => fill.baseAt(p.s) + p.t / 100)), hi = drag ? geo.hi : Math.max(.62, peak + .12, st.flood / 100 + .08), lo = -.08;
    const X = (s) => L + s / LEN * (W - L - Rr), Y = (y) => bot - (y - lo) / (hi - lo) * (bot - top); geo = { W, H, L, Rr, top, bot, hi, lo };
    const line = (f, a = 0, b = LEN, n = 240) => Array.from({ length: n + 1 }, (_, i) => { const s = a + (b - a) * i / n; return `${X(s).toFixed(1)},${Y(f(s)).toFixed(1)}`; });
    const E = line(fill.baseAt), T = [...new Set([...Array.from({ length: 241 }, (_, i) => LEN * i / 240), ...pts.map((p) => p.s), Math.max(0, pts[0].s - .001), Math.min(LEN, pts.at(-1).s + .001)])].sort((a, b) => a - b).map((s) => `${X(s).toFixed(1)},${Y(lvl(s)).toFixed(1)}`);
    let g = '';
    const stp = hi - lo > 1 ? .2 : .1; for (let y = 0; y <= hi; y += stp) g += `<line x1="${L}" x2="${W - Rr}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--line)"/><text class="s" x="${L - 6}" y="${Y(y) + 4}" text-anchor="end">${esc(y * 100)}</text>`;
    // สิ่งปลูกสร้างฉายลงบนแนวตัด (เหนือ ~60 ซม. ไม่ตามสเกล)
    const s0 = (z) => X(sOfZ(z)), blk = (a, b, y0, y1, c, x = '') => `<rect x="${a}" y="${y1}" width="${b - a}" height="${Math.max(0, y0 - y1)}" fill="${c}" ${x}/>`;
    const rf = s0(M.roofF), rb = s0(M.roofB);
    g += blk(rf, rb, 34, 26, 'var(--roof)') + `<text class="s" x="${(rf + rb) / 2}" y="18" text-anchor="middle">หลังคา สูงราว ${M.roofH.toFixed(1)} ม. (ไม่ตามสเกล)</text>`;
    for (const x of [rf, rb]) g += `<line x1="${x}" x2="${x}" y1="34" y2="${bot}" stroke="var(--roof)" stroke-dasharray="2 4"/>`;
    const bf = s0(M.boothF), bb = s0(M.boothB), fl = Y(M.floor);
    g += blk(bf, bb, fl, 50, 'var(--boothc)') + `<line x1="${bf}" x2="${bb}" y1="${fl}" y2="${fl}" stroke="var(--ink)" stroke-width="1.5"/><text x="${(bf + bb) / 2}" y="${Math.min(fl - 6, 64)}" text-anchor="middle">ป้อมยาม พื้น ${esc(M.floor * 100)}</text>`;
    const isl = (s) => fill.baseAt(s) + .19, i0 = sOfZ(M.islF), i1 = sOfZ(M.islB);
    g += `<polygon points="${[...line(isl, i0, i1, 60), ...line(fill.baseAt, i0, i1, 60).reverse()].join(' ')}" fill="var(--isl)"/>`;
    for (const [z, n] of [[M.colF, 'เสาหน้า'], [M.colB, 'เสาหลัง']]) { const x = s0(z), b = Y(fill.baseAt(sOfZ(z))), t = Y(fill.baseAt(sOfZ(z)) + M.colBase), w = .39 / LEN * (W - L - Rr); g += blk(x - 4, x + 4, t, 34, 'var(--roof)') + blk(x - w, x + w, b, t, '#b9b3a4', 'stroke="var(--ink)" stroke-width=".8"') + `<text class="s h" x="${x - 9}" y="48" text-anchor="end">${n}</text>`; }
    // ผิวเดิม + ชั้นถม
    g += `<polygon points="${L},${bot} ${E.join(' ')} ${W - Rr},${bot}" fill="var(--soil)"/><polygon points="${T.join(' ')} ${E.slice().reverse().join(' ')}" fill="${st.kind === 'asphalt' ? '#4d5766' : '#c9b98f'}" fill-opacity=".88"/><polyline points="${T.join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
    g += `<polyline points="${kerb.map((k) => `${X(k.s).toFixed(1)},${Y(k.y).toFixed(1)}`).join(' ')}" fill="none" stroke="#d9772f" stroke-width="2.5"/><text class="h" x="${W - Rr - 2}" y="${Y(kerbAt(LEN)) - 7}" text-anchor="end" style="fill:var(--kerbt)">ขอบฟุตบาท</text>`;
    if (st.flood > 0) g += `<line x1="${L}" x2="${W - Rr}" y1="${Y(st.flood / 100)}" y2="${Y(st.flood / 100)}" stroke="#2f86c4" stroke-width="2" stroke-dasharray="7 4"/><text class="h" x="${L + 4}" y="${Y(st.flood / 100) - 6}" style="fill:var(--watert)">น้ำท่วม +${st.flood}</text>`;
    for (let s = 0; s <= LEN; s += 2) g += `<text class="s" x="${X(s)}" y="${bot + 16}" text-anchor="middle">${s}</text>`;
    g += `<text class="s" x="${L}" y="${H - 4}">ถนนหน้าหมู่บ้าน</text><text class="s" x="${(L + W) / 2}" y="${H - 4}" text-anchor="middle">ระยะจากจุดเริ่มถม (ม.)</text><text class="s" x="${W - Rr}" y="${H - 4}" text-anchor="end">ในหมู่บ้าน</text>`;
    if (active >= 0 && pts[active]) g += `<line x1="${X(pts[active].s)}" x2="${X(pts[active].s)}" y1="36" y2="${bot}" stroke="#ff2e63" stroke-width="1.2"/>`;
    pts.forEach((p, i) => { const y = Y(fill.baseAt(p.s) + p.t / 100), on = i === active; g += `<g class="hd" data-i="${i}"><rect x="${X(p.s) - 13}" y="${y - 20}" width="26" height="40" fill="transparent"/><circle cx="${X(p.s)}" cy="${y}" r="${on ? 11 : 9.5}" fill="${on ? '#ff2e63' : '#1c2fa3'}" stroke="#fff" stroke-width="2"/><text x="${X(p.s)}" y="${y + 4}" text-anchor="middle" style="fill:#fff;font-weight:600">${i + 1}</text></g>`; });
    if (drag) { const p = pts[drag.i], x = Math.min(W - 60, Math.max(L + 60, X(p.s))); g += `<text class="h big" x="${x}" y="${Math.max(62, Y(fill.baseAt(p.s) + p.t / 100) - 18)}" text-anchor="middle">${p.s.toFixed(1)} ม. เทหนา ${p.t} ซม.</text>`; }
    q('#f-chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:${W}px;height:${H}px" role="img" aria-label="รูปตัดการถมตามแนวเข้าออก">${g}</svg>`;
  }
  // ---------- คลิกบนแผนภาพเพื่อใส่ความสูง ----------
  const NEAR = 14; // ระยะ (พิกเซล) ที่ถือว่าคลิกจุดเดิม
  function spot(e) { // แปลงตำแหน่งเมาส์เป็นระยะและความหนา
    const svg = q('#f-chart svg'), r = svg.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, { W, L, Rr, top, bot, hi, lo } = geo;
    if (x < L - NEAR || x > W - Rr + NEAR || y < top - 6 || y > bot + 2) return null;
    const X = (s) => L + s / LEN * (W - L - Rr), i = pts.reduce((a, p, j) => Math.abs(X(p.s) - x) < Math.abs(X(pts[a].s) - x) ? j : a, 0), hit = Math.abs(X(pts[i].s) - x) <= NEAR;
    const s = hit ? pts[i].s : Math.min(fill.sB, Math.max(fill.sF, Math.round((x - L) / (W - L - Rr) * LEN * 10) / 10));
    const level = lo + (bot - y) / (bot - top) * (hi - lo), t = Math.min(MAX, Math.max(0, Math.round((level - fill.baseAt(s)) * 100)));
    return { i: hit ? i : -1, s, t, x: X(s), y: bot - (fill.baseAt(s) + t / 100 - lo) / (hi - lo) * (bot - top) };
  }
  function place(e) {
    const p = spot(e); if (!p) return -1;
    let i = p.i; if (i < 0) { const n = { s: p.s, t: p.t }; st.pts.push(n); rebuild(); cards(); i = pts.indexOf(n); } else { setT(pts[i], p.t); el.querySelectorAll('.ph')[i].value = pts[i].t; }
    setActive(i); schedule(); return i;
  }
  const unghost = () => q('#ghost')?.remove();
  let touch = false, onHandle = false;
  q('#f-chart').addEventListener('pointermove', (e) => { // แสดงค่าก่อนคลิก
    unghost(); if (drag || e.pointerType === 'touch' || e.target.closest('.hd')) return; const p = spot(e); if (!p) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), tx = Math.min(geo.W - 90, Math.max(geo.L + 80, p.x)); g.id = 'ghost'; g.setAttribute('pointer-events', 'none');
    g.innerHTML = `<line x1="${p.x}" x2="${p.x}" y1="${geo.top}" y2="${geo.bot}" stroke="#ff2e63" stroke-dasharray="3 3"/><circle cx="${p.x}" cy="${p.y}" r="7" fill="none" stroke="#ff2e63" stroke-width="2"/><text class="h big" x="${tx}" y="${Math.max(62, p.y - 16)}" text-anchor="middle">${p.i < 0 ? `จุดใหม่ ${p.s.toFixed(1)} ม.` : `จุด ${p.i + 1}`} เทหนา ${p.t} ซม.</text>`;
    q('#f-chart svg').append(g);
  });
  q('#f-chart').addEventListener('pointerleave', unghost);
  q('#f-chart').addEventListener('touchstart', (e) => { if (e.target.closest('.hd')) e.preventDefault(); }, { passive: false }); // ลากจุดบน iPad โดยหน้าไม่เลื่อนตาม
  // นิ้วสัมผัสใช้ click เพื่อให้ยังปัดเลื่อนแผนภาพได้
  q('#f-chart').addEventListener('click', (e) => { if (touch && !onHandle) place(e); });
  q('#f-chart').addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.hd'); touch = e.pointerType === 'touch'; onHandle = !!h; if (e.button) return;
    if (h && touch) e.currentTarget.setPointerCapture(e.pointerId); // กราฟวาดใหม่ระหว่างลาก จึงให้กรอบเป็นผู้รับนิ้วแทนจุด
    if (!h) { if (touch) return; e.preventDefault(); const i = place(e); if (i >= 0) grab(i, e); return; }
    e.preventDefault();
    grab(+h.dataset.i, e); setActive(drag.i); draw();
  });
  // แต่ละแกนเริ่มขยับเมื่อเมาส์เลื่อนพ้นระยะเผื่อ จึงปรับความสูงได้โดยตำแหน่งไม่เคลื่อน และกลับกัน
  const grab = (i, e) => { drag = { i, x: e.clientX, y: e.clientY, s: pts[i].s, t: pts[i].t, id: e.pointerId, mx: false, my: false }; };
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return; const p = pts[drag.i], dx = e.clientX - drag.x, dy = drag.y - e.clientY, DX = 8, DY = 4;
    if (Math.abs(dx) > DX) drag.mx = true; if (Math.abs(dy) > DY) drag.my = true;
    if (drag.my) setT(p, Math.round(drag.t + dy / (geo.bot - geo.top) * (geo.hi - geo.lo) * 100));
    if (drag.mx) { show(true); // ดูดเข้าหาตำแหน่งเสา ขอบหลังคา ขอบป้อม เมื่อเข้าใกล้
      const per = LEN / (geo.W - geo.L - geo.Rr), raw = drag.s + dx * per, f = feature.find((v) => Math.abs(v.s - raw) < 5 * per); p.s = clampS(drag.i, f ? f.s : Math.round(raw * 10) / 10);
      onActive(zOf(p.s));
    }
    if (drag.mx || drag.my) { el.querySelectorAll('.ph')[drag.i].value = p.t; schedule(); }
  });
  const end = (e) => { if (drag && e.pointerId === drag.id) { drag = null; schedule(); } }; addEventListener('pointerup', end); addEventListener('pointercancel', end);

  // ---------- ผลตรวจ ----------
  function analyse() {
    const N = 470, a = Array.from({ length: N + 1 }, (_, i) => { const s = LEN * i / N; return { s, y: lvl(s), t: fill.profile(s) }; });
    let slope = 0, at = 0; const w = 6; // วัดบนฐาน ~30 ซม.
    for (let i = 0; i + w <= N; i++) { const g = Math.abs(a[i + w].y - a[i].y) / (a[i + w].s - a[i].s); if (g > slope) { slope = g; at = (a[i].s + a[i + w].s) / 2; } }
    const crest = a.filter((p) => p.s >= 1.5).reduce((m, p) => p.y > m.y ? p : m), over = a.filter((p) => p.t > .002).map((p) => ({ s: p.s, d: p.y - kerbAt(p.s) })).filter((p) => p.d > .005);
    const isl = a.filter((p) => p.s >= sOfZ(M.islF) && p.s <= sOfZ(M.islB)).reduce((m, p) => Math.max(m, p.t - .19), 0), door = Math.max(lvl(sOfZ(M.boothF)), lvl(sOfZ((M.boothF + M.boothB) / 2)), lvl(sOfZ(M.boothB))) - M.floor;
    let edge = 0, ex = 0; // ความชันของทางลาดหัวท้ายนอกแนวกลาง ขอบเขตที่ร่นเข้ามากทำให้ชันขึ้น
    const onRoad = (x, z) => { // อยู่ระหว่างขอบฟุตบาทสองฝั่ง ไม่ตรวจพื้นใต้ฟุตบาท
      const e = x < 0 ? ground.L : ground.R;
      for (let i = 1; i < e.length; i++) { const p = e[i - 1], q = e[i]; if ((p.z - z) * (q.z - z) <= 0 && p.z !== q.z && Math.abs(x) > Math.abs(p.x + (q.x - p.x) * (z - p.z) / (q.z - p.z))) return false; }
      return true;
    };
    for (let x = -15; x <= 15; x += 1) for (const [z0, z1] of [[2.2, 10], [-18, -6.6]]) for (let z = z0; z < z1; z += .15) { const p = fill.thickAt(x, z), n = fill.thickAt(x, z + .3); if (p < .001 || n < .001 || !onRoad(x, z) || !onRoad(x, z + .3)) continue; const g = Math.abs(fill.baseXZ(x, z) + p - fill.baseXZ(x, z + .3) - n) / .3; if (g > edge) { edge = g; ex = x; } }
    return { slope, at, crest, over, isl, door, edge, ex };
  }
  function report() {
    const r = analyse(), F = st.flood / 100, any = pts.some((p) => p.t > 0), out = [], c = (v) => Math.round(v * 100);
    const say = (k, t) => out.push(`<li class="${k}">${t}</li>`);
    if (F > 0) {
      if (r.crest.y >= F) say('ok', `ผิวทางสูงสุด ${esc(c(r.crest.y))} ซม. ที่ระยะ ${r.crest.s.toFixed(1)} ม. สูงกว่าน้ำ ${c(r.crest.y) - st.flood} ซม.`);
      else say('bad', `น้ำข้ามผิวทางได้ จุดสูงสุด ${esc(c(r.crest.y))} ซม. ยังต่ำกว่าน้ำ ${st.flood - c(r.crest.y)} ซม.`);
      if (walkCrest < F) say('bad', `น้ำอ้อมเข้าทางฟุตบาทได้ ขอบฟุตบาทสูงสุดแค่ ${esc(c(walkCrest))} ซม. ต้องเสริมฟุตบาทด้วย`);
    }
    if (any) {
      say(r.slope > .1 ? 'warn' : 'ok', `ชันที่สุด ${(r.slope * 100).toFixed(1)}% ที่ระยะ ${r.at.toFixed(1)} ม.${r.slope > .1 ? ' เกิน 10% รถเตี้ยอาจครูดและรถจักรยานยนต์ทรงตัวยาก' : ''}`);
      if (r.edge > .1 && r.edge > r.slope + .01) say('warn', `ทางลาดช่วงขอบเขตชันถึง ${(r.edge * 100).toFixed(0)}% ห่างแนวกลางไปทาง${r.ex < 0 ? 'ซ้าย' : 'ขวา'} ${Math.abs(r.ex)} ม. ควรขยายขอบเขตหรือลดความหนา`);
      if (r.over.length) say('warn', `ผิวถมสูงกว่าขอบฟุตบาทสูงสุด ${c(Math.max(...r.over.map((p) => p.d)))} ซม. (ช่วง ${r.over[0].s.toFixed(1)}–${r.over.at(-1).s.toFixed(1)} ม.) น้ำฝนจะไหลขึ้นฟุตบาท`);
      if (r.door > 0) say('bad', `ผิวถมสูงกว่าพื้นป้อม ${c(r.door)} ซม. น้ำฝนจะไหลเข้าป้อม`); else if (r.isl > .005) say('warn', `ผิวถมสูงกว่าขอบเกาะป้อม ${c(r.isl)} ซม.`);
      for (const [z, n] of [[M.colF, 'หน้า'], [M.colB, 'หลัง']]) { const d = fill.profile(sOfZ(z)) - M.colBase; if (d > .005) say('warn', `ฐานปูนเสา${n}จมมิด วัสดุถมสัมผัสเสาเหล็ก ${c(d)} ซม. ควรกันสนิม`); }
      const b = Math.max(...M.barriers.map((z) => fill.profile(sOfZ(z)))); if (b > .02) say('warn', `ตู้ไม้กั้นจะจม ${c(b)} ซม. ต้องยกตู้ขึ้นก่อนเท`);
      for (const [p, n] of [[pts[0], 'ต้นทาง'], [pts.at(-1), 'ปลายทาง']]) if (p.t > 2) say('warn', `${n}เป็นขั้นสูง ${p.t} ซม. ควรลดเป็น 0 เพื่อให้รถขึ้นได้เรียบ`);
    }
    const den = st.kind === 'asphalt' ? 2.35 : 2.4;
    q('#f-out').innerHTML = `<p class="sum">${any ? `ปริมาตร <strong>${res.vol.toFixed(1)} ลบ.ม.</strong> พื้นที่ <strong>${res.area.toFixed(0)} ตร.ม.</strong> น้ำหนักราว <strong>${(res.vol * den).toFixed(0)} ตัน</strong>` : 'ยังไม่ได้ใส่ความหนา'}</p><ul>${out.join('')}</ul>`;
    q('#f-prof').querySelectorAll('.nm').forEach((n, i) => { n.textContent = nameOf(pts[i]); });
    el.querySelectorAll('.ps').forEach((n, i) => { if (n !== document.activeElement || drag) n.value = pts[i].s.toFixed(1); });
    el.querySelectorAll('.pr').forEach((n, i) => { const p = pts[i], y = fill.baseAt(p.s) + p.t / 100, d = c(y - kerbAt(p.s)); n.innerHTML = `ระดับ ${esc(c(y))} ซม.<br>${d === 0 ? 'เสมอขอบฟุตบาท' : `${d > 0 ? 'สูง' : 'ต่ำ'}กว่าขอบฟุตบาท ${Math.abs(d)}`}`; });
    return r;
  }

  let queued = false;
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; apply(); }); } };
  function apply() {
    if (moved) { moved = false; bounds(); }
    res = fill.update(pts.map((p) => ({ s: p.s, t: p.t / 100 })), st.kind);
    draw(); const r = report(), F = st.flood / 100;
    let top = r.crest; if (!shown) { top = { y: -9 }; for (let s = 1.5; s <= LEN; s += .05) if (fill.baseAt(s) > top.y) top = { s, y: fill.baseAt(s) }; } // ไม่มีผิวถม น้ำไหลตามพื้นเดิม
    fill.setWater(st.water && F > 0 ? F : null, top.y >= F ? zOf(top.s) : -60);
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* เก็บค่าไม่ได้ก็ใช้งานต่อได้ */ }
    onChange(fill); if (view) onActive(fill.edge(view === 1));
  }
  q('#f-kind').onchange = (e) => { st.kind = e.target.value; schedule(); };
  q('#f-flood').oninput = (e) => { st.flood = Math.min(150, Math.max(0, Math.round(+e.target.value || 0))); schedule(); };
  q('#f-flood').onchange = (e) => { e.target.value = st.flood; };
  q('#f-water').onchange = (e) => { st.water = e.target.checked; schedule(); };
  q('#f-add').onclick = () => { // แทรกกลางช่วงที่ห่างที่สุด ด้วยความหนาเดิมของแนว
    let b = 1; for (let i = 2; i < pts.length; i++) if (pts[i].s - pts[i - 1].s > pts[b].s - pts[b - 1].s) b = i;
    const s = Math.round((pts[b].s + pts[b - 1].s) * 5) / 10, e = { s, t: Math.round(fill.profile(s) * 200) / 2 }; st.pts.push(e); rebuild(); cards(); setActive(pts.indexOf(e)); schedule(); q('#f-prof').querySelectorAll('.pt')[active].querySelector('.ps').focus();
  };
  q('#f-del').onclick = () => { if (active >= 0) remove(active); };
  q('#f-clear').onclick = () => { st.pts = start(); active = -1; onActive(null); rebuild(); cards(); schedule(); };
  q('#f-demo').onclick = () => { st.pts = start(DEFAULT); active = -1; onActive(null); rebuild(); cards(); schedule(); };

  const plans = [true, false].map((front) => createPlan({ front, ground, fill, M, pts: () => front ? st.front : st.back, change, onSelect() {} }));
  const tabs = [...el.querySelectorAll('.ftabs button')];
  function setView(i) {
    view = i; tabs.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); q('#f-prof').hidden = i > 0; q('#f-plan').replaceChildren(...(i ? [plans[i - 1].el] : []));
    onActive(i ? fill.edge(i === 1) : active < 0 ? null : zOf(pts[active].s)); draw();
  }
  tabs.forEach((b, i) => { b.onclick = () => { setView(i); onView(i); }; b.setAttribute('aria-pressed', i === 0); });
  rebuild(); cards(); shown = false; fill.show(false); // เปิดเว็บมาเห็นพื้นเดิมก่อน เปิดผิวถมได้ที่เมนูการแสดงผล
  return { el, fill, apply, draw, show, get any() { return pts.some((p) => p.t > 0); }, get points() { return pts; } };
}
