// พื้นผิวทั้งหมดวาดด้วย canvas ไม่ใช้ไฟล์ภาพภายนอก
import * as THREE from 'three';

let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const rr = (a, b) => a + (b - a) * rnd();

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, cols, s0, s1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[(rnd() * cols.length) | 0];
    const s = rr(s0, s1); g.fillRect(rnd() * w, rnd() * h, s, s);
  }
}
function blotch(g, w, h, n, col, r0, r1) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rr(r0, r1);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
    }
  }
}

export function asphalt(coarse) {
  return tex(canvas(512, 512, (g, w, h) => {
    g.fillStyle = coarse ? '#5c6064' : '#74777a'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 24, 'rgba(30,32,36,.12)', 40, 120);
    speckle(g, w, h, coarse ? 15000 : 9000, coarse ? ['#4a4d51', '#6f7377', '#53565a', '#7d8182'] : ['#6d7073', '#7c8083', '#707376'], 1, coarse ? 3.4 : 2.2);
  }));
}
export function concrete(joint) {
  return tex(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#b3aea0'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 26, 'rgba(70,64,52,.13)', 30, 120);
    blotch(g, w, h, 14, 'rgba(235,230,215,.16)', 30, 90);
    speckle(g, w, h, 6000, ['#a09b8d', '#c2bdb0', '#969183'], 1, 2.2);
    if (joint) { g.fillStyle = '#5d594f'; for (let i = 0; i < joint; i++) g.fillRect(i * w / joint, 0, 3, h); }
  }));
}
// คอนกรีตพิมพ์ลายพัด (stamped concrete) — ใช้ทั้งสีและ bump
export function fanPaving() {
  const N = 1024, cols = 2, R = N / 4, step = N / 4, C = 5;
  const make = (bump) => canvas(N, N, (g) => {
    g.fillStyle = bump ? '#fff' : '#b98474'; g.fillRect(0, 0, N, N);
    const line = bump ? '#222' : '#6d483e';
    for (let row = -2; row <= 6; row++) {
      const off = ((row % 2) + 2) % 2 ? R : 0, cy = row * step + R * 0.2;
      for (let i = -1; i <= cols; i++) {
        const cx = i * 2 * R + off + R;
        g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
        const idx = ((row + 8) % 4) * 7 + ((i + cols) % cols) * 3;
        if (!bump) { g.fillStyle = ['#bd8878', '#b27d6d', '#c49181', '#b58373', '#ad7a6c'][idx % 5]; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); }
        g.strokeStyle = line; g.lineWidth = bump ? 5 : 3.4;
        for (let k = C; k >= 1; k--) {
          const r = R * k / C - 1; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
          const n = 2 + k * 5;
          for (let a = 0; a < n; a++) {
            const th = (a + (k % 2) / 2) / n * Math.PI * 2;
            g.beginPath(); g.moveTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r);
            g.lineTo(cx + Math.cos(th) * (r - R / C), cy + Math.sin(th) * (r - R / C)); g.stroke();
          }
        }
        g.restore();
      }
    }
    if (!bump) { blotch(g, N, N, 26, 'rgba(60,45,40,.12)', 60, 200); blotch(g, N, N, 16, 'rgba(235,205,190,.14)', 50, 160); }
  });
  return { map: tex(make(false)), bump: tex(make(true), false) };
}
export function grass() {
  return tex(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#6f7a45'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 20, 'rgba(140,118,78,.4)', 30, 100);
    blotch(g, w, h, 16, 'rgba(62,92,38,.4)', 30, 90);
    speckle(g, w, h, 16000, ['#5d6c38', '#84904f', '#94875a', '#4f6130'], 1, 3);
  }));
}
export function foliage() {
  return tex(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#3f5f26'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = ['#567d30', '#6f9a3f', '#34521f', '#86ad4e', '#2b451a'][(rnd() * 5) | 0];
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(3, 6), rr(2, 3.4), rr(0, 3), 0, 7); g.fill();
    }
  }));
}
export function leafCard() {
  const t = tex(canvas(128, 128, (g) => {
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 7, r = Math.sqrt(rnd()) * 48;
      g.fillStyle = ['#5d8334', '#74a042', '#456a28', '#8bb052'][(rnd() * 4) | 0];
      g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 9, 4.2, rnd() * 7, 0, 7); g.fill();
    }
  }));
  return t;
}
export function corrugated() {
  return tex(canvas(64, 256, (g, w, h) => {
    for (let y = 0; y < h; y++) {
      const p = (y % 64) / 64, v = p < .12 ? 168 : p < .2 ? 246 : 222;
      g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(0, y, w, 1);
    }
  }));
}
export function tileWall() {
  return tex(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#5d5148'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
      const v = rr(-8, 8); g.fillStyle = `rgb(${140 + v},${122 + v},${108 + v})`;
      g.fillRect(x * 64 + (y % 2) * 32 + 1, y * 32 + 1, 62, 30);
    }
  }));
}
export function stripes(a, b, n, w = 256, h = 16) {
  return tex(canvas(w, h, (g) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * w / n, 0, w / n + 1, h); } }));
}
export function kerbPaint(a, b, worn = .35) {
  return tex(canvas(512, 64, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w / 2, h); g.fillStyle = b; g.fillRect(w / 2, 0, w / 2, h);
    blotch(g, w, h, 30, `rgba(120,112,98,${worn})`, 8, 40);
    speckle(g, w, h, 1500, ['rgba(110,100,88,.3)', 'rgba(230,225,215,.3)'], 1, 2.4);
  }));
}
export function sign(w, h, draw) { const t = tex(canvas(w, h, draw)); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
export function glow() {
  return tex(canvas(128, 128, (g) => {
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.18, 'rgba(255,250,235,.55)'); q.addColorStop(1, 'rgba(255,245,220,0)');
    g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  }));
}
