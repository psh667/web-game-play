'use strict';
// 1장의 무대: 원룸 → 복도 → 골목 → 큰길 → 편의점. 단위는 미터, 북쪽이 -z.
const solids = [];                                         // {x0,x1,z0,z1,h}
const World = { doors: {}, items: {}, blink: [], bags: [], cars: [], buses: [], shelves: [], night: 0 };

function paint(w, h, fn, meters = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (meters) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData = { m: meters }; }
  return t;
}
const speckle = (g, w, h, n, a, dark = 0) => { for (let i = 0; i < n; i++) { const v = Math.random() < 0.5 ? dark : 255; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`; const s = 1 + Math.random() * 2; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };
const stains = (g, w, h, n, col = '20,14,10') => { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = 12 + Math.random() * w * 0.14, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},.32)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
function surface(meters, base, fn, extra = {}) {
  const map = paint(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); fn(g, w, h); }, meters);
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.2, roughness: 0.9, ...extra }); m.userData.m = meters; return m;
}
const plain = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const lit = (color, k = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

const M = {
  paper: surface(2, '#b9ad94', (g, w, h) => { g.fillStyle = '#a99c81'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 26, h); speckle(g, w, h, 5000, .06); stains(g, w, h, 7, '70,50,20'); }),
  plaster: surface(3, '#a9a79c', (g, w, h) => { speckle(g, w, h, 9000, .08); stains(g, w, h, 12); g.fillStyle = '#6d7a72'; g.fillRect(0, h * .62, w, h * .38); speckle(g, w, h, 3000, .08); }),
  brick: surface(2, '#574b44', (g, w, h) => { for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = -64; x < w; x += 128) { const v = 96 + Math.random() * 34; g.fillStyle = `rgb(${v + 28},${v * .66},${v * .52})`; g.fillRect(x + (r % 2) * 64 + 3, y + 3, 122, 26); if (x < 0) g.fillRect(x + (r % 2) * 64 + 3 + w, y + 3, 122, 26); } speckle(g, w, h, 9000, .12); stains(g, w, h, 12); }),
  concrete: surface(4, '#8b8b88', (g, w, h) => { speckle(g, w, h, 12000, .1); stains(g, w, h, 16); g.strokeStyle = '#0005'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }),
  asphalt: surface(6, '#4b4b4e', (g, w, h) => { speckle(g, w, h, 26000, .16); stains(g, w, h, 14, '8,8,10'); g.strokeStyle = '#1c1c1ecc'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += rnd(-34, 34), y += rnd(-34, 34)); g.stroke(); } }, { roughness: 0.82 }),
  lino: surface(1.6, '#8e7350', (g, w, h) => { for (let y = 0; y < h; y += 64) { const o = Math.random() * w; for (let i = 0; i < 2; i++) { const v = rnd(-10, 14); g.fillStyle = `rgb(${142 + v},${112 + v},${76 + v})`; g.fillRect(i ? 0 : o, y, i ? o - 3 : w - o, 62); } g.fillStyle = '#4a3925'; g.fillRect(0, y + 62, w, 2); } speckle(g, w, h, 4000, .06); }, { roughness: 0.55 }),
  tile: surface(1.2, '#c9c9c2', (g, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const v = rnd(-8, 8); g.fillStyle = `rgb(${205 + v},${205 + v},${197 + v})`; g.fillRect(x * 256 + 2, y * 256 + 2, 252, 252); } speckle(g, w, h, 5000, .06); stains(g, w, h, 4); }, { roughness: 0.4 }),
  facade: surface(9, '#77736c', (g, w, h) => { speckle(g, w, h, 9000, .08); stains(g, w, h, 12); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const X = x * 170 + 34, Y = y * 170 + 40; g.fillStyle = '#3c3a38'; g.fillRect(X - 5, Y - 5, 112, 96); g.fillStyle = Math.random() < .25 ? '#8d6a3a' : '#1b2129'; g.fillRect(X, Y, 102, 86); g.fillStyle = '#4b4a47'; g.fillRect(X + 49, Y, 4, 86); g.fillStyle = '#5b5751'; g.fillRect(X - 8, Y + 90, 118, 7); } }),
  shutter: surface(1, '#93989b', (g, w, h) => { for (let y = 0; y < h; y += 64) { const q = g.createLinearGradient(0, y, 0, y + 64); q.addColorStop(0, '#c3c8ca'); q.addColorStop(.5, '#8d9295'); q.addColorStop(1, '#4c5053'); g.fillStyle = q; g.fillRect(0, y, w, 64); } stains(g, w, h, 6, '90,50,20'); }, { metalness: 0.5, roughness: 0.5 }),
  wood: plain('#6f4e30'), dark: plain('#26272b'), white: plain('#d8d5cc', { roughness: 0.5 }), metal: plain('#8d9298', { metalness: 0.6, roughness: 0.4 }), glass: plain('#16202a', { roughness: 0.1, metalness: 0.6 }), rubber: plain('#141416'), ceil: plain('#c4c0b4'),
};

function add(geo, mat, x, y, z, { parent = scene, cast = true, ry = 0, rx = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, n = 12, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
function solid(x0, x1, z0, z1, h) { const s = { x0, x1, z0, z1, h, on: true }; solids.push(s); return s; }
function block(x0, x1, z0, z1, y0, y1, mat, hit = true, cast = true) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, geo = box(w, h, d), mpt = mat.userData.m;
  if (mpt) {                                                // 벽 크기와 상관없이 무늬 크기를 일정하게
    const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; uv.setXY(i, uv.getX(i) * a / mpt, uv.getY(i) * b / mpt); }
  }
  const m = add(geo, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, { cast });
  if (hit) m.userData.solid = solid(x0, x1, z0, z1, y1);
  return m;
}
const FONT = '"Noto Sans CJK KR", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
function sign(text, bg, fg, w, h, x, y, z, ry = 0, glow = 0) {
  const map = paint(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; let s = H * .68; do { g.font = `900 ${s}px ${FONT}`; s *= .95; } while (g.measureText(text).width > W * .92); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + s * .05); speckle(g, W, H, 1500, .12); });
  const mat = glow ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color().setScalar(glow) }) : new THREE.MeshStandardMaterial({ map, roughness: .7 });
  return add(new THREE.PlaneGeometry(w, h), mat, x, y, z, { ry, cast: false });
}
function door(id, x, z, w, vertical, color) {
  const g = new THREE.Group(); scene.add(g); g.position.set(x, 0, z);
  add(vertical ? box(.06, 2.1, w) : box(w, 2.1, .06), plain(color, { roughness: .5 }), vertical ? 0 : w / 2, 1.05, vertical ? w / 2 : 0, { parent: g });
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.035, 8, 6), M.metal, vertical ? s * .07 : w - .1, 1, vertical ? w - .1 : s * .07, { parent: g });
  const d = { g, open: false, turn: 0, vertical, x, z, solid: vertical ? solid(x - .06, x + .06, z, z + w, 2.1) : solid(x, x + w, z - .06, z + .06, 2.1) };
  return World.doors[id] = d;
}
function setDoor(id, open, now) { const d = World.doors[id]; d.open = open; d.solid.on = !open; if (now) d.turn = open ? 1 : 0; else Sound.door(d); Nav.build(); }

function car(x, z, ry, color, police, cover) {
  const g = new THREE.Group(); scene.add(g); World.cars.push(g); g.userData.cover = cover; g.position.set(x, 0, z); g.rotation.y = ry;
  const s = new THREE.Shape(); s.moveTo(-2.15, .32); s.lineTo(2.2, .32); s.lineTo(2.25, .78); s.lineTo(1.15, .95); s.lineTo(.5, 1.45); s.lineTo(-1.15, 1.45); s.lineTo(-1.75, 1); s.lineTo(-2.2, .92);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.66, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2 }); geo.translate(0, 0, -.83);
  add(geo, plain(color, { metalness: .35, roughness: .4 }), 0, 0, 0, { parent: g });
  const pane = new THREE.Shape(); pane.moveTo(-1.5, 1.0); pane.lineTo(1.0, .98); pane.lineTo(.46, 1.4); pane.lineTo(-1.1, 1.4);
  const pg = new THREE.ExtrudeGeometry(pane, { depth: 1.83, bevelEnabled: false }); pg.translate(0, 0, -.915); add(pg, M.glass, 0, 0, 0, { parent: g });
  add(box(.75, .02, 1.45), M.glass, .87, 1.21, 0, { parent: g, rz: -.72 });
  for (const wx of [-1.4, 1.42]) for (const wz of [-.82, .82]) { add(cyl(.34, .22, 16), M.rubber, wx, .34, wz, { parent: g, rx: Math.PI / 2 }); add(cyl(.18, .24, 8), M.metal, wx, .34, wz, { parent: g, rx: Math.PI / 2 }); }
  for (const wz of [-.62, .62]) { add(box(.05, .14, .32), police ? lit('#ffe9c0', 2) : M.white, 2.3, .68, wz, { parent: g, cast: false }); add(box(.05, .13, .3), plain('#7a1712'), -2.24, .78, wz, { parent: g, cast: false }); }
  if (police) {
    g.userData.police = [];
    add(box(1.5, .3, 1.9), plain('#1d3f8f'), -.35, .72, 0, { parent: g });
    for (const [wz, c] of [[-.4, '#ff2a20'], [.4, '#2a5bff']]) { const m = lit(c, 3); add(box(.3, .14, .6), m, -.3, 1.6, wz, { parent: g, cast: false }); g.userData.police.push(g.children.at(-1)); World.blink.push({ m, base: m.color.clone(), rate: 7, phase: wz > 0 ? Math.PI : 0 }); }
    for (const q of [1, -1]) { const t = sign('경찰', '#1d3f8f', '#fff', .9, .3, 0, 0, 0); g.add(t); t.position.set(-.35, .72, q * .96); t.rotation.y = q > 0 ? 0 : Math.PI; g.userData.police.push(t); }
  }
  const c = Math.abs(Math.cos(ry)), n = Math.abs(Math.sin(ry)), hx = 2.2 * c + .9 * n, hz = 2.2 * n + .9 * c; solid(x - hx, x + hx, z - hz, z + hz, 1.35);
}
function bus(x, z, ry, color) {
  const g = new THREE.Group(); scene.add(g); World.buses.push(g); g.userData.color = color; g.position.set(x, 0, z); g.rotation.y = ry;
  add(box(11, 2.7, 2.5), plain(color, { roughness: .5 }), 0, 1.75, 0, { parent: g }); add(box(10.4, .95, 2.54), M.glass, 0, 2.2, 0, { parent: g }); add(box(11.04, .2, 2.56), M.white, 0, 1.3, 0, { parent: g });
  for (const wx of [-3.6, 3.6]) add(cyl(.5, 2.6, 16), M.rubber, wx, .5, 0, { parent: g, rx: Math.PI / 2 });
}
function pole(x, z) {
  add(cyl(.17, 9, 10, .12), M.concrete, x, 4.5, z); add(box(1.8, .1, .1), M.metal, x, 8.1, z); add(cyl(.24, .7, 10), M.metal, x + .35, 7.2, z); solid(x - .17, x + .17, z - .17, z + .17, 5);
}
function wire(x0, y0, z0, x1, y1, z1, sag = .7) {
  const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2 - sag, (z0 + z1) / 2), new THREE.Vector3(x1, y1, z1));
  add(new THREE.TubeGeometry(c, 14, .018, 4), M.rubber, 0, 0, 0, { cast: false });
}
const bagGeo = new THREE.SphereGeometry(.34, 9, 7); { const p = bagGeo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 5 + p.getY(i) * 9) * .07; p.setXYZ(i, p.getX(i) * k, p.getY(i) * .85 + (p.getY(i) > .28 ? .08 : 0), p.getZ(i) * k); } bagGeo.computeVertexNormals(); }
function trash(x, z, n) { for (let i = 0; i < n; i++) World.bags.push(add(bagGeo, plain(['#22252a', '#c9c4b0', '#3d5a48'][i % 3], { roughness: .4 }), x + (i % 2) * .5 - .2, .27 + (i > 3 ? .4 : 0), z + Math.floor(i / 2) * .5, { ry: i * 2 })); solid(x - .5, x + .6, z - .3, z + Math.ceil(n / 2) * .5, .6); }
function acUnit(x, y, z, ry) { const g = new THREE.Group(); scene.add(g); g.position.set(x, y, z); g.rotation.y = ry; add(box(.8, .58, .3), M.white, 0, 0, 0, { parent: g }); add(new THREE.CircleGeometry(.22, 16), M.dark, -.1, 0, .16, { parent: g, cast: false }); }

function buildRoom() {
  const H = 2.6;
  block(-3, 3, 0, 6, -.2, 0, M.lino, false, false); block(-4, 12.2, -2.2, 0, -.2, .002, M.concrete, false, false);
  block(-4.2, 12.4, -2.4, 6.2, H, H + .2, M.ceil, false);                       // 천장
  block(-3.2, -3, -.1, 2, 0, H, M.paper); block(-3.2, -3, 4, 6.2, 0, H, M.paper); block(-3.2, -3, 2, 4, 0, .9, M.paper); block(-3.2, -3, 2, 4, 2.1, H, M.paper, false); solids.push({ x0: -3.2, x1: -3, z0: 2, z1: 4, h: 3, on: true, glass: true });
  for (const [z0, z1] of [[2, 2.06], [2.97, 3.03], [3.94, 4]]) block(-3.13, -3.07, z0, z1, .9, 2.1, M.white, false); for (const y of [.9, 2.04]) block(-3.13, -3.07, 2, 4, y, y + .06, M.white, false);
  block(-3.2, 12.2, 6, 6.2, 0, H, M.paper); block(3, 3.2, .1, 6, 0, H, M.paper);
  block(-3, 1, 0, .1, 0, H, M.paper); block(2, 3.2, 0, .1, 0, H, M.paper); block(1, 2, 0, .1, 2.1, H, M.paper, false);
  block(-4, 1, -.1, 0, 0, H, M.plaster); block(2, 12.2, -.1, 0, 0, H, M.plaster); block(1, 2, -.1, 0, 2.1, H, M.plaster, false);
  block(-4.2, 12.2, -2.4, -2.2, 0, H, M.plaster); block(-4.2, -4, -2.2, 0, 0, H, M.plaster);
  block(12, 12.2, -2.2, -1.65, 0, H, M.plaster); block(12, 12.2, -.55, 6, 0, H, M.plaster); block(12, 12.2, -1.65, -.55, 2.1, H, M.plaster, false);
  door('room', 1, 0, 1, false, '#7b5a3a'); door('exit', 12.1, -1.65, 1.1, true, '#4b6257');
  // 이웃집 문
  for (const [x, n] of [[-2.4, '101'], [4.6, '103'], [8.4, '104']]) { add(box(.95, 2.08, .05), plain('#5a4534', { roughness: .5 }), x, 1.04, -.12); add(new THREE.SphereGeometry(.035, 8, 6), M.metal, x + .38, 1, -.18); sign(n, '#e8e2cf', '#222', .22, .1, x, 1.72, -.151, Math.PI); }
  sign('102', '#e8e2cf', '#222', .22, .1, 1.5, 2.28, -.107, Math.PI);
  const note = paint(256, 340, (g, w, h) => { g.fillStyle = '#f3ecc4'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3261e'; g.font = `900 44px ${FONT}`; g.textAlign = 'center'; g.fillText('월세', w / 2, 74); g.fillText('밀린 거', w / 2, 130); g.fillStyle = '#222'; g.font = `700 32px ${FONT}`; g.fillText('3개월째', w / 2, 200); g.fillText('- 집주인 -', w / 2, 280); });
  add(new THREE.PlaneGeometry(.24, .32), new THREE.MeshStandardMaterial({ map: note }), 1.5, 1.5, -.04, { parent: scene, ry: Math.PI, cast: false }).userData.note = true;
  for (let i = 0; i < 3; i++) add(box(.35, .28 + i * .05, .3), plain(['#a57c4e', '#8f6a40', '#b58a58'][i]), 6.4 + (i % 2) * .1, .15 + i * .3, -.35, { ry: i * .2 }); solid(6.2, 6.7, -.6, -.1, 1);
  // 침대, 책상, 살림
  add(box(1.25, .3, 2.1), M.wood, -2.2, .15, 4.85); add(new THREE.CapsuleGeometry(.12, 1.7, 3, 8), M.white, -2.2, .38, 4.85, { rx: Math.PI / 2 }).scale.set(4.7, 1, 1); solid(-2.85, -1.55, 3.8, 5.95, .55);
  const quilt = new THREE.PlaneGeometry(1.4, 1.5, 14, 14); { const p = quilt.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7 + p.getY(i) * 3) * .045 + Math.sin(p.getY(i) * 9) * .03 + .03); quilt.computeVertexNormals(); }
  add(quilt, plain('#3f5873', { side: THREE.DoubleSide, roughness: 1 }), -2.05, .54, 4.5, { rx: -Math.PI / 2, rz: .22 }); add(new THREE.CapsuleGeometry(.13, .4, 3, 8), plain('#c8c2b4'), -2.2, .6, 5.6, { rz: Math.PI / 2 });
  add(box(1.5, .05, .65), M.wood, 2.2, .74, 4.6, { ry: Math.PI / 2 }); for (const [a, b] of [[1.95, 3.95], [2.75, 3.95], [1.95, 5.25], [2.75, 5.25]]) add(box(.05, .74, .05), M.wood, a - .05, .37, b); solid(1.85, 2.95, 3.85, 5.35, .78);
  add(box(.05, .42, .68), M.dark, 2.65, 1.06, 4.6); add(box(.2, .02, .3), M.dark, 2.6, .78, 4.6); add(box(.06, .2, .06), M.dark, 2.65, .87, 4.6);
  const jobs = paint(512, 320, (g, w, h) => { g.fillStyle = '#e9eef4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2458c5'; g.fillRect(0, 0, w, 54); g.fillStyle = '#fff'; g.font = `800 30px ${FONT}`; g.fillText('지원 현황', 20, 38); g.font = `600 26px ${FONT}`; for (let i = 0; i < 5; i++) { g.fillStyle = '#333'; g.fillText(`지원 ${i + 1}`, 24, 98 + i * 46); g.fillStyle = '#c0392b'; g.fillText('불합격', 380, 98 + i * 46); } });
  add(new THREE.PlaneGeometry(.64, .38), new THREE.MeshBasicMaterial({ map: jobs, color: '#c8c8c8' }), 2.62, 1.06, 4.6, { ry: -Math.PI / 2, cast: false });
  add(box(.16, .02, .44), M.dark, 2.25, .78, 4.6); for (let i = 0; i < 4; i++) add(cyl(.05, .11, 10, .06), plain(['#c8382c', '#e8b02e', '#c8382c', '#2f7a46'][i]), 2.1 + (i % 2) * .16, .83, 5.05 + Math.floor(i / 2) * .16);
  add(box(.62, 1.6, .6), M.white, -2.6, .8, .5); add(box(.02, .5, .03), M.metal, -2.28, 1.1, .3); solid(-2.95, -2.25, .1, .85, 1.6);
  for (let i = 0; i < 5; i++) add(new THREE.IcosahedronGeometry(.13, 1), plain(['#5b2f35', '#35506a', '#777', '#40573d', '#8a6a3b'][i], { roughness: 1 }), -.5 + i * .23, .05, 5.5 - (i % 3) * .24).scale.set(1.6, .45, 1.2);
  // 물건
  const bat = World.items.bat = add(makeBat(), M.wood, 2.72, .42, 3.35, { rz: -.18 }); bat.castShadow = true;
  World.items.phone = add(box(.08, .012, .16), lit('#8fc3ff', 1.1), -1.25, .02, 4.2, { cast: false });
}
function makeBat() { return new THREE.LatheGeometry([[0, -.42], [.03, -.42], [.03, -.39], [.016, -.37], [.016, -.1], [.03, .16], [.036, .38], [.026, .43], [0, .44]].map(p => new THREE.Vector2(...p)), 12); }

function buildOutside() {
  block(12.2, 16.5, -30, 6, -.2, 0, M.asphalt, false, false); block(-46, 62, -46, -30, -.2, 0, M.asphalt, false, false);
  // 원룸 건물 위층과 골목 양쪽 건물
  block(-4.2, 12.2, -2.4, 6.2, 2.8, 8.4, M.brick, false); block(-26, 12.2, -30, -2.4, 0, 8.8, M.brick); block(16.5, 41, -30, 7, 0, 7.6, M.brick); block(12.2, 16.5, 6, 6.4, 0, 4, M.concrete);
  block(-46, 3.9, -62, -47.5, 0, 12, M.facade); block(20.1, 62, -62, -47.5, 0, 10, M.facade); block(-46, -26, -30, -10, 0, 14, M.facade); block(41, 62, -30, -10, 0, 13, M.facade);
  block(-26, 12.2, -30.25, -30, 0, 8.6, M.facade, false); block(16.5, 41, -30.25, -30, 0, 7.4, M.facade, false);
  // 보도와 차선
  block(-46, 62, -47.5, -44.6, -.1, .05, M.concrete, false, false); block(-46, 62, -31.6, -30, -.1, .05, M.concrete, false, false);
  const paintM = plain('#c9c2a4', { roughness: .8 }); for (let x = -44; x < 60; x += 4) if (x < 8 || x > 18) block(x, x + 2, -38.18, -38, 0, .012, plain('#c2912f'), false, false);
  for (let i = 0; i < 9; i++) block(11.2, 16.8, -43.6 + i * 1.3, -42.95 + i * 1.3, 0, .012, paintM, false, false);
  // 양쪽 끝을 막은 버스
  bus(-23, -37, 1.45, '#3c6e4a'); bus(-24.5, -44, .3, '#35589a'); solid(-30, -21, -48, -30, 3); bus(38, -36, 1.7, '#35589a'); bus(39, -44, -.3, '#a03c30'); solid(36, 46, -48, -30, 3);
  car(3.5, -34.4, .25, '#77797d', false, true); car(-9, -41, -.3, '#8b2f2a'); car(26, -39.5, 2.75, '#dcdcd8', true); car(20.5, -33.2, .1, '#2f3f52'); car(-15.5, -34, 1.3, '#a08a5a', false, true);
  pole(12.9, -8); pole(12.9, -26); pole(16, -17); pole(6, -31.2); pole(31, -31.2); pole(-8, -45);
  for (let i = -1; i <= 1; i++) { wire(12.9 + i * .7, 8.2, -8, 16 + i * .7, 8.2, -17); wire(16 + i * .7, 8.2, -17, 12.9 + i * .7, 8.2, -26); wire(12.9 + i * .7, 8.2, -26, 6 + i * .5, 8.2, -31.2); wire(6, 8.2, -31.2 + i * .4, 31, 8.2, -31.2 + i * .4, 1.4); wire(6, 8.2 + i * .15, -31.2, -8, 8.2 + i * .15, -45, 1); }
  trash(15.6, 1.6, 6); trash(12.9, -13.5, 4); trash(15.7, -23.4, 6); trash(8, -31.4, 4);
  for (const [x, y, z, r] of [[12.4, 3.4, -5, 1], [12.4, 5.9, -11, 1], [16.3, 3.2, -10, -1], [16.3, 5.6, -20, -1], [12.4, 3.3, -19, 1]]) acUnit(x, y, z, r * Math.PI / 2);
  // 골목 창문
  for (const [x, r] of [[12.215, 1], [16.485, -1]]) for (let z = -5; z > -29; z -= 5.6) for (const y of [2, 4.9]) { const on = (z * 7 + y * 3 + r) % 5 < 1; add(new THREE.PlaneGeometry(1.5, 1.1), on ? lit('#b8803c', .8) : M.glass, x, y, z, { ry: r * Math.PI / 2, cast: false }); for (let k = -3; k <= 3; k++) add(box(.03, 1.2, .03), M.metal, x + r * .08, y, z + k * .22, { cast: false }); }
  sign('원룸 있음  보증금 100', '#f0e6b8', '#b3261e', 1.3, .5, 12.215, 1.5, -15.6, Math.PI / 2); sign('주차금지', '#d9d4c4', '#b3261e', 1, .35, 16.485, 1.2, -13.4, -Math.PI / 2);
  sign('해장국', '#8a1f1a', '#ffe9a8', 5, 1.1, -2, 3.7, -47.47, 0, .5); sign('세탁소', '#1d5c8a', '#fff', 5, 1.1, 25.5, 3.7, -47.47); sign('PC방', '#24243a', '#7fe0ff', 4.6, 1.1, 8, 3.6, -30.27, Math.PI, .6); sign('부동산', '#e8e4d8', '#1d6b3a', 4.6, 1.1, 24, 3.6, -30.27, Math.PI); sign('치킨', '#b2451c', '#fff3c4', 4, 1.1, -13, 3.7, -47.47, 0, .5);
  for (const x of [-5, 0, 23, 29]) block(x - 1.9, x + 1.9, -47.5, -47.44, .05, 2.9, M.shutter, false);
  // 배달 오토바이
  { const g = new THREE.Group(); scene.add(g); g.position.set(15.3, 0, -28); g.rotation.set(-1.3, .4, 0); for (const x of [-.55, .6]) add(new THREE.TorusGeometry(.2, .06, 8, 16), M.rubber, x, .25, 0, { parent: g }); add(box(.9, .22, .24), plain('#c9302a'), 0, .5, 0, { parent: g }); add(box(.42, .42, .42), plain('#e8b02e'), -.5, .85, 0, { parent: g }); add(cyl(.02, .7, 6), M.metal, .55, .75, 0, { parent: g }); g.position.y = .15; solid(14.7, 16, -28.6, -27.4, .5); }
  // 신호등과 가로등
  for (const [x, z, s] of [[18.5, -44.9, -1], [10, -31, 1]]) { add(cyl(.09, 5.4, 8, .06), M.metal, x, 2.7, z); add(box(1.1, .36, .22), M.dark, x + s * .7, 5.2, z); const m = lit('#ffae20', 2.4); add(new THREE.SphereGeometry(.12, 10, 8), m, x + s * .7, 5.2, z + s * .1, { cast: false }); World.blink.push({ m, base: m.color.clone(), rate: 4, phase: 0 }); }
}

function buildStore() {
  const H = 3.2, Z = -46.5;
  block(4, 20, -58, Z, -.1, .06, M.tile, false, false); block(4, 20, -58, Z, H, H + .2, M.ceil, false); block(4, 20, -62, -47.4, H + .2, 11, M.facade, false); block(4, 20, -47.5, Z, H + .2, H + 1.6, plain('#e9e6dc'), false);
  block(3.8, 4, -58, Z, 0, H, M.white); block(20, 20.2, -58, Z, 0, H, M.white); block(4, 20, -58.2, -58, 0, H, M.white);
  block(4, 10, Z - .15, Z, 0, H + .2, M.white); block(18, 20, Z - .15, Z, 0, H + .2, M.white);
  sign('24시 만식이네 편의점', '#1f7a4a', '#fff', 11, 1.2, 12, H + .9, Z + .02, 0, 1.0);
  const poster = (t, bg, fg, x) => sign(t, bg, fg, 1.5, 1.9, x, 1.5, Z + .012); poster('1+1', '#e33b2e', '#ffe14a', 5.4); poster('도시락', '#f3c13a', '#5b1d12', 7.2); poster('알바', '#ffffff', '#1f7a4a', 9); poster('택배', '#2458c5', '#fff', 19);
  // 셔터(위로 말려 있다)
  World.shutter = block(10, 18, Z - .1, Z - .04, 0, 3.1, M.shutter, true); World.shutterSolid = World.shutter.userData.solid; World.shutterSolid.on = false;
  block(9.9, 18.1, Z - .3, Z + .05, 2.95, 3.4, M.metal, false);
  for (const [x, z] of [[13.1, Z + .5], [15, Z - .8], [12, Z + .9], [16.6, Z + .4], [14, Z - .4], [11, Z - .6]]) add(new THREE.CircleGeometry(rnd(.12, .3), 3), M.glass, x, .075, z, { rx: -Math.PI / 2, rz: rnd(6), cast: false });
  // 진열대: 상품은 한 번에 그린다
  const goods = [], colors = ['#d8412f', '#f0b429', '#2f7dc4', '#3f9b57', '#e9e4d6', '#d86fa0', '#7a4bb0', '#e07b2c'];
  const shelf = (x0, x1, z0, z1) => {
    block(x0, x1, z0, z1, .06, .2, M.metal, false); const cx = (x0 + x1) / 2, row = { cx, z0, z1, old: [] }; World.shelves.push(row); block(cx - .02, cx + .02, z0, z1, .06, 1.5, M.white, false); solid(x0, x1, z0, z1, 1.45);
    for (const y of [.5, .85, 1.2]) row.old.push(block(x0 + .05, x1 - .05, z0, z1, y, y + .03, M.white, false));
    for (const y of [.2, .53, .88, 1.23]) for (let z = z0 + .12; z < z1 - .08; z += .15) for (const s of [-1, 1]) if (Math.random() < .74) goods.push([cx + s * rnd(.17, .3), y, z, rnd(.1, .15), rnd(.13, .25), rnd(.08, .12), colors[Math.abs(Math.floor(z * 1.4) + Math.floor(y * 9) + s) % 8]]);
  };
  shelf(6.6, 7.6, -55.5, -50); shelf(9.6, 10.6, -55.5, -50.6); shelf(12.6, 13.6, -55.5, -50.6);
  const stocked = goods.length; for (let i = 0; i < 46; i++) goods.push([rnd(5, 18), .06, rnd(-57, -47.5), .14, .1, .1, colors[i % 8]]);
  const o = new THREE.Object3D(), c = new THREE.Color(), gm = new THREE.MeshStandardMaterial({ roughness: .5 });
  for (const list of [goods.slice(0, stocked), goods.slice(stocked)]) { const im = new THREE.InstancedMesh(box(1, 1, 1), gm, list.length); World.goods ??= im; list.forEach(([x, y, z, w, h, d, col], i) => { o.position.set(x, y + h / 2, z); o.rotation.y = rnd(-.2, .2) + (y < .1 ? rnd(6) : 0); o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(col)); }); im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  // 음료 냉장고
  block(4.1, 4.9, -57.5, -48.5, .06, 2.3, M.dark); for (let z = -57.4; z < -48.8; z += 1.1) { add(new THREE.PlaneGeometry(1, 1.9), World.fridgeM ??= new THREE.MeshBasicMaterial({ map: World.fridge ??= paint(256, 486, (g, w, h) => { g.fillStyle = '#d7ecf5'; g.fillRect(0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { g.fillStyle = colors[(x * 3 + y * 5) % 8]; g.fillRect(x * 31 + 7, y * 96 + 26, 21, 62); g.fillRect(x * 31 + 12, y * 96 + 16, 11, 12); } g.fillStyle = '#9ab'; for (let y = 0; y < 5; y++) g.fillRect(0, y * 96 + 88, w, 6); }), color: '#8a8a8a' }), 4.92, 1.2, z + .5, { ry: Math.PI / 2, cast: false }); }
  // 계산대와 벽걸이 TV
  block(16.2, 17, -55.5, -50.5, .06, 1.02, plain('#2f6f4c')); block(16.1, 17.1, -55.5, -50.4, 1.02, 1.08, M.white, false); add(box(.4, .34, .36), M.dark, 16.6, 1.25, -53.6, { ry: -.3 });
  block(19.6, 19.98, -56, -50, .06, 2.2, M.dark, true); for (let i = 0; i < 90; i++) add(box(.05, .1, .07), World['c' + i % 5] ??= plain(['#eee', '#b33', '#36a', '#dca', '#474'][i % 5]), 19.58, .6 + (i % 5) * .32, -55.8 + Math.floor(i / 5) * .32, { cast: false });
  World.tv = { c: document.createElement('canvas') }; World.tv.c.width = 640; World.tv.c.height = 360; World.tv.t = new THREE.CanvasTexture(World.tv.c); World.tv.t.colorSpace = THREE.SRGBColorSpace;
  add(box(2.1, 1.24, .08), M.dark, 14.9, 2.3, -57.93); World.tv.m = add(new THREE.PlaneGeometry(2, 1.12), new THREE.MeshBasicMaterial({ map: World.tv.t }), 14.9, 2.3, -57.88, { cast: false });
  // 탄약 상자와 구급상자
  const crate = (id, x, y, z, col, text) => { const g = new THREE.Group(); scene.add(g); g.position.set(x, y, z); add(box(.46, .26, .3), plain(col), 0, .13, 0, { parent: g }); add(box(.48, .04, .32), M.dark, 0, .27, 0, { parent: g }); const t = sign(text, col, '#fff', .3, .12, 0, 0, 0); g.add(t); t.position.set(0, .13, .153); return World.items[id] = g; };
  crate('ammo', 16.6, 1.08, -51.3, '#4c5a34', '탄약'); crate('med1', 14.8, 0, -6.5, '#b8352c', '구급'); crate('med2', 9.2, .06, -49, '#b8352c', '구급'); crate('med3', 17.7, .06, -57, '#b8352c', '구급'); crate('med4', 22.6, .05, -45.6, '#b8352c', '구급');
  const p = World.items.pistol = makePistol(); p.position.set(25.2, 1.06, -40.45); p.rotation.set(0, .5, Math.PI / 2); scene.add(p); p.position.set(23.3, .06, -38.6);
  // 천장 등
  World.tubes = []; for (const x of [8.5, 15.5]) for (const z of [-55, -50]) { const m = lit('#eaf6ff', 1.7); add(box(1.6, .06, .18), m, x, H - .05, z, { cast: false }); World.tubes.push(m); }
}
function makePistol() {
  const g = new THREE.Group(), steel = plain('#3a3d42', { metalness: .7, roughness: .35 }), grip = plain('#1a1a1c');
  const slide = add(box(.034, .036, .2), steel, 0, .03, -.05, { parent: g }); add(box(.03, .024, .17), grip, 0, .002, -.04, { parent: g }); add(box(.03, .12, .046), grip, 0, -.06, .035, { parent: g, rx: .22 });
  add(new THREE.TorusGeometry(.021, .004, 5, 10), grip, 0, -.02, -.012, { parent: g, ry: Math.PI / 2 }); add(box(.005, .009, .008), M.white, 0, .053, -.142, { parent: g, cast: false }); for (const x of [-.009, .009]) add(box(.006, .01, .008), M.white, x, .053, .04, { parent: g, cast: false });
  add(cyl(.009, .012, 8), M.rubber, 0, .032, -.152, { parent: g, rx: Math.PI / 2 }); g.userData.slide = slide; return g;
}

// TV: 방송 중인 미스터 닥터 그림
function drawTV(t, on) {
  const g = World.tv.c.getContext('2d'), W = 640, H = 360;
  if (!on) { for (let i = 0; i < 260; i++) { const v = Math.random() * 90; g.fillStyle = `rgb(${v},${v},${v + 8})`; g.fillRect(Math.random() * W, Math.random() * H, 60, 5); } World.tv.t.needsUpdate = true; return; }
  g.fillStyle = '#1c4f63'; g.fillRect(0, 0, W, H); g.fillStyle = '#26657c'; for (let i = 0; i < 6; i++) g.fillRect(i * 120 + 8, 30, 100, 190); g.fillStyle = '#ffffff22'; g.fillRect(286, 40, 26, 90); g.fillRect(254, 72, 90, 26);
  const b = Math.sin(t * 2) * 3, talk = Math.abs(Math.sin(t * 11)) * Math.max(0, Math.sin(t * 2.3) + .5); g.save(); g.translate(320, b);
  g.fillStyle = '#f4f2ea'; g.beginPath(); g.moveTo(-150, 360); g.quadraticCurveTo(-140, 238, -48, 226); g.lineTo(48, 226); g.quadraticCurveTo(140, 238, 150, 360); g.fill(); g.fillStyle = '#5a1f5e'; g.beginPath(); g.moveTo(-34, 226); g.lineTo(34, 226); g.lineTo(0, 300); g.fill(); g.fillStyle = '#e8c33a'; g.beginPath(); g.moveTo(-9, 238); g.lineTo(9, 238); g.lineTo(13, 330); g.lineTo(0, 346); g.lineTo(-13, 330); g.fill();
  g.fillStyle = '#dcae88'; g.fillRect(-24, 196, 48, 38); g.beginPath(); g.ellipse(0, 142, 62, 78, 0, 0, 7); g.fill(); g.fillStyle = '#19151a'; g.beginPath(); g.ellipse(0, 92, 66, 38, 0, Math.PI, 0); g.quadraticCurveTo(56, 84, 10, 84); g.quadraticCurveTo(-50, 82, -66, 104); g.fill();
  g.strokeStyle = '#c9c9c9'; g.lineWidth = 7; g.beginPath(); g.ellipse(0, 100, 66, 22, 0, Math.PI, 0); g.stroke(); g.fillStyle = '#e6eef2'; g.beginPath(); g.arc(22, 74, 21, 0, 7); g.fill(); g.fillStyle = '#9fb4bf'; g.beginPath(); g.arc(22, 74, 6, 0, 7); g.fill();
  for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 25, 138, 13, 7, 0, 0, 7); g.fill(); g.fillStyle = '#20150f'; g.beginPath(); g.arc(s * 25 + Math.sin(t) * 3, 138, 5, 0, 7); g.fill(); g.strokeStyle = '#19151a'; g.lineWidth = 6; g.beginPath(); g.moveTo(s * 10, 126); g.lineTo(s * 42, 114); g.stroke(); }
  g.fillStyle = '#c4926c'; g.beginPath(); g.moveTo(-4, 142); g.lineTo(10, 168); g.lineTo(-9, 168); g.fill(); g.strokeStyle = '#19151a'; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 176); g.quadraticCurveTo(s * 24, 170, s * 40, 160); g.stroke(); } g.fillStyle = '#4c1410'; g.beginPath(); g.ellipse(0, 187, 21, 3 + talk * 9, 0, 0, 7); g.fill(); g.fillStyle = '#19151a'; g.beginPath(); g.moveTo(-11, 206); g.lineTo(11, 206); g.lineTo(0, 232); g.fill(); g.restore();
  g.fillStyle = '#b3261e'; g.fillRect(0, 300, W, 60); g.fillStyle = '#fff'; g.font = `900 30px ${FONT}`; g.textAlign = 'left'; g.fillText('미스터 닥터  “치료제는 있습니다”', 22, 341); g.fillStyle = '#b3261e'; g.fillRect(18, 16, 92, 36); g.fillStyle = '#fff'; g.font = `800 24px ${FONT}`; g.fillText('생방송', 28, 43);
  g.fillStyle = '#0002'; for (let y = (t * 60) % 6; y < H; y += 6) g.fillRect(0, y, W, 2); World.tv.t.needsUpdate = true;
}

// ----- 빛과 하늘 -----
const Light = {};
function buildLight() {
  const sky = paint(16, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#27304e'); q.addColorStop(.3, '#6b5a72'); q.addColorStop(.42, '#d07a50'); q.addColorStop(.5, '#f3a75c'); q.addColorStop(.53, '#8a5a48'); q.addColorStop(1, '#2a2226'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  Light.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 24), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false })); scene.add(Light.sky);
  Light.hemi = new THREE.HemisphereLight('#b9a9b4', '#4a3c34', 1); Light.sun = new THREE.DirectionalLight('#ffab66', 3); scene.add(Light.hemi, Light.sun, Light.sun.target);
  const s = Light.sun; s.castShadow = true; s.shadow.mapSize.setScalar(isTouch ? 1024 : 2048); Object.assign(s.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 110 }); s.shadow.bias = -.0008; s.shadow.normalBias = .04;
  Light.torch = new THREE.SpotLight('#fff0d2', 0, 28, .5, .55, 1); camera.add(Light.torch, Light.torch.target); Light.torch.position.set(.12, -.1, -.52); Light.torch.target.position.set(0, -.05, -6); if (!isTouch) { Light.torch.castShadow = true; Light.torch.shadow.mapSize.setScalar(1024); Light.torch.shadow.bias = -.003; Light.torch.shadow.camera.near = .7; }
  Light.muzzle = new THREE.PointLight('#ffc070', 0, 14, 1.6); camera.add(Light.muzzle); Light.muzzle.position.set(.1, 0, -.9);
  Light.fill = new THREE.PointLight('#ffe6c8', .55, 3.5, 1); camera.add(Light.fill); Light.fill.position.set(0, .1, .15);   // 코앞의 얼굴이 까맣게 되지 않게
  Light.hall = new THREE.PointLight('#ffd9a0', 5, 9, 1.6); Light.hall.position.set(4, 2.4, -1.1); scene.add(Light.hall); add(new THREE.SphereGeometry(.12, 10, 8), Light.hallM = lit('#ffe2b0', 1.8), 4, 2.55, -1.1, { cast: false });
  Light.store = [8.5, 15.5].map(x => { const l = new THREE.PointLight('#e4f2ff', 20, 17, 1.5); l.position.set(x, 2.55, -52.5); scene.add(l); return l; });
  Light.sunVec = new THREE.Vector3(-46, 27, 14);
}
const mixC = (out, a, b, k) => out.set(a).lerp(mixC.t.set(b), k); mixC.t = new THREE.Color();
function updateLight(t, dt, p) {
  const n = World.night = damp(World.night, World.nightTo ?? 0, .5, dt), l = Light;
  mixC(l.sun.color, '#ffab66', '#7f9ad8', n); l.sun.intensity = lerp(3.2, .7, n); mixC(l.hemi.color, '#c6b3b8', '#5a6da0', n); mixC(l.hemi.groundColor, '#574238', '#1a1c28', n); l.hemi.intensity = lerp(1.7, 1.5, n);
  mixC(l.sky.material.color, '#ffffff', '#1b2440', n); mixC(scene.fog.color, '#b07a5a', '#0d1220', n); scene.fog.density = lerp(.012, .024, n); scene.environmentIntensity = lerp(.7, .3, n) * (p.z > -2.4 && p.x < 12.2 ? .35 : 1); renderer.toneMappingExposure = lerp(1, 1.25, n);
  l.sun.position.set(p.x, 0, p.z).add(l.sunVec); l.sun.target.position.set(p.x, 0, p.z); l.sky.position.set(p.x, 0, p.z);
  const inside = p.z > -2.4 && p.x < 12.2, store = p.z < -46; l.torch.intensity = damp(l.torch.intensity, (inside ? 8 : store ? 4 : lerp(6, 34, n)) * clamp((p.front ?? 9) / 5, .16, 1), 9, dt);
  const f = Math.sin(t * 31) * Math.sin(t * 7.3) > .55 ? .15 : 1; l.hall.intensity = 6 * f; l.hallM.color.set('#ffe2b0').multiplyScalar(1.8 * f);
  const q = Math.sin(t * 23) * Math.sin(t * 1.7) > .8 ? .4 : 1; l.store[0].intensity = 15 * q; l.store[1].intensity = 16; World.tubes[0].color.setRGB(1.6 * q, 1.7 * q, 1.8 * q);
  for (const b of World.blink) b.m.color.copy(b.base).multiplyScalar(Math.sin(t * b.rate + b.phase) > 0 ? 1 : .08);
  for (const d of Object.values(World.doors)) { d.turn = damp(d.turn, d.open ? 1 : 0, 6, dt); d.g.rotation.y = d.turn * (d.vertical ? 1.75 : 1.75); }
}
// 셔터: 0 이면 말려 올라감, 1 이면 닫힘
function setShutter(k) { World.shutter.scale.y = Math.max(.02, k); World.shutter.position.y = 3.1 - 3.1 * Math.max(.02, k) / 2; }

// ----- 길찾기와 충돌 -----
const Nav = {
  x0: -31, z0: -59, w: 156, h: 134, c: .5, bad: null, dist: null, q: null, last: -1,
  cell(x, z) { return clamp(Math.floor((z - this.z0) / this.c), 0, this.h - 1) * this.w + clamp(Math.floor((x - this.x0) / this.c), 0, this.w - 1); },
  build() {
    this.bad ??= new Uint8Array(this.w * this.h); this.dist ??= new Int16Array(this.w * this.h); this.q ??= new Int32Array(this.w * this.h); this.bad.fill(0); this.last = -1;
    for (const s of solids) if (s.on) { const r = .24, i0 = Math.max(0, Math.ceil((s.x0 - r - this.x0) / this.c - .5)), i1 = Math.min(this.w - 1, Math.floor((s.x1 + r - this.x0) / this.c - .5)), j0 = Math.max(0, Math.ceil((s.z0 - r - this.z0) / this.c - .5)), j1 = Math.min(this.h - 1, Math.floor((s.z1 + r - this.z0) / this.c - .5)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.bad[j * this.w + i] = 1; }
  },
  flow(x, z, dist = this.dist) {
    const from = this.cell(x, z); if (dist === this.dist) { if (from === this.last) return; this.last = from; }
    dist.fill(-1); dist[from] = 0; this.q[0] = from; const n = this.w * this.h;
    for (let a = 0, b = 1; a < b; a++) { const c = this.q[a], i = c % this.w; for (const k of [i ? c - 1 : -1, i < this.w - 1 ? c + 1 : -1, c - this.w, c + this.w]) if (k >= 0 && k < n && dist[k] < 0 && (!this.bad[k] || (dist[c] < 3 && this.bad[c]))) { dist[k] = dist[c] + 1; this.q[b++] = k; } }
  },
  dir(x, z, out, dist = this.dist) {
    const c = this.cell(x, z), ci = c % this.w, cj = (c - ci) / this.w; let best = dist[c] < 0 ? 1e9 : dist[c], bi = 0, bj = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const i = ci + di, j = cj + dj; if ((!di && !dj) || i < 0 || j < 0 || i >= this.w || j >= this.h) continue; const d = dist[j * this.w + i]; if (d < 0 || d >= best || (di && dj && (this.bad[cj * this.w + i] || this.bad[j * this.w + ci]))) continue; best = d; bi = di; bj = dj; }
    const tx = this.x0 + (ci + bi + .5) * this.c - x, tz = this.z0 + (cj + bj + .5) * this.c - z, l = Math.hypot(tx, tz) || 1; out.x = tx / l; out.z = tz / l;
  },
  clear(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 4); for (let i = 1; i < n; i++) if (this.bad[this.cell(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)]) return false; return true; },
};
function pushOut(o, r) {
  for (const b of solids) {
    if (!b.on || o.x < b.x0 - r || o.x > b.x1 + r || o.z < b.z0 - r || o.z > b.z1 + r) continue;
    const nx = clamp(o.x, b.x0, b.x1), nz = clamp(o.z, b.z0, b.z1), ex = o.x - nx, ez = o.z - nz, d = Math.hypot(ex, ez);
    if (d >= r) continue;
    if (d > 1e-5) { o.x = nx + ex / d * r; o.z = nz + ez / d * r; continue; }
    const m = [o.x - b.x0, b.x1 - o.x, o.z - b.z0, b.z1 - o.z], k = m.indexOf(Math.min(...m));
    if (k === 0) o.x = b.x0 - r; else if (k === 1) o.x = b.x1 + r; else if (k === 2) o.z = b.z0 - r; else o.z = b.z1 + r;
  }
}
// 광선이 처음 닿는 벽까지의 거리
function rayWall(o, d, max) {
  let best = max;
  for (const b of solids) {
    if (!b.on) continue; let t0 = 0, t1 = best;
    for (const [p, v, a, c] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, 0, b.h], [o.z, d.z, b.z0, b.z1]]) {
      if (Math.abs(v) < 1e-7) { if (p < a || p > c) { t0 = 1; t1 = 0; break; } continue; }
      let u = (a - p) / v, w = (c - p) / v; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 > 0) best = t0;
  }
  if (d.y < 0) best = Math.min(best, -o.y / d.y);
  return best;
}

// 움직이지 않는 물건을 재질과 구역(30m)별로 한 덩어리로 합쳐 그리기 횟수를 줄인다
function bake(root, keep = new Set()) {
  root.updateMatrixWorld(true); const own = new Set(Object.values(M)), groups = new Map(), gone = [], c = new THREE.Vector3();
  const walk = o => {
    if (keep.has(o) || !o.visible || o.isCamera) return; for (const k of [...o.children]) walk(k);
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry.attributes.uv || o.geometry.attributes.color) return;
    const m = o.material, same = m.isMeshStandardMaterial && !m.map && !own.has(m) && !m.transparent, key = [same ? [m.color.getHexString(), m.roughness, m.metalness, m.side] : m.uuid, o.castShadow, o.receiveShadow]; o.geometry.computeBoundingSphere(); c.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    key.push(o.geometry.boundingSphere.radius > 20 ? 'far' : [Math.floor(c.x / 30), Math.floor(c.z / 30)]); const k = key.join('|'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o);
  };
  walk(root);
  for (const list of groups.values()) {
    if (list.length < 2) continue; let nv = 0, ni = 0; for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni), n3 = new THREE.Matrix3(); let v = 0, i = 0;
    for (const o of list) {
      const { position: p, normal: n, uv } = o.geometry.attributes, ix = o.geometry.index, flip = o.matrixWorld.determinant() < 0; n3.getNormalMatrix(o.matrixWorld);
      for (let k = 0; k < p.count; k++) { c.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).toArray(P, (v + k) * 3); c.fromBufferAttribute(n, k).applyMatrix3(n3).normalize().toArray(N, (v + k) * 3); U[(v + k) * 2] = uv.getX(k); U[(v + k) * 2 + 1] = uv.getY(k); }
      const cnt = ix ? ix.count : p.count; for (let k = 0; k < cnt; k++) { const q = flip ? k - k % 3 + 2 - k % 3 : k; I[i + k] = v + (ix ? ix.getX(q) : q); } v += p.count; i += cnt; gone.push(o);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.matrixAutoUpdate = false; scene.add(m);
  }
  for (const o of gone) o.removeFromParent();
}
