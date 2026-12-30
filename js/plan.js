// ภาพมุมบนสำหรับกำหนดขอบเขตการถม ด้านหน้าและด้านหลังป้อม
// จุดเก็บเป็น { x: ตำแหน่งขวางถนน (ม.), d: ระยะที่ร่นเข้าจากแนวเดิม (ม.) } ค่าติดลบคือขยายออก
import { offK, LINE_IN, asphaltEnd } from './ground.js';
import { limitZ, extOf, XE, EXT, MIN } from './fill.js';

const NS = 'http://www.w3.org/2000/svg', NEAR = 14, HB = 8.4;
export const planDefault = (front) => (front ? [-15, -10, -5, 0, 5, 10, 15] : [-5.5, -2.7, 0, 2.7, 5.5]).map((x) => ({ x, d: 0 }));

export function createPlan({ front, ground, fill, M, pts: get, change, onSelect }) {
  const el = document.createElement('div'), half = front ? XE : HB, roof = front ? M.roofF : M.roofB, sg = front ? 1 : -1;
  const maxY = (x) => (limitZ(front, x) - roof) * sg, yOf = (p) => maxY(p.x) - p.d, zAt = (y) => roof + sg * y; // y = ระยะจากแนวขอบหลังคา
  const clampY = (x, y) => Math.min(maxY(x) + extOf(front, x), Math.max(MIN, y)), setY = (p, y) => { p.d = maxY(p.x) - clampY(p.x, y); if (Math.abs(p.d) < .03) p.d = 0; };
  const side = front ? 'หน้า' : 'หลัง';
  el.innerHTML = `<div class="fbar"><span class="grow"><strong>คลิกบนภาพเพื่อกำหนดขอบเขต</strong> คลิกใกล้จุดเดิมจะย้ายจุดนั้น คลิกที่อื่นจะเพิ่มจุด ลากจุดได้ทุกทิศ</span>
    <button type="button" data-a="add">เพิ่มจุด</button><button type="button" data-a="del" disabled>ลบจุดที่เลือก</button><button type="button" data-a="reset">คืนค่าเริ่มต้น</button></div>
    <div class="fscroll"><div class="plan"></div></div>
    <p class="fhelp">${front ? 'ค่าเริ่มต้นโค้งห่างเส้นเหลือง 20 ซม. แล้วต่อไปชนฟุตบาททั้งสองข้าง ปรับร่นเข้าหาหลังคาได้ ไกลสุดห่างเส้นเหลือง 20 ซม.' : `ค่าเริ่มต้นเป็นแนวตรงขนานหลังคา เส้นประคือขอบแอสฟัลต์เดิม ปรับร่นเข้าหรือขยายออกได้อีก ${EXT} ม.`} ความหนาจะไล่ระดับตามขอบเขตใหม่ให้เอง</p><div class="cards"></div>`;
  const q = (s) => el.querySelector(s), box = q('.plan'), del = q('[data-a=del]');
  let active = -1, drag = null, geo = null, touch = false, onHandle = false;
  const sort = () => get().sort((a, b) => a.x - b.x);
  const select = (i) => { active = i; el.querySelectorAll('.pt').forEach((c, j) => c.classList.toggle('on', j === i)); del.disabled = i < 0 || get().length <= 2; del.textContent = i < 0 ? 'ลบจุดที่เลือก' : `ลบจุดที่ ${i + 1}`; onSelect(); };
  const remove = (i) => { if (get().length <= 2) return; get().splice(i, 1); cards(); select(-1); change(); };
  const add = (x, y) => { const p = { x, d: 0 }; setY(p, y); get().push(p); sort(); cards(); return get().indexOf(p); };

  function cards() {
    q('.cards').innerHTML = get().map((p, i) => `<div class="pt"><div class="pn"><b>${i + 1}</b><span class="nm">จุดที่ ${i + 1}</span><button type="button" class="x" ${get().length <= 2 ? 'disabled' : ''} aria-label="ลบจุดที่ ${i + 1}">ลบ</button></div>
      <label>จากซ้าย <input class="px" type="number" min="0" max="${2 * half}" step="0.1" inputmode="decimal"> ม.</label><label>จากหลังคา <input class="py" type="number" min="${MIN}" step="0.05" inputmode="decimal"> ม.</label></div>`).join('');
    el.querySelectorAll('.pt').forEach((c, i) => {
      const p = get()[i], a = c.querySelector('.px'), b = c.querySelector('.py');
      c.onpointerenter = c.onfocusin = () => { select(i); draw(); }; c.querySelector('.x').onclick = () => remove(i);
      b.onchange = () => { if (b.value !== '') { setY(p, +b.value); change(); } values(); };
      a.onchange = () => {
        const x = Math.min(half, Math.max(-half, +a.value - half)); if (a.value === '' || get().some((o) => o !== p && Math.abs(o.x - x) < .1)) return values();
        const y = yOf(p); p.x = x; setY(p, y); sort(); cards(); select(get().indexOf(p)); change();
      };
    });
    values();
  }
  const values = () => el.querySelectorAll('.pt').forEach((c, i) => { const p = get()[i]; c.querySelector('.px').value = (p.x + half).toFixed(1); c.querySelector('.py').value = yOf(p).toFixed(2); });

  function draw() {
    const cw = q('.fscroll').clientWidth || 900, L = 44, R = 14, top = 10, span = 2 * half + .6, z0 = front ? roof - .9 : roof - 11.9, z1 = front ? roof + 6.2 : roof + .9;
    const k = front ? Math.min(34, (Math.max(560, cw) - L - R) / span) : 23, W = L + R + span * k, H = top + (z1 - z0) * k + 38, bot = H - 38;
    const X = (x) => L + (x + half + .3) * k, Y = (z) => top + (z - z0) * k, P = (a) => a.map(([x, z]) => `${X(x).toFixed(1)},${Y(z).toFixed(1)}`).join(' '); geo = { W, H, L, R, top, bot, X, Y, k, z0 };
    const id = front ? 'pf' : 'pb', xs = Array.from({ length: 101 }, (_, i) => -half + 2 * half * i / 100);
    let g = `<defs><clipPath id="${id}"><rect x="${L}" y="${top}" width="${W - L - R}" height="${bot - top}"/></clipPath></defs><g clip-path="url(#${id})"><rect x="${L}" y="${top}" width="${W - L - R}" height="${bot - top}" fill="var(--soil)"/>`;
    g += `<polygon points="${P(fill.region(front, roof))}" fill="#4d5766" fill-opacity=".88"/>`;
    for (const [m, path] of [[1, ground.R], [-1, ground.L]]) { // ฟุตบาทสองข้าง
      const p = path.filter((v) => v.z > z0 - 3 && v.z < z1 + 6 && v.x < 24), o = p.map((v) => { const [x, z] = ground.at(v, v.w); return [m * x, z]; }).reverse();
      g += `<polygon points="${P([...p.map((v) => [m * v.x, v.z]), ...o])}" fill="var(--isl)"/><polyline points="${P(p.map((v) => [m * v.x, v.z]))}" fill="none" stroke="#d9772f" stroke-width="2.5"/>`;
    }
    if (front) g += `<polyline points="${P(xs.map((x) => offK(x * 1.1, LINE_IN)))}" fill="none" stroke="#d9ac45" stroke-width="${.13 * k}"/>`;
    g += `<rect x="${X(-9.4)}" y="${front ? top : Y(roof)}" width="${18.8 * k}" height="${.9 * k}" fill="var(--roof)"/><text x="${X(0)}" y="${(front ? top : Y(roof)) + .45 * k + 4}" text-anchor="middle" style="fill:var(--paper)">แนวหลังคาด้าน${side}ป้อม</text>`;
    const yT = Math.floor(front ? 6 : 11);
    for (let y = 1; y <= yT; y++) g += `<line x1="${L}" x2="${W - R}" y1="${Y(zAt(y))}" y2="${Y(zAt(y))}" stroke="var(--ink)" stroke-opacity=".13"/>`;
    g += `<polyline points="${P((front ? xs : xs.filter((x) => Math.abs(x) < 5.6)).map((x) => [x, front ? limitZ(true, x) : asphaltEnd(x)]))}" fill="none" stroke="var(--ink)" stroke-width="1.2" stroke-dasharray="5 4"/><polyline points="${P(fill.edge(front))}" fill="none" stroke="#ff2e63" stroke-width="2.5"/>`;
    g += `<text class="h" x="${X(0)}" y="${front ? bot - 8 : top + 16}" text-anchor="middle">${front ? 'ถนนหน้าหมู่บ้าน' : 'ในหมู่บ้าน'}</text></g>`;
    for (let y = 0; y <= yT; y += front ? 1 : 2) g += `<text class="s" x="${L - 6}" y="${Y(zAt(y)) + 4}" text-anchor="end">${y}</text>`;
    for (let u = 0; u <= 2 * half; u += 2) g += `<text class="s" x="${X(u - half)}" y="${bot + 15}" text-anchor="middle">${u}</text>`;
    g += `<text class="s" x="${L}" y="${H - 5}">ซ้าย</text><text class="s" x="${(L + W - R) / 2}" y="${H - 5}" text-anchor="middle">ระยะจากขอบซ้าย (ม.) แกนตั้ง: ระยะจากหลังคา (ม.)</text><text class="s" x="${W - R}" y="${H - 5}" text-anchor="end">ขวา</text>`;
    get().forEach((p, i) => { const x = X(p.x), y = Y(zAt(yOf(p))), on = i === active; g += `<g class="hd" data-i="${i}"><circle cx="${x}" cy="${y}" r="18" fill="transparent"/><circle cx="${x}" cy="${y}" r="${on ? 11 : 9.5}" fill="${on ? '#ff2e63' : '#1c2fa3'}" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" style="fill:#fff;font-weight:600">${i + 1}</text></g>`; });
    if (drag) { const p = get()[drag.i]; g += label(X(p.x), Y(zAt(yOf(p))), `จากซ้าย ${(p.x + half).toFixed(1)} จากหลังคา ${yOf(p).toFixed(2)} ม.`); }
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:${W}px;height:${H}px" role="img" aria-label="ภาพมุมบนขอบเขตการถมด้าน${side}ป้อม">${g}</svg>`;
  }
  const label = (x, y, t) => `<text class="h big" x="${Math.min(geo.W - 130, Math.max(geo.L + 120, x))}" y="${y - 18 < 24 ? y + 30 : y - 18}" text-anchor="middle">${t}</text>`;

  function spot(e) {
    const r = box.firstChild.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, { W, L, R, top, bot, X, Y, k, z0 } = geo;
    if (px < L || px > W - R || py < top || py > bot) return null;
    const a = get(), i = a.reduce((b, p, j) => Math.abs(X(p.x) - px) < Math.abs(X(a[b].x) - px) ? j : b, 0), hit = Math.abs(X(a[i].x) - px) <= NEAR;
    const x = hit ? a[i].x : Math.min(half, Math.max(-half, Math.round(((px - L) / k - half - .3) * 10) / 10));
    let y = clampY(x, Math.round((z0 + (py - top) / k - roof) * sg * 20) / 20); if (Math.abs(y - maxY(x)) * k < 5) y = maxY(x); // ดูดเข้าแนวเดิม
    return { i: hit ? i : -1, x, y, px: X(x), py: Y(zAt(y)) };
  }
  function place(e) { const s = spot(e); if (!s) return -1; let i = s.i; if (i < 0) i = add(s.x, s.y); else setY(get()[i], s.y); values(); select(i); change(); return i; }
  const unghost = () => box.querySelector('.ghost')?.remove(), grab = (i, e) => { drag = { i, cx: e.clientX, cy: e.clientY, x: get()[i].x, y: yOf(get()[i]), id: e.pointerId, mx: false, my: false }; };
  box.addEventListener('pointermove', (e) => {
    unghost(); if (drag || e.pointerType === 'touch' || e.target.closest('.hd')) return; const s = spot(e); if (!s) return;
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'ghost'); g.setAttribute('pointer-events', 'none');
    g.innerHTML = `<circle cx="${s.px}" cy="${s.py}" r="7" fill="none" stroke="#ff2e63" stroke-width="2"/>` + label(s.px, s.py, `${s.i < 0 ? 'จุดใหม่' : `จุด ${s.i + 1}`} จากหลังคา ${s.y.toFixed(2)} ม.`); box.firstChild.append(g);
  });
  box.addEventListener('pointerleave', unghost);
  box.addEventListener('touchstart', (e) => { if (e.target.closest('.hd')) e.preventDefault(); }, { passive: false });
  box.addEventListener('click', (e) => { if (touch && !onHandle) place(e); });
  box.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.hd'); touch = e.pointerType === 'touch'; onHandle = !!h; if (e.button || (!h && touch)) return; e.preventDefault();
    if (h && touch) box.setPointerCapture(e.pointerId);
    if (h) { grab(+h.dataset.i, e); select(drag.i); draw(); } else { const i = place(e); if (i >= 0) grab(i, e); }
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return; const a = get(), p = a[drag.i], dx = e.clientX - drag.cx, dy = e.clientY - drag.cy;
    if (Math.abs(dx) > 8) drag.mx = true; if (Math.abs(dy) > 4) drag.my = true; if (!drag.mx && !drag.my) return;
    if (drag.mx) p.x = Math.min((a[drag.i + 1]?.x ?? half + .2) - .2, Math.max((a[drag.i - 1]?.x ?? -half - .2) + .2, Math.round((drag.x + dx / geo.k) * 10) / 10));
    let y = drag.my ? Math.round((drag.y + sg * dy / geo.k) * 20) / 20 : drag.y; if (Math.abs(y - maxY(p.x)) * geo.k < 5) y = maxY(p.x);
    setY(p, y); values(); change();
  });
  const end = (e) => { if (drag && e.pointerId === drag.id) { drag = null; draw(); } }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
  del.onclick = () => { if (active >= 0) remove(active); };
  q('[data-a=add]').onclick = () => { const a = get(); let b = 1; for (let i = 2; i < a.length; i++) if (a[i].x - a[i - 1].x > a[b].x - a[b - 1].x) b = i; const x = Math.round((a[b].x + a[b - 1].x) * 5) / 10, i = add(x, maxY(x) - (a[b].d + a[b - 1].d) / 2); select(i); change(); };
  q('[data-a=reset]').onclick = () => { get().splice(0, Infinity, ...planDefault(front)); cards(); select(-1); change(); };
  cards();
  return { el, draw };
}
