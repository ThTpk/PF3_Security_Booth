// เครื่องมือออกแบบความสูงการถม: รูปตัดที่ลากจุดได้ + ช่องกรอกตัวเลข + ผลตรวจ
import { createFill, LEN, zOf, sOfZ, sOf } from './fill.js';

const KEY = 'booth-fill-v1', MAX = 100;
export function createDesigner(ground, S, { onChange, onActive }) {
  const fill = createFill(ground), M = S.marks, el = document.createElement('div'); el.id = 'fill';
  const feature = [
    ['เริ่มถม (ห่างเส้นเหลือง 20 ซม.)', 0], ['แนวขอบหลังคาด้านหน้า', sOfZ(M.roofF)], ['ฐานเสาหน้า', sOfZ(M.colF)], ['ขอบป้อมด้านหน้า', sOfZ(M.boothF)], ['ขอบป้อมด้านหลัง', sOfZ(M.boothB)],
    ['ฐานเสาหลัง', sOfZ(M.colB)], ['แนวขอบหลังคาด้านหลัง', sOfZ(M.roofB)], ['รอยต่อลายพัด–แอสฟัลต์', sOfZ(-12.3)], ['ขอบนอกสุดของแอสฟัลต์', LEN],
  ].map(([name, s]) => ({ name, s, t: 0 }));
  let st = { t: feature.map(() => 0), extra: [], kind: 'asphalt', flood: 30, water: false };
  try {
    const o = JSON.parse(localStorage.getItem(KEY)), ok = (v, hi) => typeof v === 'number' && v >= 0 && v <= hi;
    if (o && o.t?.length === feature.length && o.t.every((v) => ok(v, MAX)) && o.extra?.every((p) => ok(p.s, LEN) && ok(p.t, MAX)) && ok(o.flood, 150)) st = { ...o, extra: o.extra.map((p) => ({ s: p.s, t: p.t })), kind: o.kind === 'concrete' ? 'concrete' : 'asphalt', water: !!o.water };
  } catch { /* ไม่มีค่าที่บันทึกไว้ */ }
  // t เก็บเป็นเซนติเมตร
  let pts = []; const rebuild = () => { pts = [...feature.map((f, i) => ({ ...f, t: st.t[i], i })), ...st.extra.map((e) => ({ name: 'จุดที่เพิ่ม', s: e.s, t: e.t, e }))].sort((a, b) => a.s - b.s); };
  const setT = (p, v) => { v = Math.min(MAX, Math.max(0, Math.round(v * 2) / 2)); p.t = v; p.e ? p.e.t = v : st.t[p.i] = v; };

  // แนวขอบฟุตบาท (ขอบบนของคันหิน) ตามแกน s
  const kerb = ground.L.filter((p) => p.x < 12.3).map((p) => ({ s: sOf(-p.x, p.z), y: p.h + p.rise })).filter((p) => p.s >= 0 && p.s <= LEN).sort((a, b) => a.s - b.s);
  const kerbAt = (s) => kerb.reduce((a, b) => Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a).y;
  const walkCrest = Math.max(...kerb.map((k) => k.y));

  el.innerHTML = `
    <div class="fbar">
      <label>วัสดุ <select id="f-kind"><option value="asphalt">แอสฟัลต์</option><option value="concrete">คอนกรีต</option></select></label>
      <label>ระดับน้ำท่วมที่ต้องการกัน <input id="f-flood" type="number" min="0" max="150" step="1" inputmode="decimal"> ซม.</label>
      <label class="sw"><input id="f-water" type="checkbox"><span>แสดงน้ำใน 3D</span></label>
      <span class="grow"></span>
      <button type="button" id="f-add">เพิ่มจุด</button><button type="button" id="f-demo">ใส่ค่าตัวอย่าง</button><button type="button" id="f-clear">ล้างค่า</button>
    </div>
    <div class="fscroll"><div id="f-chart"></div></div>
    <p class="fhelp">คลิกบนแผนภาพตรงระดับที่ต้องการได้เลย คลิกใกล้จุดเดิมจะปรับจุดนั้น คลิกที่อื่นจะเพิ่มจุดใหม่ หรือลากจุด หรือพิมพ์ค่าในช่องด้านล่าง</p>
    <div id="f-cards"></div>
    <div id="f-out" aria-live="polite"></div>`;
  const q = (s) => el.querySelector(s), esc = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(0);
  q('#f-kind').value = st.kind; q('#f-flood').value = st.flood; q('#f-water').checked = st.water;

  let active = -1;
  const setActive = (i) => { active = i; onActive(i < 0 ? null : zOf(pts[i].s)); el.querySelectorAll('.pt').forEach((c, j) => c.classList.toggle('on', j === i)); };
  function cards() {
    q('#f-cards').innerHTML = pts.map((p, i) => `<div class="pt"><div class="pn"><b>${i + 1}</b><span>${p.name}</span>${p.e ? `<button type="button" class="x" data-i="${i}" aria-label="ลบจุดที่ ${i + 1}">ลบ</button>` : ''}</div>
      <div class="pd">${p.e ? `<label>ระยะ <input class="ps" data-i="${i}" type="number" min="0" max="${LEN.toFixed(1)}" step="0.1" value="${p.s.toFixed(1)}"> ม.</label>` : `ระยะ ${p.s.toFixed(1)} ม.`}</div>
      <label>เทหนา <input class="ph" data-i="${i}" type="number" min="0" max="${MAX}" step="0.5" inputmode="decimal" value="${p.t}"> ซม.</label><div class="pr"></div></div>`).join('');
    el.querySelectorAll('.pt').forEach((c, i) => { c.onpointerenter = () => { setActive(i); draw(); }; c.onfocusin = () => { setActive(i); draw(); }; });
    el.querySelectorAll('.ph').forEach((n) => { n.oninput = () => { if (n.value !== '') { setT(pts[n.dataset.i], +n.value); schedule(); } }; n.onchange = () => { n.value = pts[n.dataset.i].t; }; });
    el.querySelectorAll('.ps').forEach((n) => { n.onchange = () => { const p = pts[n.dataset.i]; p.e.s = Math.min(LEN - .1, Math.max(.1, +n.value || p.s)); rebuild(); cards(); schedule(); }; });
    el.querySelectorAll('.x').forEach((n) => { n.onclick = () => { st.extra.splice(st.extra.indexOf(pts[n.dataset.i].e), 1); active = -1; onActive(null); rebuild(); cards(); schedule(); }; });
  }

  // ---------- รูปตัด ----------
  let geo = null, drag = null, res = { vol: 0, area: 0 };
  const lvl = (s) => fill.baseAt(s) + fill.profile(s);
  function draw() {
    const W = Math.max(680, q('.fscroll').clientWidth || 900), H = 268, L = 44, Rr = 14, top = 66, bot = H - 36;
    const peak = Math.max(...pts.map((p) => fill.baseAt(p.s) + p.t / 100)), hi = drag ? geo.hi : Math.max(.62, peak + .12, st.flood / 100 + .08), lo = -.08;
    const X = (s) => L + s / LEN * (W - L - Rr), Y = (y) => bot - (y - lo) / (hi - lo) * (bot - top); geo = { W, H, L, Rr, top, bot, hi, lo };
    const line = (f, a = 0, b = LEN, n = 240) => Array.from({ length: n + 1 }, (_, i) => { const s = a + (b - a) * i / n; return `${X(s).toFixed(1)},${Y(f(s)).toFixed(1)}`; });
    const E = line(fill.baseAt), T = [...new Set([...Array.from({ length: 241 }, (_, i) => LEN * i / 240), ...pts.map((p) => p.s)])].sort((a, b) => a - b).map((s) => `${X(s).toFixed(1)},${Y(lvl(s)).toFixed(1)}`);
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
    if (drag) { const p = pts[drag.i], x = Math.min(W - 60, Math.max(L + 60, X(p.s))); g += `<text class="h big" x="${x}" y="${Math.max(62, Y(fill.baseAt(p.s) + p.t / 100) - 18)}" text-anchor="middle">เทหนา ${p.t} ซม.</text>`; }
    q('#f-chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:${W}px;height:${H}px" role="img" aria-label="รูปตัดการถมตามแนวเข้าออก">${g}</svg>`;
  }
  // ---------- คลิกบนแผนภาพเพื่อใส่ความสูง ----------
  const NEAR = 14; // ระยะ (พิกเซล) ที่ถือว่าคลิกจุดเดิม
  function spot(e) { // แปลงตำแหน่งเมาส์เป็นระยะและความหนา
    const svg = q('#f-chart svg'), r = svg.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, { W, L, Rr, top, bot, hi, lo } = geo;
    if (x < L - NEAR || x > W - Rr + NEAR || y < top - 6 || y > bot + 2) return null;
    const X = (s) => L + s / LEN * (W - L - Rr), i = pts.reduce((a, p, j) => Math.abs(X(p.s) - x) < Math.abs(X(pts[a].s) - x) ? j : a, 0), hit = Math.abs(X(pts[i].s) - x) <= NEAR;
    const s = hit ? pts[i].s : Math.min(LEN - .1, Math.max(.1, Math.round((x - L) / (W - L - Rr) * LEN * 10) / 10));
    const level = lo + (bot - y) / (bot - top) * (hi - lo), t = Math.min(MAX, Math.max(0, Math.round((level - fill.baseAt(s)) * 100)));
    return { i: hit ? i : -1, s, t, x: X(s), y: bot - (fill.baseAt(s) + t / 100 - lo) / (hi - lo) * (bot - top) };
  }
  function place(e) {
    const p = spot(e); if (!p) return -1;
    let i = p.i; if (i < 0) { const n = { s: p.s, t: p.t }; st.extra.push(n); rebuild(); cards(); i = pts.findIndex((q2) => q2.e === n); } else { setT(pts[i], p.t); el.querySelectorAll('.ph')[i].value = pts[i].t; }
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
  // นิ้วสัมผัสใช้ click เพื่อให้ยังปัดเลื่อนแผนภาพได้
  q('#f-chart').addEventListener('click', (e) => { if (touch && !onHandle) place(e); });
  q('#f-chart').addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.hd'); touch = e.pointerType === 'touch'; onHandle = !!h; if (e.button) return;
    if (!h) { if (touch) return; e.preventDefault(); const i = place(e); if (i >= 0) drag = { i, y: e.clientY, t: pts[i].t, id: e.pointerId }; return; }
    e.preventDefault();
    drag = { i: +h.dataset.i, y: e.clientY, t: pts[h.dataset.i].t, id: e.pointerId }; setActive(drag.i); draw();
  });
  addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; setT(pts[drag.i], Math.round(drag.t + (drag.y - e.clientY) / (geo.bot - geo.top) * (geo.hi - geo.lo) * 100)); const n = el.querySelectorAll('.ph')[drag.i]; n.value = pts[drag.i].t; schedule(); });
  const end = (e) => { if (drag && e.pointerId === drag.id) { drag = null; schedule(); } }; addEventListener('pointerup', end); addEventListener('pointercancel', end);

  // ---------- ผลตรวจ ----------
  function analyse() {
    const N = 470, a = Array.from({ length: N + 1 }, (_, i) => { const s = LEN * i / N; return { s, y: lvl(s), t: fill.profile(s) }; });
    let slope = 0, at = 0; const w = 6; // วัดบนฐาน ~30 ซม.
    for (let i = 0; i + w <= N; i++) { const g = Math.abs(a[i + w].y - a[i].y) / (a[i + w].s - a[i].s); if (g > slope) { slope = g; at = (a[i].s + a[i + w].s) / 2; } }
    const crest = a.filter((p) => p.s >= 1.5).reduce((m, p) => p.y > m.y ? p : m), over = a.filter((p) => p.t > .002).map((p) => ({ s: p.s, d: p.y - kerbAt(p.s) })).filter((p) => p.d > .005);
    const isl = a.filter((p) => p.s >= sOfZ(M.islF) && p.s <= sOfZ(M.islB)).reduce((m, p) => Math.max(m, p.t - .19), 0), door = Math.max(lvl(sOfZ(M.boothF)), lvl(sOfZ((M.boothF + M.boothB) / 2)), lvl(sOfZ(M.boothB))) - M.floor;
    return { slope, at, crest, over, isl, door };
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
      if (r.over.length) say('warn', `ผิวถมสูงกว่าขอบฟุตบาทสูงสุด ${c(Math.max(...r.over.map((p) => p.d)))} ซม. (ช่วง ${r.over[0].s.toFixed(1)}–${r.over.at(-1).s.toFixed(1)} ม.) น้ำฝนจะไหลขึ้นฟุตบาท`);
      if (r.door > 0) say('bad', `ผิวถมสูงกว่าพื้นป้อม ${c(r.door)} ซม. น้ำฝนจะไหลเข้าป้อม`); else if (r.isl > .005) say('warn', `ผิวถมสูงกว่าขอบเกาะป้อม ${c(r.isl)} ซม.`);
      for (const [z, n] of [[M.colF, 'หน้า'], [M.colB, 'หลัง']]) { const d = fill.profile(sOfZ(z)) - M.colBase; if (d > .005) say('warn', `ฐานปูนเสา${n}จมมิด วัสดุถมสัมผัสเสาเหล็ก ${c(d)} ซม. ควรกันสนิม`); }
      const b = fill.profile(sOfZ(M.barrier)); if (b > .02) say('warn', `ตู้ไม้กั้นจะจม ${c(b)} ซม. ต้องยกตู้ขึ้นก่อนเท`);
      for (const [p, n] of [[pts[0], 'ต้นทาง'], [pts.at(-1), 'ปลายทาง']]) if (p.t > 2) say('warn', `${n}เป็นขั้นสูง ${p.t} ซม. ควรลดเป็น 0 เพื่อให้รถขึ้นได้เรียบ`);
    }
    const den = st.kind === 'asphalt' ? 2.35 : 2.4;
    q('#f-out').innerHTML = `<p class="sum">${any ? `ปริมาตร <strong>${res.vol.toFixed(1)} ลบ.ม.</strong> พื้นที่ <strong>${res.area.toFixed(0)} ตร.ม.</strong> น้ำหนักราว <strong>${(res.vol * den).toFixed(0)} ตัน</strong>` : 'ยังไม่ได้ใส่ความหนา'}</p><ul>${out.join('')}</ul>`;
    el.querySelectorAll('.pr').forEach((n, i) => { const p = pts[i], y = fill.baseAt(p.s) + p.t / 100, d = c(y - kerbAt(p.s)); n.innerHTML = `ระดับ ${esc(c(y))} ซม.<br>${d === 0 ? 'เสมอขอบฟุตบาท' : `${d > 0 ? 'สูง' : 'ต่ำ'}กว่าขอบฟุตบาท ${Math.abs(d)}`}`; });
    return r;
  }

  let queued = false;
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; apply(); }); } };
  function apply() {
    res = fill.update(pts.map((p) => ({ s: p.s, t: p.t / 100 })), st.kind);
    draw(); const r = report(), F = st.flood / 100;
    fill.setWater(st.water && F > 0 ? F : null, r.crest.y >= F ? zOf(r.crest.s) : -60);
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* เก็บค่าไม่ได้ก็ใช้งานต่อได้ */ }
    onChange(fill);
  }
  q('#f-kind').onchange = (e) => { st.kind = e.target.value; schedule(); };
  q('#f-flood').oninput = (e) => { st.flood = Math.min(150, Math.max(0, Math.round(+e.target.value || 0))); schedule(); };
  q('#f-flood').onchange = (e) => { e.target.value = st.flood; };
  q('#f-water').onchange = (e) => { st.water = e.target.checked; schedule(); };
  q('#f-add').onclick = () => { // แทรกกลางช่วงที่ห่างที่สุด ด้วยความหนาเดิมของแนว
    let b = 1; for (let i = 2; i < pts.length; i++) if (pts[i].s - pts[i - 1].s > pts[b].s - pts[b - 1].s) b = i;
    const s = Math.round((pts[b].s + pts[b - 1].s) * 5) / 10, e = { s, t: Math.round(fill.profile(s) * 200) / 2 }; st.extra.push(e); rebuild(); cards(); setActive(pts.findIndex((p) => p.e === e)); schedule(); el.querySelectorAll('.pt')[active].querySelector('.ps').focus();
  };
  q('#f-clear').onclick = () => { st.t.fill(0); st.extra = []; active = -1; onActive(null); rebuild(); cards(); schedule(); };
  // ตัวอย่าง: ลาดขึ้นถึงแนวเสาหน้า ทรงระดับผ่านป้อม แล้วลาดลงให้เสมอปลายแอสฟัลต์
  q('#f-demo').onclick = () => { st.t = [0, 13, 18, 16, 16, 16, 15, 12, 0]; st.extra = []; active = -1; onActive(null); rebuild(); cards(); schedule(); };

  rebuild(); cards();
  return { el, fill, apply, draw, get points() { return pts; } };
}
