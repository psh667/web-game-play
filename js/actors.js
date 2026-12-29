'use strict';
// 좀비, 만식, 태현의 손과 무기, 입자
const MAXZ = 26;
function mergeBoxes(list) {                                 // [w,h,d,x,y,z,rx] 여러 개를 한 덩어리로
  const pos = [], nor = []; const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  for (const [w, h, d, x, y, z, rx = 0] of list) { const g = box(w, h, d).toNonIndexed(); g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, 0, 0)), new THREE.Vector3(1, 1, 1))); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
function shade(geo, fn) {                                   // 꼭짓점 색(명암·얼룩)
  const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i)), i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
const bump = (x, y, z, a, b, c, r) => Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / (r * r));
function sculptHead(dead) {
  const g = new THREE.SphereGeometry(1, 30, 24), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1, v = [1, 1, 1];
    const eye = bump(x, y, z, .36, .1, .92, .23) + bump(x, y, z, -.36, .1, .92, .23), brow = bump(x, y, z, .34, .38, .86, .24) + bump(x, y, z, -.34, .38, .86, .24), nose = bump(x, y, z, 0, -.1, 1, .16) + .6 * bump(x, y, z, 0, .1, 1, .12), mouth = bump(x * .62, y, z, 0, -.48, .87, dead ? .17 : .1), cheek = bump(x, y, z, .62, -.32, .7, .3) + bump(x, y, z, -.62, -.32, .7, .3);
    k += -.17 * eye + .06 * brow + .24 * nose - (dead ? .22 : .04) * mouth - (dead ? .13 : .0) * cheek;
    if (y < -.3) { const t = (-.3 - y) / .7; x *= 1 - .3 * t; z *= 1 - .12 * t; }
    const s = dead ? [.45, .3, .3] : [.82, .7, .66]; for (let j = 0; j < 3; j++) v[j] = lerp(1, s[j], clamp(eye, 0, 1));
    const ms = dead ? [.2, .03, .03] : [.75, .42, .4]; for (let j = 0; j < 3; j++) v[j] = lerp(v[j], ms[j], clamp(mouth * 1.25, 0, 1)); if (dead) { const n = Math.sin(x * 13 + y * 7) * Math.sin(z * 11 - y * 9); if (n > .35) v = v.map((q, j) => q * [.8, .62, .6][j]); }
    p.setXYZ(i, x * .098 * k, y * .138 * k, z * .118 * k); col.set(v, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function hairGeo() { const g = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * .5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + Math.sin(x * 17 + z * 13) * .05; if (z < .3) y = y * 1.0 - (.3 - z) * .45 * (1 - y); p.setXYZ(i, x * .107 * n, .02 + y * .13 * n, z * .126 * n - .008); } g.computeVertexNormals(); return g; }
const torn = (x, y, z) => { const n = Math.sin(x * 31 + y * 17) * Math.sin(z * 29 - y * 23); return n > .55 ? [.45, .2, .17] : n < -.7 ? [.6, .6, .6] : [1, 1, 1]; };
const clean = () => [1, 1, 1];
const limb = (r0, r1, len, paintFn = clean) => { const g = new THREE.CylinderGeometry(r0, r1, len, 9, 3); g.translate(0, -len / 2, 0); const a = new THREE.SphereGeometry(r0, 9, 6), q = g.toNonIndexed(), w = a.toNonIndexed(); const m = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const u = new Float32Array(q.attributes[k].array.length + w.attributes[k].array.length); u.set(q.attributes[k].array); u.set(w.attributes[k].array, q.attributes[k].array.length); m.setAttribute(k, new THREE.BufferAttribute(u, 3)); } return shade(m, paintFn); };
const torsoShape = () => { const g = new THREE.LatheGeometry([[0, 0], [.14, 0], [.15, .1], [.165, .28], [.185, .42], [.17, .5], [.08, .55], [.055, .62], [0, .62]].map(p => new THREE.Vector2(...p)), 16); g.scale(1.12, 1, .72); return g; };
const handG = mergeBoxes([[.075, .09, .03, 0, -.045, 0], [.015, .075, .018, -.028, -.12, .012, -.45], [.015, .085, .018, -.009, -.125, .012, -.35], [.015, .08, .018, .01, -.122, .012, -.5], [.014, .065, .018, .028, -.112, .012, -.4], [.017, .06, .02, .046, -.05, .015, -.5]]);
const shoeG = mergeBoxes([[.09, .07, .13, 0, -.03, -.01], [.085, .05, .13, 0, -.04, .1]]);
const G = { head: sculptHead(true), human: sculptHead(false), hair: hairGeo(), torso: shade(torsoShape(), torn), torsoClean: shade(torsoShape(), clean), hips: shade(new THREE.SphereGeometry(.16, 12, 8).scale(1.05, .7, .78), clean), upper: limb(.055, .043, .29, torn), fore: limb(.041, .031, .26), hand: shade(handG, (x, y) => y < -.1 ? [.55, .3, .28] : [1, 1, 1]), thigh: limb(.083, .06, .45), shin: limb(.057, .042, .43, torn), shoe: shade(shoeG, clean), eye: new THREE.SphereGeometry(.0165, 8, 6) };
const vmat = (rough = .85) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough });
const zi = {};
function makeInst(name, geo, per, mat) { const m = zi[name] = new THREE.InstancedMesh(geo, mat, MAXZ * per); m.frustumCulled = false; m.castShadow = name !== 'eye'; m.receiveShadow = name !== 'eye'; m.count = 0; m.setColorAt(0, new THREE.Color()); scene.add(m); }
makeInst('torso', G.torso, 1, vmat(.95)); makeInst('hips', G.hips, 1, vmat(.95)); makeInst('head', G.head, 1, vmat(.6)); makeInst('hair', G.hair, 1, new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide })); makeInst('eye', G.eye, 2, new THREE.MeshBasicMaterial());
makeInst('upper', G.upper, 2, vmat(.95)); makeInst('fore', G.fore, 2, vmat(.6)); makeInst('hand', G.hand, 2, vmat(.6)); makeInst('thigh', G.thigh, 2, vmat(.95)); makeInst('shin', G.shin, 2, vmat(.95)); makeInst('shoe', G.shoe, 2, vmat(.7));

const SKIN = ['#8f9a7c', '#a3a18c', '#7f8f86', '#9c8d80'], SHIRT = ['#5a6c86', '#8a3f3a', '#5f6b4c', '#a89c84', '#3e4450', '#7b5a7a', '#c4beb0'], PANTS = ['#2f3642', '#4a4034', '#26282c', '#4e5868'], HAIR = ['#17130f', '#2b211a', '#3d3a38', '#554a40'];
const pickOf = a => a[Math.floor(Math.random() * a.length)];
let zombies = [];
function addZombie(x, z, o = {}) {
  if (zombies.length >= MAXZ) return null;
  const e = { x, z, yaw: o.yaw ?? rnd(6.28), hp: 100, state: o.idle ? 'idle' : 'chase', speed: rnd(.95, 1.45) * (o.fast ?? 1), scale: rnd(.95, 1.07), skin: new THREE.Color(pickOf(SKIN)), shirt: new THREE.Color(o.shirt ?? pickOf(SHIRT)), pants: new THREE.Color(pickOf(PANTS)), hair: new THREE.Color(o.hair ?? pickOf(HAIR)), bald: o.bald ?? Math.random() < .15,
    gait: rnd(6.28), limp: rnd(.25, 1), tilt: rnd(-.25, .25), atk: 0, cd: 0, stun: 0, flash: 0, dead: 0, fall: 1, kx: 0, kz: 0, think: rnd(.3), sees: false, open: false, groan: rnd(1, 6), jerk: 0, hold: 0, id: o.id };
  zombies.push(e); return e;
}
const J = Array.from({ length: 6 }, () => new THREE.Matrix4()), T = new THREE.Matrix4(), eu = new THREE.Euler(), qu = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
function joint(out, parent, x, y, z, rx = 0, ry = 0, rz = 0, s = one) { T.compose(va.set(x, y, z), qu.setFromEuler(eu.set(rx, ry, rz)), s); return parent ? out.multiplyMatrices(parent, T) : out.copy(T); }
const put = (n, m, c) => { const i = zi[n]; i.setMatrixAt(i.count, m); i.setColorAt(i.count++, c); };
const cs = new THREE.Color(), ct = new THREE.Color(), cp = new THREE.Color(), ce = new THREE.Color(), HIT = new THREE.Color(1.6, .7, .6), sc = new THREE.Vector3();
function drawZombies() {
  for (const m of Object.values(zi)) m.count = 0;
  const [root, body, a, b, c, d] = J;
  for (const e of zombies) {
    const f = e.dead ? Math.min(1, e.dead * 2.3) : 0, drop = f * f, walk = e.dead || e.stun > 0 ? .2 : e.state === 'idle' ? .12 : 1, s = Math.sin(e.gait), k = Math.cos(e.gait), sink = Math.max(0, e.dead - 7) * .12;
    eu.order = 'YXZ'; joint(root, null, e.x, .12 * drop - sink, e.z, -1.5 * drop * e.fall, e.yaw, 0, sc.setScalar(e.scale)); eu.order = 'XYZ';
    cs.copy(e.skin).lerp(HIT, e.flash * .5); ct.copy(e.shirt).lerp(HIT, e.flash * .5); cp.copy(e.pants);
    const lunge = e.atk > 0 ? Math.sin((1 - e.atk / .5) * Math.PI) : 0, hunch = (e.state === 'idle' ? .42 : .2) + lunge * .35 - e.jerk * .5;
    joint(body, root, 0, .92 + Math.abs(k) * .025 * walk, 0, hunch, s * .13 * walk, e.tilt * .45 + s * .07 * walk);
    put('torso', body, ct); put('hips', joint(a, root, 0, .92, 0, 0, s * .1 * walk, 0), cp);
    joint(a, body, .02, .7, .035, -hunch * .6 + .1 - e.jerk * .7 + drop * .3, Math.sin(e.gait * .37) * .22, e.tilt + s * .09); put('head', a, cs); if (!e.bald) put('hair', a, ce.copy(e.hair));
    const glow = e.dead ? .06 : 1; for (const q of [-1, 1]) put('eye', joint(b, a, q * .035, .014, .088), ce.setRGB(1.15 * glow, 1.0 * glow, .62 * glow));
    for (const q of [-1, 1]) {
      const reach = e.state === 'idle' ? -.15 : -1.15 - lunge * .5 + q * e.tilt * .9, sw = s * q * .16;
      joint(b, body, q * .205, .45, 0, lerp(reach + sw - hunch * .5, -2.5 * (q > 0 ? 1 : .4), drop), 0, q * lerp(.12, .7, drop)); put('upper', b, ct); joint(c, b, 0, -.29, 0, -.35 - (q > 0 ? .25 : 0) - lunge * .2); put('fore', c, cs); put('hand', joint(d, c, 0, -.255, 0, -.35 + s * .2, q * -.4, 0), cs);
      const leg = s * q * .48 * walk * (q > 0 ? 1 : e.limp), knee = Math.max(0, -k * q) * .75 * walk * (q > 0 ? 1 : e.limp) + .1;
      joint(b, root, q * .088, .9, 0, -leg + drop * .12 * q, 0, q * .035); put('thigh', b, cp); joint(c, b, 0, -.45, 0, knee); put('shin', c, cp); put('shoe', joint(d, c, 0, -.415, .01, leg * .4 - knee * .4), ce.setRGB(.07, .06, .055));
    }
  }
  for (const m of Object.values(zi)) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
}

// 만식: 겁 많은 편의점 사장
const Mansik = { g: null, x: 17.9, z: -53.4, yaw: -Math.PI / 2, talk: 0, pose: 'hide' };
function buildMansik() {
  const g = Mansik.g = new THREE.Group(); scene.add(g); const skin = '#d9a37e', M2 = c => { const m = vmat(.8); m.color.set(c); return m; }, sk = M2(skin), sh = M2('#c9973f'), ap = plain('#1f7a4a'), pt = M2('#3b3a36');
  Mansik.body = new THREE.Group(); Mansik.body.position.y = .88; g.add(Mansik.body);
  const t = add(G.torsoClean, M2('#24804f'), 0, 0, 0, { parent: Mansik.body }); t.scale.set(1.25, 1, 1.45); const belly = add(new THREE.SphereGeometry(.2, 16, 12), ap, 0, .18, .05, { parent: Mansik.body }); belly.scale.set(1.05, 1.15, .95); add(box(.25, .26, .02), ap, 0, .37, .155, { parent: Mansik.body, rx: -.12 }); const tag = sign('점장 오만식', '#fff', '#1f7a4a', .13, .045, 0, 0, 0); Mansik.body.add(tag); tag.position.set(.06, .4, .176); tag.rotation.x = -.12;
  const h = Mansik.head = new THREE.Group(); h.position.set(0, .7, .02); Mansik.body.add(h); add(G.human, sk, 0, 0, 0, { parent: h }).scale.set(1.12, 1, 1.05); const hr = add(G.hair, plain('#2a2624', { side: THREE.DoubleSide, roughness: 1 }), 0, 0, -.012, { parent: h }); hr.scale.set(1.12, .92, 1);
  for (const q of [-1, 1]) { add(new THREE.SphereGeometry(.0165, 10, 8), plain('#f4f1ea', { roughness: .3 }), q * .038, .014, .094, { parent: h, cast: false }); add(new THREE.SphereGeometry(.008, 8, 6), plain('#1a120c', { roughness: .2 }), q * .037, .014, .1065, { parent: h, cast: false }); add(new THREE.TorusGeometry(.03, .0035, 6, 18), M.dark, q * .04, .014, .113, { parent: h, cast: false }); add(box(.04, .008, .01), plain('#2a2624'), q * .038, .058, .111, { parent: h, rz: q * -.25, cast: false }); add(new THREE.SphereGeometry(.024, 8, 6), sk, q * .112, 0, 0, { parent: h }).scale.set(.5, 1.2, .9); }
  add(box(.06, .012, .015), plain('#2a2624'), 0, -.042, .124, { parent: h, cast: false }); Mansik.mouth = add(new THREE.SphereGeometry(.017, 8, 6), plain('#5a1c18'), 0, -.066, .108, { parent: h, cast: false });
  Mansik.arms = [-1, 1].map(q => { const u = new THREE.Group(); u.position.set(q * .24, .45, 0); Mansik.body.add(u); add(G.upper, sh, 0, 0, 0, { parent: u }).scale.set(1.25, 1, 1.25); const f = new THREE.Group(); f.position.y = -.29; u.add(f); add(G.fore, sk, 0, 0, 0, { parent: f }).scale.set(1.2, 1, 1.2); add(shade(handG.clone(), clean), sk, 0, -.255, 0, { parent: f }); return { u, f, q }; });
  add(G.hips, pt, 0, .88, 0, { parent: g }).scale.set(1.25, 1, 1.35); for (const q of [-1, 1]) { add(G.thigh, pt, q * .1, .88, 0, { parent: g }).scale.set(1.15, 1, 1.15); add(G.shin, pt, q * .1, .43, 0, { parent: g }); add(G.shoe, M2('#554'), q * .1, .06, 0, { parent: g }); }
}
function drawMansik(t, dt, p) {
  const m = Mansik; m.g.position.set(m.x, .06, m.z); const want = m.pose === 'crank' ? m.crankYaw : Math.atan2(p.x - m.x, p.z - m.z); m.yaw = angleTo(m.yaw, want, 1 - Math.exp(-5 * dt)); m.g.rotation.y = m.yaw;
  const c = m.pose === 'crank', w = t * 7; m.body.rotation.x = c ? .22 + Math.sin(w) * .08 : .05 + Math.sin(t * 1.4) * .012; m.head.rotation.set(m.talk ? Math.sin(t * 9) * .05 : 0, c ? Math.sin(t * .9) * .5 : 0, Math.sin(t * 1.1) * .03);
  m.mouth.scale.set(1.3, m.talk ? .4 + Math.abs(Math.sin(t * 13)) * .9 : .25, .6);
  for (const { u, f, q } of m.arms) { u.rotation.set(c ? -1.15 + Math.sin(w + q) * .3 : m.talk && q > 0 ? -.75 + Math.sin(t * 5) * .22 : -.12, 0, q * (c ? -.18 : .16)); f.rotation.x = c ? -.5 + Math.cos(w + q) * .25 : m.talk && q > 0 ? -1.0 : -.35; }
}

// ----- 1인칭 손 -----
const View = { g: new THREE.Group(), kick: 0, swing: 1, shove: 1, sway: { x: 0, y: 0 }, bob: 0, raise: 0 };
function buildView() {
  View.g.scale.setScalar(.5); camera.add(View.g); const skin = plain('#dcae8a', { roughness: .6 }), hood = plain('#7c8490', { roughness: 1 });
  const finger = new THREE.CapsuleGeometry(.0155, .05, 4, 8), palm = new THREE.SphereGeometry(.05, 14, 10);
  const hand = a => { for (let i = 0; i < 4; i++) add(finger, skin, 0, .036 - i * .029, -.027 + (i === 3 ? .003 : 0), { parent: a, rz: Math.PI / 2, cast: false }); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) add(finger, skin, q * .035, .036 - i * .029, .002, { parent: a, rx: Math.PI / 2, cast: false }); add(palm, skin, 0, -.008, .022, { parent: a, cast: false }).scale.set(.9, 1.3, .62); add(finger, skin, -.034, .05, -.012, { parent: a, rx: 1.35, rz: .25, cast: false }).scale.setScalar(1.15); };
  const arm = (p, x, y, z, rx, ry) => { const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.set(rx, ry, 0); p.add(a); hand(a); const s = limb(.047, .062, 1.5); add(s, hood, 0, -.02, .06, { parent: a, rx: -1.25, cast: false }); add(new THREE.TorusGeometry(.049, .013, 7, 14), hood, 0, -.03, .085, { parent: a, rx: .3, cast: false }); return a; };
  View.bat = new THREE.Group(); View.g.add(View.bat); add(makeBat(), plain('#b98a52', { roughness: .45 }), 0, .34, 0, { parent: View.bat, cast: false }); arm(View.bat, 0, -.02, 0, 0, 0); arm(View.bat, 0, .1, 0, .12, .5); for (const y of [-.05, .02, .09]) add(cyl(.0175, .03, 10), M.dark, 0, y, 0, { parent: View.bat, cast: false });
  View.gun = new THREE.Group(); View.g.add(View.gun); View.gunModel = makePistol(); View.gunModel.scale.setScalar(1.25); View.gun.add(View.gunModel); View.gunModel.traverse(o => o.castShadow = false); arm(View.gun, .003, -.085, .062, .2, .05); View.left = arm(View.gun, -.035, -.105, .035, .25, .62);
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffd98a'); r.addColorStop(1, '#f700'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); for (let i = 0; i < 6; i++) { q.save(); q.translate(32, 32); q.rotate(i); q.fillStyle = '#ffe9b0aa'; q.fillRect(0, -1.5, 31, 3); q.restore(); }
  View.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); View.gun.add(View.flash); View.flash.position.set(0, .04, -.27); View.flash.scale.setScalar(.34);
}
function drawView(dt, p) {
  const v = View, run = p.speed > 4, m = Math.min(1, p.speed / 3.2); v.kick = damp(v.kick, 0, 14, dt); v.swing = Math.min(1, v.swing + dt / .46); v.shove = Math.min(1, v.shove + dt / .4); v.raise = damp(v.raise, p.weapon ? 1 : 0, 9, dt);
  v.sway.x = damp(v.sway.x, clamp(-p.lookDX * 1.3, -.09, .09), 9, dt); v.sway.y = damp(v.sway.y, clamp(p.lookDY * 1.3, -.07, .07), 9, dt);
  const bx = Math.sin(p.bob) * .014 * m, by = -Math.abs(Math.cos(p.bob)) * .016 * m; v.bat.visible = p.weapon === 'bat'; v.gun.visible = p.weapon === 'pistol'; const sh = Math.sin(v.shove * Math.PI);
  if (p.weapon === 'bat') {
    const s = v.swing, k = s < 1 ? Math.sin(Math.min(1, s * 1.5) * Math.PI) : 0, w = s < 1 ? Math.sin(s * Math.PI) : 0;
    v.bat.position.set(.3 - k * .42 + bx + v.sway.x - sh * .2, -.36 + by + v.sway.y - (1 - v.raise) * .6 + w * .1, -.66 - w * .22 - sh * .25); v.bat.rotation.set(-.28 - k * 1.05, 0, -.22 + k * 1.15 + sh * 1.2);
  } else {
    const rl = p.reload > 0 ? Math.sin((1 - p.reload / 1.25) * Math.PI) : 0; v.gun.position.set(.2 + bx + v.sway.x - sh * .12, -.235 + by + v.sway.y - (1 - v.raise) * .5 - rl * .14 - (run ? .06 : 0), -.56 + v.kick * .09 - sh * .2); v.gun.rotation.set(v.kick * .24 + rl * .55 - (run ? .35 : 0), .035 + rl * .35 + (run ? .3 : 0), rl * .45 + sh * .9); v.left.position.y = -.105 - rl * .2; v.gunModel.userData.slide.position.z = -.05 + (p.mag === 0 && !p.reload ? .05 : v.kick * .055); v.flash.material.opacity = v.kick > .72 ? 1 : 0;
  }
}

// ----- 입자 -----
const Dust = { n: 360, at: 0, list: [] };
{
  const g = Dust.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Dust.n * 3).fill(-50), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Dust.n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: .045, vertexColors: true })); p.frustumCulled = false; scene.add(p); for (let i = 0; i < Dust.n; i++) Dust.list.push({ life: 0 });
}
function puff(x, y, z, n, v, color, life = .5) { const P = Dust.g.attributes.position, C = Dust.g.attributes.color, c = puff.c.set(color); for (let k = 0; k < n; k++) { const i = Dust.at = (Dust.at + 1) % Dust.n; Dust.list[i] = { life: life * rnd(.5, 1.4), vx: rnd(-v, v), vy: rnd(0, v), vz: rnd(-v, v) }; P.setXYZ(i, x, y, z); C.setXYZ(i, c.r, c.g, c.b); } C.needsUpdate = true; }
puff.c = new THREE.Color();
function drawDust(dt) { const P = Dust.g.attributes.position; Dust.list.forEach((d, i) => { if (d.life <= 0) return; d.life -= dt; d.vy -= 7 * dt; if (d.life <= 0) P.setXYZ(i, 0, -50, 0); else P.setXYZ(i, P.getX(i) + d.vx * dt, Math.max(.02, P.getY(i) + d.vy * dt), P.getZ(i) + d.vz * dt); }); P.needsUpdate = true; }
