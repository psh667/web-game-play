'use strict';
// 좀비, 만식, 정우의 손과 무기, 입자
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
    gait: rnd(6.28), limp: rnd(.25, 1), tilt: rnd(-.25, .25), atk: 0, cd: 0, stun: 0, flash: 0, dead: 0, fall: 1, kx: 0, kz: 0, think: rnd(.3), sees: false, open: false, groan: rnd(1, 6), jerk: 0, twist: 0, hold: 0, id: o.id };
  zombies.push(e); return e;
}
const J = Array.from({ length: 6 }, () => new THREE.Matrix4()), T = new THREE.Matrix4(), eu = new THREE.Euler(), qu = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
function joint(out, parent, x, y, z, rx = 0, ry = 0, rz = 0, s = one) { T.compose(va.set(x, y, z), qu.setFromEuler(eu.set(rx, ry, rz)), s); return parent ? out.multiplyMatrices(parent, T) : out.copy(T); }
const put = (n, m, c) => { const i = zi[n]; i.setMatrixAt(i.count, m); i.setColorAt(i.count++, c); };
const cs = new THREE.Color(), ct = new THREE.Color(), cp = new THREE.Color(), ce = new THREE.Color(), HIT = new THREE.Color(1.6, .7, .6), sc = new THREE.Vector3();
function drawZombies(dt = 0) {
  for (const m of Object.values(zi)) m.count = 0; if (Zed.src) return drawZeds(dt);
  const [root, body, a, b, c, d] = J;
  for (const e of zombies) {
    const f = e.dead ? Math.min(1, e.dead * 2.3) : 0, drop = f * f, walk = e.dead || e.stun > 0 ? .2 : e.state === 'idle' ? .12 : 1, s = Math.sin(e.gait), k = Math.cos(e.gait), sink = Math.max(0, e.dead - 7) * .12;
    eu.order = 'YXZ'; joint(root, null, e.x, .12 * drop - sink, e.z, -1.5 * drop * e.fall, e.yaw, 0, sc.setScalar(e.scale)); eu.order = 'XYZ';
    cs.copy(e.skin).lerp(HIT, e.flash * .5); ct.copy(e.shirt).lerp(HIT, e.flash * .5); cp.copy(e.pants);
    const lunge = e.atk > 0 ? Math.sin((1 - e.atk / .5) * Math.PI) : 0, hunch = (e.state === 'idle' ? .42 : .2) + lunge * .35 - e.jerk * .5;
    joint(body, root, 0, .92 + Math.abs(k) * .025 * walk, 0, hunch, s * .13 * walk + e.twist * .9, e.tilt * .45 + s * .07 * walk + e.twist * .5);
    put('torso', body, ct); put('hips', joint(a, root, 0, .92, 0, 0, s * .1 * walk, 0), cp);
    joint(a, body, .02, .7, .035, -hunch * .6 + .1 - e.jerk * .7 + drop * .3, Math.sin(e.gait * .37) * .22, e.tilt + s * .09 + e.twist * .7); put('head', a, cs); if (!e.bald) put('hair', a, ce.copy(e.hair));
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

// ----- 실사 좀비: assets/zombie.glb 를 불러오면 위의 조립 좀비 대신 쓴다 -----
const Zed = { src: null, kinds: [], all: [], tick: 0, walk: .9, run: 3.4 };
const zq = new THREE.Quaternion(), zr = new THREE.Quaternion(), zv = new THREE.Vector3(), zf = new THREE.Vector3();
// 첫 번째가 기본(남자) 좀비다. share: 나올 비율, tall: 키, skin: 피부 밝기(없으면 좀비마다 다른 색을 입힌다)
function setZed(list) {
  for (const { gltf, share, tall, skin } of list) {
    const src = gltf.scene, b = new THREE.Box3().setFromObject(src), k = { src, clips: {}, share, skin, unit: 1 }; src.scale.multiplyScalar(tall / (b.max.y - b.min.y)); for (const c of gltf.animations) k.clips[c.name] = c;
    src.traverse(o => { if (o.isSkinnedMesh) { o.geometry.computeBoundingBox(); const s = o.geometry.boundingBox.getSize(zv); k.unit = 1.76 / (Zed.kinds.length ? s.y : Math.max(s.x, s.y, s.z)); } }); Zed.kinds.push(k);
  }
  Zed.src = Zed.kinds[0].src;
}
function pickZed() { let r = Math.random() * Zed.kinds.reduce((a, k) => a + k.share, 0); return Zed.kinds.find(k => (r -= k.share) < 0) ?? Zed.kinds[0]; }
// 부위 색(빨강 윗옷, 초록 바지)에 옷감 색을 입히고, 얼굴·가슴·손에 피를 묻힌다
function zedMaterial(base, unit) {
  const m = base.clone(), u = m.userData.u = { uShirt: { value: new THREE.Color() }, uPants: { value: new THREE.Color() }, uSkin: { value: new THREE.Color() }, uWear: { value: 1 }, uSeed: { value: 0 }, uUnit: { value: unit }, uDry: { value: 0 }, uHit: { value: 0 }, uOff: { value: 0 }, uNeck: { value: new THREE.Vector3() }, uWound: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uCave: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) } }; m.vertexColors = false; m.metalness = 0;
  bindZed(m, u); return m;
}
// uWound: 상처 자리와 크기, uCave: 파이는 방향과 깊이, uOff: 머리가 떨어져 나간 몸
function bindZed(m, u) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color; attribute float aHead; uniform float uUnit, uOff; uniform vec3 uNeck; uniform vec4 uWound[6], uCave[6]; varying vec3 vPart; varying vec3 vBind; varying float vStump;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vBind = position * uUnit; vStump = uOff * step(.5, aHead); vec3 cave = vec3(0.);
for (int i = 0; i < 6; i++) { if (uWound[i].w <= 0.) continue; vec3 q = vBind - uWound[i].xyz; float k = clamp(1. - length(q) / (uWound[i].w * 1.15), 0., 1.); cave += uCave[i].xyz * uCave[i].w * k * k * (3. - 2. * k); objectNormal = normalize(objectNormal - normalize(q + 1e-5) * k * (1. - k) * uCave[i].w / uWound[i].w * 5.); }
if (vStump > .5) objectNormal = normalize(vec3(position.x - uNeck.x, 6. / uUnit * .01, position.z - uNeck.z));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vPart = color; transformed += cave / uUnit; if (vStump > .5) { vec3 q = position - uNeck; float f = fract(sin(dot(floor(position * uUnit * 60.), vec3(12.9, 78.2, 37.7))) * 4375.5); transformed = uNeck + vec3(q.x * .5, (f * .045 - .012) / uUnit, q.z * .5); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vPart; varying vec3 vBind; varying float vStump; uniform vec4 uWound[6], uCave[6]; uniform vec3 uShirt, uPants, uSkin; uniform float uWear, uSeed, uDry, uHit;
float zh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float zn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(zh(i), zh(i + vec3(1,0,0)), f.x), mix(zh(i + vec3(0,1,0)), zh(i + vec3(1,1,0)), f.x), f.y), mix(mix(zh(i + vec3(0,0,1)), zh(i + vec3(1,0,1)), f.x), mix(zh(i + vec3(0,1,1)), zh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float zl = dot(diffuseColor.rgb, vec3(.35, .5, .15)), n1 = zn(vBind * 7. + uSeed), n2 = zn(vBind * 26. + uSeed * 3.);
float cloth = uWear * smoothstep(.45, .55, vPart.r) * step(.27, n1 * .75 + n2 * .25), dirt = .55 + .6 * n1;
diffuseColor.r -= uDry * max(0., diffuseColor.r - 1.35 * max(diffuseColor.g, diffuseColor.b));   // 원본 그림에 칠해진 새빨간 피를 말라붙은 색으로
vec3 zc = diffuseColor.rgb * uSkin; zc = mix(zc, uShirt * (.6 + zl * 3.) * dirt, cloth); zc = mix(zc, uPants * (.55 + zl * 3.) * dirt, smoothstep(.45, .55, vPart.g));
float gore = smoothstep(.66, .8, n1 * .6 + n2 * .4 + .2 * smoothstep(.34, 0., distance(vBind, vec3(0., 1.45, .1)))); zc = mix(zc, vec3(.075, .009, .006) * (.6 + n2), gore * .85);
float raw = vStump, deep = 0.; for (int i = 0; i < 6; i++) { if (uWound[i].w <= 0.) continue; float q = distance(vBind, uWound[i].xyz) / uWound[i].w + (n2 - .5) * .7 + (n1 - .5) * .5; raw = max(raw, smoothstep(.84, .7, q)); deep = max(deep, smoothstep(.55, .1, q)); zc = mix(zc, vec3(.09, .006, .005), .7 * smoothstep(1.4, .8, q)); }
#ifdef DOUBLE_SIDED
if (!gl_FrontFacing) raw = 1.;
#endif
float n3 = zn(vBind * 85. + uSeed), fat = smoothstep(.62, .78, n3) * (1. - deep); vec3 meat = mix(vec3(.26, .018, .014), vec3(.07, .003, .004), clamp(n2 * .7 + deep * .75, 0., 1.)); meat = mix(meat, vec3(.42, .2, .11), fat * .6); meat = mix(meat, vec3(.5, .4, .28), smoothstep(.76, .86, n2 * .5 + n3 * .5 + deep * .12) * .7);
zc = mix(zc, meat * .62, raw);
diffuseColor.rgb = mix(zc, vec3(1., .3, .22), uHit * .12);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(max(roughnessFactor, .62), .95, cloth); roughnessFactor = mix(roughnessFactor, .28, gore * .8); roughnessFactor = mix(roughnessFactor, .2, raw);');
  };
  m.customProgramCacheKey = () => 'zed2';
}
function newZed(kind) {
  const g = THREE.cloneSkinned(kind.src), z = { g, kind, rig: {}, base: new Map(), off: new THREE.Vector3(), e: null, act: null, bones: {}, mix: new THREE.AnimationMixer(g), acts: {}, wait: 0 }; const hold = new THREE.Group(); hold.add(g); z.g = hold; scene.add(hold);
  g.traverse(o => { if (o.isSkinnedMesh) { z.mesh = o; o.material = zedMaterial(o.material, kind.unit); anatomy(kind, o); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } const k = /Spine2|Ribcage|HumanHead_|Neck/.exec(o.name)?.[0]; if (k) z.bones[k] ??= o; if (o.isBone) { const n = /Human(Pelvis|Spine1|[RL](?:Leg)?(?:Thigh|Calf|Foot)|[RL]Arm(?:Collarbone|Upperarm|Forearm|Palm))/.exec(o.name)?.[1].replace('Leg', '').replace('Arm', ''); if (n) z.rig[n] ??= o; } });
  for (const [k, c] of Object.entries(kind.clips)) { const a = z.acts[k] = z.mix.clipAction(c); if (/Falling|Attack/.test(k)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } } if (!kind.rest) restPose(z); Zed.all.push(z); return z;
}
function wearZed(e) {
  e.kind ??= e.id ? Zed.kinds[0] : pickZed(); const z = Zed.all.find(z => !z.e && z.kind === e.kind) ?? newZed(e.kind);
  z.e = e; e.z3 = z; e.shape ??= { wear: Math.random() < .78 ? 1 : 0, seed: rnd(40), walk: Math.random() < .5 ? 'Walk_InPlace' : 'Walk1_InPlace', wide: rnd(.93, 1.1) }; const u = z.mesh.material.userData.u; u.uShirt.value.copy(e.shirt); u.uPants.value.copy(e.pants).multiplyScalar(1.5); u.uSkin.value.setRGB(2.1, 2.1, 1.95).lerp(zc3.copy(e.skin).multiplyScalar(5), .5); if (e.kind.skin) { u.uSkin.value.setScalar(e.kind.skin * (.85 + e.shape.seed % 1 * .3)); u.uDry.value = .72; } u.uWear.value = e.shape.wear || e.id ? 1 : 0; u.uSeed.value = e.shape.seed; dressWounds(e);
  z.mix.stopAllAction(); z.act = null; z.base.clear(); z.off.set(0, 0, 0); e.gaitW = 0; e.feet = null; z.g.scale.set(e.scale * e.shape.wide, e.scale, e.scale * e.shape.wide); z.g.visible = true;
}
const zc3 = new THREE.Color();
function playZed(z, name, fade, speed, restart) { const a = z.acts[name]; if (z.act !== a || restart) { a.reset(); a.enabled = true; a.setEffectiveWeight(1); if (z.act && z.act !== a) { a.crossFadeFrom(z.act, fade, false); } else if (!z.act && !restart) a.time = rnd(a.getClip().duration); a.play(); z.act = a; } a.timeScale = speed; }
function bend(bone, axis, k) { bone.parent.getWorldQuaternion(zq); zr.setFromAxisAngle(zv.copy(axis).applyQuaternion(zq.invert()), k); bone.quaternion.premultiply(zr); }   // 세계 축으로 뼈를 꺾는다
function drawZeds(dt) {
  Zed.tick++; for (const z of Zed.all) if (z.e && !zombies.includes(z.e)) { z.e.z3 = null; z.e = null; z.g.visible = false; }
  camera.getWorldDirection(zf); let i = 0;
  for (const e of zombies) {
    i++; if (!e.z3) wearZed(e); const z = e.z3, dx = e.x - camera.position.x, dz = e.z - camera.position.z, d = Math.hypot(dx, dz), sink = Math.max(0, e.dead - 7) * .12;
    e.v = lerp(e.v ?? 0, dt > 0 ? Math.min(4, Math.hypot(e.x - (e.px ?? e.x), e.z - (e.pz ?? e.z)) / dt) : e.v ?? 0, .15); if (dt > 0) { e.px = e.x; e.pz = e.z; }
    z.g.position.set(e.x, -sink, e.z).add(z.off); z.g.rotation.y = e.yaw; z.mesh.castShadow = d < (isTouch ? 14 : 30); z.mesh.material.userData.u.uHit.value = e.flash;
    if (e.dead) playZed(z, e.fall > 0 ? 'FallingBack' : 'FallingForward', .08, 1.35); else if (e.atk > 0) { playZed(z, 'Attack', .1, 1.75, e.atk > (e.at0 ?? 0)); } else if (e.state === 'idle' || e.stun > 0 || e.v < .15) playZed(z, 'Idle', .22, 1); else if (e.v > 2.9) playZed(z, 'Run_InPlace', .25, clamp(e.v / Zed.run, .6, 1.5)); else playZed(z, e.shape.walk, .3, clamp(e.v / strideOf(e) * 2, .5, 2.4)); e.at0 = e.atk;
    // 뒤에 있거나 먼 좀비는 뼈대 계산을 덜 한다
    z.wait += dt; const skip = d > 26 ? 3 : d > 13 ? 2 : 1, behind = d > 4 && (dx * zf.x + dz * zf.z) / d < -.2; if ((Zed.tick + i) % (behind ? 6 : skip)) continue; const wdt = z.wait; z.wait = 0;
    for (const [b, q] of z.base) b.quaternion.copy(q); z.mix.update(wdt); for (const b of [...Object.values(z.rig), ...Object.values(z.bones)]) { const q = z.base.get(b); if (q) q.copy(b.quaternion); else z.base.set(b, b.quaternion.clone()); }   // 덧댄 자세가 쌓이지 않게 동작 원본을 따로 둔다
    z.g.position.sub(z.off); z.off.set(0, 0, 0); if (d < 34) { shamble(e, z, wdt); z.off.set(z.g.position.x - e.x, z.g.position.y + sink, z.g.position.z - e.z); }
    if (!e.dead && (Math.abs(e.jerk) > .03 || Math.abs(e.twist) > .03)) { z.g.updateMatrixWorld(true); const b = z.bones.Spine2 ?? z.bones.Ribcage, sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw), ax = bend.a ??= new THREE.Vector3(); if (b) { bend(b, ax.set(sx, 0, sz), -e.jerk * .45); bend(b, ax.set(0, 1, 0), e.twist * .8); } const h = z.bones.Neck; if (h) { b?.updateMatrixWorld(true); bend(h, ax.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)), -e.twist * .5); bend(h, ax.set(sx, 0, sz), -e.jerk * .4); } }
  }
}
// ----- 절뚝이는 걸음 -----
// 디딘 발은 땅에 붙어 있고, 성한 다리로 몸을 밀어낸 뒤 다친 다리를 끌어온다
const strideOf = e => (.56 + .3 * Math.min(2.4, e.v)) * e.scale;
const sA = new THREE.Vector3(), sB = new THREE.Vector3(), sC = new THREE.Vector3(), sT = new THREE.Vector3(), sK = new THREE.Vector3(), sX = new THREE.Vector3(), sQ = new THREE.Quaternion(), sR = new THREE.Quaternion(), sF = new THREE.Vector3(), sS = new THREE.Vector3(), sU = new THREE.Vector3(0, 1, 0);
function restPose(z) {                                       // 서 있는 자세에서 발의 방향·높이와, 늘어뜨린 팔 자세를 재 둔다
  const R = z.kind.rest = { foot: {}, hang: {} }, pose = n => { z.mix.stopAllAction(); const a = z.acts[n]; a.reset().play(); z.mix.update(.01); z.g.updateMatrixWorld(true); };
  pose('Walk1_InPlace'); for (const n of ['RUpperarm', 'RForearm', 'RPalm', 'LUpperarm', 'LForearm', 'LPalm']) if (z.rig[n]) R.hang[n] = z.rig[n].quaternion.clone();
  pose('Idle'); const inv = z.g.getWorldQuaternion(new THREE.Quaternion()).invert(); for (const s of ['R', 'L']) { const f = z.rig[s + 'Foot']; R.foot[s] = { q: inv.clone().multiply(f.getWorldQuaternion(new THREE.Quaternion())), y: f.getWorldPosition(sA).y - z.g.position.y }; const side = z.rig[s + 'Thigh'].getWorldPosition(sA).x - z.g.position.x; R.foot[s].x = Math.sign(side) * Math.max(.09, Math.abs(side)); } z.mix.stopAllAction();
}
function aimAt(b, child, to) { child.getWorldPosition(sA).sub(b.getWorldPosition(sB)).normalize(); sC.copy(to).sub(sB).normalize(); sR.setFromUnitVectors(sA, sC); b.parent.getWorldQuaternion(sQ); b.quaternion.premultiply(sQ.clone().invert().multiply(sR).multiply(sQ)); b.updateMatrixWorld(true); }
function shamble(e, z, dt) {
  const R = z.rig, rest = z.kind.rest; if (!R.LThigh || !R.RThigh || !R.LFoot || !R.RFoot || e.dead) return; const g = e.shape.gait ??= { bad: Math.random() < .5 ? 'R' : 'L', sev: rnd(.6, 1), arm: Math.random(), hunch: rnd(.1, .34), loll: rnd(-.3, .3), out: rnd(.35, .8) };
  const on = e.state !== 'idle' && e.stun <= 0 && e.atk <= 0 && e.v > .12 && e.v < 2.9; e.gaitW = damp(e.gaitW ?? 0, on ? 1 : 0, on ? 7 : 9, dt); if (e.gaitW < .02) { e.feet = null; return; }
  const w = e.gaitW, S = strideOf(e), ph = e.step ?? 0, good = g.bad === 'R' ? 'L' : 'R', side = Math.sign(rest.foot[g.bad].x), a = ph * Math.PI * 2; sF.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)); sS.set(Math.cos(e.yaw), 0, -Math.sin(e.yaw));
  // 몸: 다친 쪽에 무게가 실리면 푹 꺼지고 그쪽으로 기운다. 상체는 한 박자 늦게 따라온다
  const load = Math.max(0, Math.cos(a - .55)) * g.sev, late = Math.sin(a - 1.5), trip = e.trip > 0 && e.trip < .7 ? Math.sin(e.trip / .7 * Math.PI) : 0;
  z.g.position.y -= w * (.045 + load * .075 + trip * .07) * e.scale; z.g.position.addScaledVector(sS, w * side * (load * .07 - .02)); z.g.updateMatrixWorld(true);
  const turn = (b, ax, k) => { if (b && Math.abs(k) > .002) { bend(b, ax, k * w); b.updateMatrixWorld(true); } };
  turn(R.Pelvis, sF, -side * load * .17); turn(R.Pelvis, sU, late * .16 * side); turn(R.Spine1, sS, g.hunch * .5 + load * .1 + trip * .35); turn(z.bones.Spine2, sF, -side * (.06 + load * .16)); turn(z.bones.Spine2, sU, -late * .24 * side); turn(z.bones.Ribcage, sS, g.hunch * .5); turn(z.bones.Neck, sS, -g.hunch * .55 + load * .12); turn(z.bones.Neck, sF, g.loll + side * Math.sin(a - 2.1) * .16 * g.sev);
  // 팔: 양팔 뻗기, 한 팔만 뻗기, 둘 다 늘어뜨리기. 늘어진 팔은 몸이 꺼질 때 덜렁거린다
  for (const s of ['R', 'L']) { const down = g.arm < .3 ? 0 : g.arm < .75 ? (s === g.bad ? 1 : 0) : 1, U = R[s + 'Upperarm']; if (!U) continue; if (down) { for (const n of ['Upperarm', 'Forearm', 'Palm']) if (R[s + n] && rest.hang[s + n]) R[s + n].quaternion.slerp(rest.hang[s + n], w); U.updateMatrixWorld(true); turn(U, sS, Math.sin(a - 2.2) * .22 * (s === g.bad ? 1.3 : -1)); } else { turn(U, sS, .12 + Math.sin(a - 1.2 + (s === 'R' ? 0 : 1)) * .1 + load * .12); turn(R[s + 'Forearm'], sS, -.12 - Math.sin(a) * .08); } }
  // 발: 성한 발은 앞으로 내딛고, 다친 발은 뒤에서 바깥으로 돌아간 채 끌려온다
  e.feet ??= {}; for (const s of [good, g.bad]) {
    const bad = s === g.bad, F = R[s + 'Foot'], T = R[s + 'Thigh'], C = R[s + 'Calf'], r = rest.foot[s], k0 = bad ? .46 : 0, len = bad ? .42 : .34, f = e.feet[s] ??= { x: F.getWorldPosition(sT).x, z: sT.z, swing: false }, u = ((ph - k0) % 1 + 1) % 1, lat = r.x * (bad ? 1.35 : 1.1) * e.scale;
    const ahead = bad ? S * (.29 - .16 * g.sev) : S * (.33 + .07 * g.sev);
    if (u < len) { if (!f.swing) { f.swing = true; f.fx = f.x; f.fz = f.z; } const k = u / len, m = bad ? k ** 1.35 : k * k * (3 - 2 * k), lead = ahead + (len - u) * S; f.x = lerp(f.fx, e.x + sF.x * lead + sS.x * lat, m); f.z = lerp(f.fz, e.z + sF.z * lead + sS.z * lat, m); f.up = Math.sin(k * Math.PI) * (bad ? .018 + .035 * (1 - g.sev) : .11) * e.scale; f.k = k; } else { if (f.swing) f.swing = false; f.up = 0; }
    if (Math.hypot(f.x - e.x, f.z - e.z) > S * .95 + .12) { const q = (S * .95 + .12) / Math.hypot(f.x - e.x, f.z - e.z); f.x = e.x + (f.x - e.x) * q; f.z = e.z + (f.z - e.z) * q; }   // 밀리거나 크게 돌면 끌려온다
    const back = clamp(-((f.x - e.x) * sF.x + (f.z - e.z) * sF.z) / (S * .5), 0, 1), heel = bad ? back * .3 + (f.swing ? .22 : 0) : f.swing ? Math.sin(Math.min(1, f.k * 1.5) * Math.PI) * .55 - Math.max(0, f.k - .6) * .5 : back * back * .5;
    F.getWorldPosition(sT); sT.lerp(sX.set(f.x, r.y * e.scale + f.up + Math.max(0, heel) * .13 * e.scale, f.z), w); const hip = T.getWorldPosition(new THREE.Vector3()), la = C.getWorldPosition(sK).distanceTo(hip), lb = F.getWorldPosition(sX).distanceTo(sK); let D = sT.distanceTo(hip); const max = (la + lb) * .995; if (D > max) { sT.sub(hip).multiplyScalar(max / D).add(hip); D = max; }
    const ca = clamp((la * la + D * D - lb * lb) / (2 * la * D), -1, 1), n = sT.clone().sub(hip).normalize(), pole = sF.clone().addScaledVector(sS, Math.sign(r.x) * (bad ? g.out * .55 : .08)); pole.addScaledVector(n, -pole.dot(n)).normalize(); const goalF = sT.clone(); sK.copy(hip).addScaledVector(n, la * ca).addScaledVector(pole, la * Math.sqrt(1 - ca * ca)); aimAt(T, C, sK.clone()); aimAt(C, F, goalF);
    z.g.getWorldQuaternion(sQ); const want = new THREE.Quaternion().setFromAxisAngle(sS, Math.max(-.35, heel)).multiply(new THREE.Quaternion().setFromAxisAngle(sU, Math.sign(r.x) * (bad ? g.out * g.sev : .12))).multiply(sQ).multiply(r.q); C.getWorldQuaternion(sQ).invert(); F.quaternion.slerp(sQ.multiply(want), w); F.updateMatrixWorld(true);
  }
}
function zedHead(e, o) { const b = e.z3?.bones['HumanHead_']; if (!b) return false; o.setFromMatrixPosition(b.matrixWorld); o.x += Math.sin(e.yaw) * .05; o.z += Math.cos(e.yaw) * .05; o.y += .06; return true; }

// 만식: 겁 많은 성심당 사장(지어낸 인물)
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
// 실사 만식: 팔은 세계 방향으로 겨누고, 몸통과 머리는 꺾는다
function setMansik(gltf) {
  const m = Mansik, g = m.g, o = gltf.scene, R = m.rig = { bones: {}, rest: [] }; g.clear(); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.add(o); g.updateMatrixWorld(true);
  o.traverse(n => { if (n.isSkinnedMesh) { n.frustumCulled = false; n.castShadow = n.receiveShadow = true; n.material.roughness = .75; } if (n.isBone) R.bones[n.name.replace(/_\d+$/, '')] ??= n; }); const B = R.bones, at = b => b.getWorldPosition(new THREE.Vector3());
  const k = 1.66 / ((at(B.Head).y - at(B.L_Foot).y) * 1.31); o.scale.multiplyScalar(k); g.updateMatrixWorld(true); o.position.y -= at(B.L_Foot).y - .1; g.updateMatrixWorld(true);
  for (const [s, q] of [['R', 1], ['L', -1]]) for (let f = 1; f < 5; f++) for (let j = 0; j < 3; j++) { const b = B[`${s}_Finger${f}${j}`]; if (b) { bend(b, new THREE.Vector3(0, 0, 1), q * (.22 + f * .05)); b.updateMatrixWorld(true); } }
  const specs = new THREE.Group(); for (const q of [-1, 1]) { const r = add(new THREE.TorusGeometry(2.7, .3, 8, 24), M.dark, q * 3.3, 0, 0, { parent: specs, cast: false }); r.scale.y = .8; add(box(.3, .3, 12), M.dark, q * 6.5, .6, -5.8, { parent: specs, cast: false, ry: q * .06 }); } add(box(1.6, .3, .3), M.dark, 0, .5, 0, { parent: specs, cast: false }); B.Head.add(specs); specs.position.set(0, 11.5, 15.3);
  const cap = plain('#f1eee6', { roughness: .85 }), hat = new THREE.Group(); add(cyl(9.6, 9, 24, 9.9), cap, 0, 0, 0, { parent: hat }); for (let i = 0; i < 7; i++) add(new THREE.SphereGeometry(6.4, 12, 8), cap, Math.cos(i / 7 * 6.283) * 6, 7 + (i % 2) * .8, Math.sin(i / 7 * 6.283) * 6, { parent: hat }); add(new THREE.SphereGeometry(8, 14, 8), cap, 0, 9, 0, { parent: hat }); B.Head.add(hat); hat.position.set(0, 24, 1); hat.rotation.x = -.12;
  const tag = sign('성심당 오만식', '#fff', '#7a3a1a', .12, .042, 0, 0, 0); g.add(tag); tag.position.set(.09, 1.25, .175); g.updateMatrixWorld(true); B.Spine02.attach(tag);
  for (const b of Object.values(B)) R.rest.push([b, b.quaternion.clone()]);
}
const ma = new THREE.Vector3(), mb = new THREE.Vector3(), mw = new THREE.Vector3(), mq = new THREE.Quaternion();
function aimBone(b, child, x, y, z) { child.getWorldPosition(ma).sub(b.getWorldPosition(mb)).normalize(); mw.set(x, y, z).normalize().applyQuaternion(Mansik.g.quaternion); zr.setFromUnitVectors(ma, mw); b.parent.getWorldQuaternion(mq); b.quaternion.premultiply(mq.clone().invert().multiply(zr).multiply(mq)); b.updateMatrixWorld(true); }
function poseMansik(t, crank, p) {
  const m = Mansik, B = m.rig.bones; if (Math.hypot(p.x - m.x, p.z - m.z) > 26) return; for (const [b, q] of m.rig.rest) b.quaternion.copy(q); m.g.updateMatrixWorld(true); const right = mw.clone().set(1, 0, 0).applyQuaternion(m.g.quaternion), up = right.clone().set(0, 1, 0), w = t * 7, turn = (b, a, k) => { bend(b, a, k); b.updateMatrixWorld(true); };
  turn(B.Waist, right, crank ? .2 + Math.sin(w) * .07 : .03 + Math.sin(t * 1.4) * .012); turn(B.Head, up, crank ? Math.sin(t * .9) * .5 : Math.sin(t * .7) * .06); turn(B.Head, right, m.talk ? Math.sin(t * 9) * .04 : 0); if (B.JawRoot && m.talk) turn(B.JawRoot, right, .03 + Math.abs(Math.sin(t * 13)) * .11);
  for (const [s, q] of [['L', 1], ['R', -1]]) {
    const U = B[s + '_Upperarm'], F = B[s + '_Forearm'], H = B[s + '_Hand'], a = Math.sin(w + (q > 0 ? 0 : 1.2)), c = Math.cos(w + (q > 0 ? 0 : 1.2));
    if (crank) { aimBone(U, F, q * .3, -.75 + a * .2, .7); aimBone(F, H, q * -.25, .05 + a * .3, 1 + c * .15); } else if (m.talk && q < 0) { aimBone(U, F, -.35, -1, .3); aimBone(F, H, .1, .35 + Math.sin(t * 5) * .3, .9); } else { aimBone(U, F, q * .22, -1, .02); aimBone(F, H, q * .06, -1, .22 + Math.sin(t * 1.3 + q) * .02); }
  }
}
function drawMansik(t, dt, p) {
  const m = Mansik; m.g.position.set(m.x, .06, m.z); const want = m.pose === 'crank' ? m.crankYaw : Math.atan2(p.x - m.x, p.z - m.z); m.yaw = angleTo(m.yaw, want, 1 - Math.exp(-5 * dt)); m.g.rotation.y = m.yaw; if (m.rig) return poseMansik(t, m.pose === 'crank', p);
  const c = m.pose === 'crank', w = t * 7; m.body.rotation.x = c ? .22 + Math.sin(w) * .08 : .05 + Math.sin(t * 1.4) * .012; m.head.rotation.set(m.talk ? Math.sin(t * 9) * .05 : 0, c ? Math.sin(t * .9) * .5 : 0, Math.sin(t * 1.1) * .03);
  m.mouth.scale.set(1.3, m.talk ? .4 + Math.abs(Math.sin(t * 13)) * .9 : .25, .6);
  for (const { u, f, q } of m.arms) { u.rotation.set(c ? -1.15 + Math.sin(w + q) * .3 : m.talk && q > 0 ? -.75 + Math.sin(t * 5) * .22 : -.12, 0, q * (c ? -.18 : .16)); f.rotation.x = c ? -.5 + Math.cos(w + q) * .25 : m.talk && q > 0 ? -1.0 : -.35; }
}

// ----- 1인칭 손 -----
// 손은 +Y 축 손잡이를 쥔 오른손 모양으로 만든다(+Z 가 손목 쪽). 왼손은 좌우로 뒤집는다.
function fuse(list) {                                       // [모양, 색 함수] 여러 개를 한 덩어리로
  const pos = [], nor = [], col = [];
  for (const [g0, paint] of list) { const g = shade(g0.index ? g0.toNonIndexed() : g0, paint), a = g.attributes; for (let i = 0; i < a.position.array.length; i++) { pos.push(a.position.array[i]); nor.push(a.normal.array[i]); col.push(a.color.array[i]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function digit(points, r, r1, knuckles = []) {              // 끝이 둥글고 마디가 도드라진 손가락
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), N = 22, R = 10, fr = curve.computeFrenetFrames(N), P = [], idx = [], tone = [], c = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const t = i / N, k = knuckles.reduce((s, q) => s + Math.exp(-((t - q) ** 2) / .003), 0), tip = t > .86 ? Math.sqrt(Math.max(0, 1 - ((t - .86) / .14) ** 2)) : 1, w = lerp(r, r1, t) * (1 + k * .09) * Math.max(tip, .02); curve.getPoint(t, c);
    for (let j = 0; j < R; j++) { const a = j / R * Math.PI * 2, n = fr.normals[i], b = fr.binormals[i], u = Math.cos(a) * w, v = Math.sin(a) * w; P.push(c.x + n.x * u + b.x * v, c.y + n.y * u + b.y * v, c.z + n.z * u + b.z * v); tone.push(k); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; idx.push(a, b, a + R, b, b + R, a + R); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function handGeo(trigger) {
  const parts = [], skin = (x, y, z) => { const n = .97 + Math.sin(x * 210 + y * 90) * Math.sin(z * 170) * .03, red = clamp(-z * 9, 0, .14); return [n, n * (1 - red), n * (1 - red * 1.15)]; };
  const at = (deg, r, y) => [Math.cos(deg * Math.PI / 180) * r, y, -Math.sin(deg * Math.PI / 180) * r];
  const nail = (deg, r, y, w) => { const a = deg * Math.PI / 180, n = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), up = new THREE.Vector3(0, 1, 0), g = new THREE.SphereGeometry(1, 10, 6); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, n), up, n).scale(new THREE.Vector3(.0105, w * .74, .0035)).setPosition(n.x * r, y, n.z * r)); parts.push([g, () => [1.12, .95, .93]]); };
  [[.043, .0146, 222], [.0145, .0152, 228], [-.0145, .0146, 224], [-.042, .0126, 214]].forEach(([y, r, end], i) => {
    if (trigger && i === 0) { parts.push([digit([[.036, y - .004, .006], [.037, y + .004, -.03], [.03, y + .008, -.066], [.014, y + .006, -.09]], r, .0112, [.35, .68]), skin]); return; }
    const R = .0195 + r, slope = -.004; parts.push([digit([-14, 22, 62, 102, 142, 182, end].map((d, k) => at(d, R + (k === 0 ? .004 : 0) + (k === 2 || k === 4 ? .0022 : 0), y + slope * k / 6)), r, r * .82, [.3, .64]), skin]); nail(end - 14, R + r * .84, y + slope, r);
  });
  const palm = new THREE.SphereGeometry(1, 24, 18), p = palm.attributes.position, f = v => Math.sign(v) * Math.abs(v) ** .72;
  for (let i = 0; i < p.count; i++) { const x = f(p.getX(i)), y = f(p.getY(i)), z = f(p.getZ(i)), back = clamp(z, 0, 1); p.setXYZ(i, .0325 + x * (.0195 + back * .004) - back * .004, -.001 + y * (.058 - back * .021) - Math.cos(y * 9) * .0012 * (1 - back), .031 + z * .05); }
  palm.computeVertexNormals(); parts.push([palm, skin]);
  const heel = new THREE.SphereGeometry(1, 16, 12); heel.scale(.024, .034, .03); heel.translate(.012, .018, .046); parts.push([heel, skin]);  // 엄지 뿌리 살
  parts.push([digit(trigger ? [[.012, .03, .052], [-.012, .048, .036], [-.0315, .054, .008], [-.034, .053, -.024]] : [[.014, .026, .054], [-.006, .046, .046], [-.033, .047, .03], [-.049, .035, .004]], .0195, .0148, [.55]), skin]);
  const wrist = new THREE.CylinderGeometry(.028, .032, .06, 16, 2); wrist.rotateX(Math.PI / 2); wrist.scale(.86, 1.05, 1); wrist.translate(.0285, -.001, .083); parts.push([wrist, skin]); const joint2 = new THREE.SphereGeometry(.0295, 16, 12); joint2.translate(.0285, -.001, .112); parts.push([joint2, skin]);
  return fuse(parts);
}
function sleeveGeo() {                                      // 후드티 소매: 골이 진 소매 끝과 주름
  const prof = [[.034, 0], [.043, .002], [.0455, .012], [.0445, .05], [.047, .058], [.056, .075], [.057, .12], [.0535, .15], [.06, .19], [.0565, .24], [.064, .3], [.068, .5], [.08, 1.5]], g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), 22), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = y > .06 ? 1 + Math.sin(a * 3 + y * 34) * .035 : 1 + Math.sin(a * 22) * .012; p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k); }
  g.computeVertexNormals(); return shade(g, (x, y, z) => { const a = Math.atan2(z, x), n = y < .055 ? .74 + (Math.sin(a * 22) > 0 ? .1 : 0) : .92 + Math.sin(a * 3 + y * 34) * .08; return [n, n, n]; });
}
// 휘두르기: 잡은 곳 P 와 방망이 방향 D 의 시작·가운데·끝. push 는 맞은 좀비가 밀리는 [옆, 앞], twist 는 화면이 쏠리는 [좌우, 위아래]
const SWINGS = {
  left: { A: [.46, -.22, -.5, .88, .42, .2], B: [.06, -.2, -.82, .12, .3, -.95], C: [-.34, -.27, -.58, -.93, .22, -.28], push: [-3.4, 2.4], twist: [1, 0], targets: 3, power: 44 },
  right: { A: [-.3, -.2, -.52, -.9, .42, .1], B: [.02, -.2, -.82, -.12, .3, -.95], C: [.44, -.27, -.56, .93, .22, -.28], push: [3.4, 2.4], twist: [-1, 0], targets: 3, power: 44 },
  down: { A: [.2, .06, -.5, .42, .86, .3], B: [.07, -.1, -.82, .14, .42, -.9], C: [-.08, -.36, -.72, -.3, -.5, -.83], push: [0, 1.6], twist: [0, -1], targets: 1, power: 66 },
  up: { A: [.26, -.52, -.5, .4, -.72, -.56], B: [.1, -.28, -.82, .16, .2, -.96], C: [-.12, 0, -.6, -.42, .88, -.2], push: [0, 5.4], twist: [0, 1], targets: 2, power: 50 },
  slash: { A: [.4, .06, -.48, .66, .74, .14], B: [.06, -.14, -.82, .06, .26, -.96], C: [-.3, -.36, -.66, -.76, -.36, -.54], push: [-2.4, 2.8], twist: [.75, -.7], targets: 2, power: 54 },
};
const View = { g: new THREE.Group(), kick: 0, swing: 1, shove: 1, sway: { x: 0, y: 0 }, bob: 0, raise: 0, kind: 'left', grip: 0, lamp: 0, punch: { x: 0, y: 0, z: 0 }, hit: 0 };
const SWING_SEC = .5, W0 = .2, W1 = .54;                    // 전체 시간, 휘두르는 구간
function buildView() {
  const v = View; v.g.scale.setScalar(.5); camera.add(v.g);
  const skin = new THREE.MeshStandardMaterial({ color: '#d8b29a', vertexColors: true, roughness: .58 }), hood = new THREE.MeshStandardMaterial({ color: '#7c8490', vertexColors: true, roughness: 1, side: THREE.DoubleSide }), sleeve = sleeveGeo();
  const make = (geo, side) => { const h = { side, g: new THREE.Group(), arm: add(sleeve, hood, 0, 0, 0, { parent: v.g, cast: false }) }; v.g.add(h.g); h.mesh = add(geo, skin, 0, 0, 0, { parent: h.g, cast: false }); h.mesh.scale.set(side, 1, 1); h.g.traverse(o => o.frustumCulled = false); h.arm.frustumCulled = false; return h; };
  const fist = handGeo(false); v.R = make(fist, 1); v.L = make(fist, -1); v.fist = fist; v.trigger = handGeo(true);
  v.bat = new THREE.Group(); v.g.add(v.bat); add(makeBat(), plain('#b98a52', { roughness: .45 }), 0, .34, 0, { parent: v.bat, cast: false }); add(cyl(.0178, .24, 12), M.dark, 0, .02, 0, { parent: v.bat, cast: false }); for (let i = 0; i < 9; i++) add(new THREE.TorusGeometry(.0178, .0016, 5, 14), M.dark, 0, -.09 + i * .027, 0, { parent: v.bat, rx: Math.PI / 2 + .18, cast: false });
  v.gun = new THREE.Group(); v.g.add(v.gun); v.gunModel = makePistol(); v.gunModel.scale.setScalar(1.25); v.gun.add(v.gunModel); v.gunModel.traverse(o => o.castShadow = false);
  // 손전등: +Y 가 비추는 쪽
  const L = v.torch = new THREE.Group(), metal = plain('#23262b', { roughness: .35, metalness: .7 }), o = { parent: L, cast: false }; v.g.add(L); add(cyl(.0195, .2, 18), metal, 0, 0, 0, o); add(cyl(.0195, .05, 18, .034), metal, 0, .12, 0, o); add(cyl(.035, .04, 18), metal, 0, .163, 0, o); add(cyl(.0205, .022, 18), plain('#c9973f', { roughness: .4, metalness: .5 }), 0, -.1, 0, o); add(cyl(.009, .008, 12), plain('#a33327'), 0, -.114, 0, o);
  for (const y of [.147, .163, .179]) add(new THREE.TorusGeometry(.0355, .002, 5, 20), M.dark, 0, y, 0, { ...o, rx: Math.PI / 2 }); add(new THREE.CircleGeometry(.031, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2, 1.5) }), 0, .1845, 0, { ...o, rx: -Math.PI / 2 });
  const beam = new THREE.CylinderGeometry(.2, .032, .9, 24, 1, true); beam.translate(0, .635, 0); shade(beam, (x, y) => { const k = clamp(1 - (y - .185) / .9, 0, 1) ** 2; return [k, k * .92, k * .72]; });
  v.beam = add(beam, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0, 0, 0, o);
  // 휘두른 궤적
  const N = v.trailN = 22, tg = new THREE.BufferGeometry(), id = []; tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 18), 3)); tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array((N + 1) * 18), 3)); for (let i = 0; i < N; i++) for (const k of [0, 1, 3, 4]) { const a = i * 6 + k; id.push(a, a + 1, a + 6, a + 1, a + 7, a + 6); } tg.setIndex(id);
  v.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); v.trail.frustumCulled = false; v.trail.renderOrder = 5; v.g.add(v.trail);
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffd98a'); r.addColorStop(1, '#f700'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); for (let i = 0; i < 6; i++) { q.save(); q.translate(32, 32); q.rotate(i); q.fillStyle = '#ffe9b0aa'; q.fillRect(0, -1.5, 31, 3); q.restore(); }
  const star = () => new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  v.flash = star(); v.gun.add(v.flash); v.flash.position.set(0, .04, -.27); v.flash.scale.setScalar(.34);
  v.star = star(); v.star.material.depthTest = false; v.star.visible = false; scene.add(v.star);
}
// 실사 권총과 장갑 낀 팔: 권총 동작은 모델에 든 동작을 쓰고, 방망이와 손전등은 같은 팔을 뼈로 쥐게 한다
const RIG = { K: .0094, fire: [0, 9], reload: [9, 64], reloadEmpty: [65, 130], wield: [146, 177], idle: [179, 204], melee: [205, 224], fireLast: [225, 233.9] };
function setGun(gltf) {
  const v = View, o = gltf.scene, K = RIG.K, find = (r, n) => r.getObjectByName(n), dress = r => r.traverse(k => { if (k.isMesh) { k.frustumCulled = false; k.castShadow = false; k.receiveShadow = true; } });
  o.traverse(k => { if (k.isMesh) { const m = k.material; m.envMapIntensity = 1.3; m.color.setScalar(m.name === 'gun' ? 1.9 : 2.3); } });
  const mix = new THREE.AnimationMixer(o), act = mix.clipAction(gltf.animations[0]); act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play(); mix.setTime(0);
  // 바닥에 놓인 권총
  const it = World.items.pistol, lie = find(o, 'BPpistol').clone(true); it.clear(); lie.position.set(0, -.07, 0); lie.rotation.set(0, Math.PI, 0); lie.scale.setScalar(K); lie.traverse(k => { if (k.isMesh) k.castShadow = true; }); it.add(lie); it.position.y = .035;
  // 방망이와 손전등을 쥔 팔
  const h = THREE.cloneSkinned(o), B = {}; find(h, 'BPpistol').removeFromParent(); h.traverse(k => { if (k.isBone) B[k.name] = k; }); const H = new THREE.Group(); H.add(h); H.scale.setScalar(K); dress(H); v.g.add(H);
  for (const [f, src] of [['point', 'middle'], ['middle', 'middle'], ['ring', 'ring'], ['pink', 'pink'], ['thumb', 'thumb']]) for (let i = 1; i < 4; i++) { const q = B[`R_${src}${i}`].quaternion.clone(); B[`R_${f}${i}`].quaternion.copy(q); B[`L_${f}${i}`].quaternion.set(q.x, -q.y, -q.z, q.w); }
  { const q = B.R_palm.quaternion; B.L_palm.quaternion.set(q.x, -q.y, -q.z, q.w); }
  const g = new THREE.Group(); g.add(o); o.rotation.y = Math.PI; o.scale.setScalar(K); dress(g); v.g.add(g); find(o, 'BPpistol').add(v.flash); v.flash.position.set(0, 7.4, 19); v.flash.scale.setScalar(.34 / K);
  v.rig = { g, o, mix, H, B, clip: null, t: 0, len: 1, idle: 0, mag: find(o, 'clip') }; for (const k of [v.R, v.L]) k.g.visible = k.arm.visible = false; v.gun.visible = false;
}
function playGun(name, sec) { const r = View.rig; if (r) { r.clip = RIG[name]; r.name = name; r.t = 0; r.len = sec; } }
const aW = new THREE.Vector3(), aA = new THREE.Vector3(), aX = new THREE.Vector3(), aY = new THREE.Vector3(), aQ = new THREE.Quaternion(), aE = new THREE.Quaternion(), aM = new THREE.Matrix4();
// placeHand 와 같은 약속으로 실사 팔을 놓는다. 손목은 손잡이에서 뒤로 물러나 있고 팔은 팔꿈치 쪽으로 곧게 뻗는다
function placeArm(s, side, P, D, ex, ey, ez, show) {
  const B = View.rig.B, K = RIG.K, arm = B[s + '_arm'], el = B[s + '_elbow'], wr = B[s + '_wrist']; if (!show) { arm.position.set(0, -400, 0); return; }
  hE.set(ex, ey, ez).sub(P).addScaledVector(D, -hD.set(ex, ey, ez).sub(P).dot(D)); if (hE.lengthSq() < 1e-5) hE.set(0, 0, 1); hE.normalize(); hX.crossVectors(D, hE).normalize(); aQ.setFromRotationMatrix(aM.makeBasis(hX, D, hE));
  aW.copy(P).addScaledVector(hX, View.gripX * side).addScaledVector(hE, View.gripZ).addScaledVector(D, View.gripY); aA.set(ex, ey, ez).sub(aW).normalize(); aY.copy(D).addScaledVector(aA, -D.dot(aA)).normalize(); if (aY.lengthSq() < .5) aY.copy(hX); aX.crossVectors(aY, aA); aE.setFromRotationMatrix(aM.makeBasis(aX, aY, aA));
  arm.quaternion.copy(aE); arm.position.copy(aW).divideScalar(K).addScaledVector(aA, 122.11); el.position.set(0, 0, -90); el.quaternion.identity(); wr.position.set(0, 0, -32.11); wr.quaternion.copy(aE).invert().multiply(aQ);
}
View.gripX = .03; View.gripY = .03; View.gripZ = .085;
function drawRig(dt, p, ws, bx, by, low, gun, bat) {
  const v = View, r = v.rig; r.g.visible = gun; if (gun) {
    if (v.raise < (r.raise ?? 1) - .3) playGun('wield', .7); let f; const rel = p.reload > 0;
    if (rel) { const [a, b] = RIG[p.reloadEmpty ? 'reloadEmpty' : 'reload']; f = lerp(a, b, 1 - p.reload / p.reloadLen); r.clip = null; }
    else if (r.clip) { r.t += dt; const k = Math.min(1, r.t / r.len); f = lerp(r.clip[0], r.clip[1], k); if (k >= 1) r.clip = null; }
    else if (p.mag === 0) f = RIG.fireLast[1]; else { r.idle = (r.idle + dt * 12) % 50; f = RIG.idle[0] + (r.idle < 25 ? r.idle : 50 - r.idle); }
    r.mix.setTime(f / 30); const run = p.speed > 4 && !rel ? 1 : 0; r.run = damp(r.run ?? 0, run, 8, dt);
    r.g.position.set(v.gunX * ws + bx + v.sway.x, v.gunY + by + v.sway.y - low * .1 - r.run * .05, v.gunZ + v.kick * .03); r.g.rotation.set(-r.run * .3 + v.sway.y * .6, v.sway.x * .8 + r.run * .22, v.sway.x * .5); v.flash.material.opacity = v.kick > .72 ? 1 : 0;
  }
  r.raise = v.raise; r.H.visible = gun || bat || v.lamp > .02;
}
View.gunX = .085; View.gunY = -.215; View.gunZ = -.11;
const hP = new THREE.Vector3(), hD = new THREE.Vector3(), hE = new THREE.Vector3(), hX = new THREE.Vector3(), hM = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), lP = new THREE.Vector3(), lD = new THREE.Vector3(), bP = new THREE.Vector3(), bD = new THREE.Vector3(), tP = new THREE.Vector3(), tD = new THREE.Vector3();
// 손을 P 에서 D 방향 손잡이를 쥐게 놓고, 손목이 팔꿈치 쪽을 보게 돌린 뒤 소매를 잇는다
function placeHand(h, P, D, ex, ey, ez) {
  hE.set(ex, ey, ez).sub(P).addScaledVector(D, -hD.set(ex, ey, ez).sub(P).dot(D)); if (hE.lengthSq() < 1e-5) hE.set(0, 0, 1); hE.normalize(); hX.crossVectors(D, hE).normalize();
  h.g.position.copy(P); h.g.quaternion.setFromRotationMatrix(hM.makeBasis(hX, D, hE)); h.g.updateMatrix(); hD.set(.0285 * h.side, -.001, .11).applyMatrix4(h.g.matrix); h.arm.position.copy(hD); h.arm.quaternion.setFromUnitVectors(UP, hE.set(ex, ey, ez).sub(hD).normalize());
}
// 휘두르는 구간 u(0~1)의 방망이 자세. 가운데 자세를 지나는 곡선
function swingPose(s, u, P, D) { const a = 1 - u, i0 = a * a, i1 = 2 * a * u, i2 = u * u, q = k => { const m = 2 * s.B[k] - (s.A[k] + s.C[k]) / 2; return i0 * s.A[k] + i1 * m + i2 * s.C[k]; }; P.set(q(0), q(1), q(2)); D.set(q(3), q(4), q(5)).normalize(); }
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
function drawTrail(s, t, ws) {
  const v = View, on = t > W0 && t < W1 + .24; v.trail.visible = on; if (!on) return; const pos = v.trail.geometry.attributes.position, col = v.trail.geometry.attributes.color, head = strike(t), tail = clamp((t - W0 - .1) / (W1 - W0 + .1), 0, 1), fade = clamp(1 - (t - W1) / .24, 0, 1);
  const hot = v.hit > 0 ? 1.4 : 1, put3 = (n, q, w, b) => { pos.setXYZ(n, q.x, q.y, q.z); col.setXYZ(n, b * w * hot, b * w * .88 * hot, b * w * .64); };
  for (let i = 0; i <= v.trailN; i++) {
    const k = i / v.trailN, u = lerp(tail, head, k), b = k ** 1.4 * fade, n = i * 6; swingPose(s, u, tP, tD); tP.x *= ws; [[.28, 0], [.56, .3], [.78, .8]].forEach(([len, w], j) => put3(n + j, hP.copy(tP).addScaledVector(tD, len), w, b));
    hX.copy(tP).addScaledVector(tD, .74); swingPose(s, u + .02, hE, hD); hE.x *= ws; hE.addScaledVector(hD, .74).sub(hX).cross(hX).normalize().multiplyScalar(.012 + .05 * k); for (const j of [-1, 0, 1]) put3(n + 4 + j, hP.copy(hX).addScaledVector(hE, j), j ? 0 : 1.1, b);
  }
  pos.needsUpdate = col.needsUpdate = true;
}
const strike = t => { const x = clamp((t - W0) / (W1 - W0), 0, 1); return x * x * (2.4 - 1.4 * x); };
function drawView(dt, p) {
  const v = View, run = p.speed > 4, m = Math.min(1, p.speed / 3.2), bat = p.weapon === 'bat', gun = p.weapon === 'pistol'; v.kick = damp(v.kick, 0, 14, dt); v.swing = Math.min(1, v.swing + dt / SWING_SEC); v.shove = Math.min(1, v.shove + dt / .4); v.raise = damp(v.raise, p.weapon ? 1 : 0, 9, dt); v.hit = Math.max(0, v.hit - dt * 5);
  v.sway.x = damp(v.sway.x, clamp(-p.lookDX * 1.3, -.09, .09), 9, dt); v.sway.y = damp(v.sway.y, clamp(p.lookDY * 1.3, -.07, .07), 9, dt);
  // 좁은 세로 화면에서는 손을 가운데로 모은다
  const ws = clamp(Math.tan(camera.fov * Math.PI / 360) * camera.aspect / .95, .56, 1), bx = Math.sin(p.bob) * .014 * m, by = -Math.abs(Math.cos(p.bob)) * .016 * m, sh = Math.sin(v.shove * Math.PI), rl = p.reload > 0 ? Math.sin((1 - p.reload / p.reloadLen) * Math.PI) : 0, low = 1 - v.raise, s = SWINGS[v.kind], t = v.swing;
  v.bat.visible = bat; v.gun.visible = gun && !v.rig; if (!v.rig) v.R.g.visible = v.R.arm.visible = !!p.weapon; else drawRig(dt, p, ws, bx, by, low, gun, bat); const busy = (bat && (t < .8 || v.shove < .9)) || (gun && rl > 0) || (bat && !p.lamp); v.grip = damp(v.grip, busy ? 1 : 0, busy ? 30 : 9, dt); v.lamp = damp(v.lamp, !p.lamp || (talkHold && step === 'room') ? 0 : 1, 9, dt);
  // 왼손: 평소에는 손전등
  lP.set(-.36 * ws - bx * .8 + v.sway.x, -.33 + by * 1.2 + v.sway.y - (1 - v.lamp) * .7 - (run ? .05 : 0), -.62); lD.set(.1 + Math.sin(p.bob) * .03 * m, .13 - (run ? .12 : 0), -1).normalize(); v.torch.position.copy(lP).addScaledVector(lD, .055); v.torch.position.y -= v.grip * .75; v.torch.position.x -= v.grip * .15; v.torch.quaternion.setFromUnitVectors(UP, lD); v.torch.visible = v.grip < .95 && v.lamp > .03; v.beam.material.opacity = .13 * (1 - v.grip) * v.lamp * v.lamp;
  Light.torch.position.set(-.13 * ws, -.12, -.52); Light.torch.target.position.set(Math.sin(p.bob) * .12 * m, -.05 - v.grip * .7 + by * 4, -6);
  if (bat) {
    bP.set(.3 * ws, -.37, -.66); bD.set(.2, .93, -.3);
    if (t < 1) { if (t < W0) { swingPose(s, 0, tP, tD); const k = smooth(t / W0); tP.x *= ws; bP.lerp(tP, k); bD.lerp(tD, k); } else { swingPose(s, strike(t), tP, tD); tP.x *= ws; const k = 1 - smooth((t - .68) / .32); bP.lerp(tP, k); bD.lerp(tD, k); } }
    bP.x += bx + v.sway.x - sh * .12; bP.y += by + v.sway.y - low * .6; bP.z -= sh * .22; bD.lerp(tD.set(-.96, .22, -.1), sh * .85).normalize();
    v.bat.position.copy(bP); v.bat.quaternion.setFromUnitVectors(UP, bD); hP.copy(bP).addScaledVector(bD, -.03); if (v.rig) placeArm('R', 1, hP, bD, .46 * ws, -.85, -.02, true); else { v.R.mesh.geometry = v.fist; placeHand(v.R, hP, bD, .46 * ws, -.85, -.02); }
    lP.lerp(hP.copy(bP).addScaledVector(bD, .085 + sh * .12), v.grip); lD.lerp(bD, v.grip).normalize();
  } else if (gun && v.rig) { lP.y -= v.grip * .6; lP.z += v.grip * .1;
  } else if (gun) {
    v.gun.position.set(.2 * ws + bx + v.sway.x - sh * .12, -.235 + by + v.sway.y - low * .5 - rl * .1 - (run ? .06 : 0), -.56 + v.kick * .09 - sh * .2); v.gun.rotation.set(v.kick * .24 + rl * .5 - (run ? .35 : 0), .035 + rl * .35 + (run ? .3 : 0), rl * .4 + sh * .9); v.gun.updateMatrix();
    v.gunModel.userData.slide.position.z = -.05 + (p.mag === 0 && !p.reload ? .05 : v.kick * .055); v.flash.material.opacity = v.kick > .72 ? 1 : 0; v.R.mesh.geometry = v.trigger; bD.set(0, .96, -.27).transformDirection(v.gun.matrix); placeHand(v.R, hP.set(0, -.082, .05).applyMatrix4(v.gun.matrix), bD, .42 * ws, -.8, .1);
    lP.lerp(hP.set(-.004, -.15 - rl * .12, .062).applyMatrix4(v.gun.matrix), v.grip); lD.lerp(bD, v.grip).normalize();
  }
  if (v.rig) { if (!bat) placeArm('R', 1, lP, lD, 0, 0, 0, false); placeArm('L', -1, lP, lD, -.5 * ws, -.85, -.05, !(gun && v.grip > .9)); } else placeHand(v.L, lP, lD, -.5 * ws, -.85, -.05);
  drawTrail(s, bat ? t : 1, ws);
  const st = v.star; if (st.visible) { st.userData.t += dt; const k = st.userData.t / .16; st.visible = k < 1; st.scale.setScalar(.35 + k * .75); st.material.opacity = (1 - k) * (1 - k); }
  for (const a of ['x', 'y', 'z']) v.punch[a] = damp(v.punch[a], 0, 11, dt);
}

// ----- 입자 -----
const Dust = { n: 360, at: 0, list: [] };
{
  const g = Dust.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Dust.n * 3).fill(-50), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Dust.n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: .045, vertexColors: true })); p.frustumCulled = false; scene.add(p); for (let i = 0; i < Dust.n; i++) Dust.list.push({ life: 0 });
}
function puff(x, y, z, n, v, color, life = .5, bx = 0, by = 0, bz = 0) { const P = Dust.g.attributes.position, C = Dust.g.attributes.color, c = puff.c.set(color); for (let k = 0; k < n; k++) { const i = Dust.at = (Dust.at + 1) % Dust.n; Dust.list[i] = { life: life * rnd(.5, 1.4), vx: rnd(-v, v) + bx, vy: rnd(0, v) + by, vz: rnd(-v, v) + bz }; P.setXYZ(i, x, y, z); C.setXYZ(i, c.r, c.g, c.b); } C.needsUpdate = true; }
puff.c = new THREE.Color();
function drawDust(dt) { const P = Dust.g.attributes.position; Dust.list.forEach((d, i) => { if (d.life <= 0) return; d.life -= dt; d.vy -= 7 * dt; if (d.life <= 0) P.setXYZ(i, 0, -50, 0); else P.setXYZ(i, P.getX(i) + d.vx * dt, Math.max(.02, P.getY(i) + d.vy * dt), P.getZ(i) + d.vz * dt); }); P.needsUpdate = true; }
