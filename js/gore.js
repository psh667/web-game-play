'use strict';
// 피, 살점, 떨어져 나간 머리, 탄피와 탄창: 튀고, 떨어지고, 바닥과 벽에 남는다
const Gore = { solids: [], heads: [], t: 0 };
const gv = new THREE.Vector3(), gw = new THREE.Vector3(), gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), gs = new THREE.Vector3(), gc = new THREE.Color(), gUP = new THREE.Vector3(0, 1, 0), gHID = new THREE.Matrix4().makeScale(0, 0, 0);
const floorY = (x, z) => x > 4 && x < 20 && z < -47.8 && z > -58 ? .066 : .018;

// ----- 핏방울: 날아가는 방향으로 늘어난다 -----
{
  const n = Gore.nDrop = isTouch ? 340 : 620, m = Gore.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#3c0504', roughness: .3, emissive: '#0c0000' }), n); m.frustumCulled = false; scene.add(m); m.list = Array.from({ length: n }, () => ({ life: 0 })); m.at = 0; for (let i = 0; i < n; i++) m.setMatrixAt(i, gHID);
}
function drop(x, y, z, vx, vy, vz, r, stain) { const m = Gore.drops, d = m.list[m.at = (m.at + 1) % Gore.nDrop]; Object.assign(d, { life: 1.6, x, y, z, vx, vy, vz, r, stain }); }

// ----- 핏자국: 네 가지 얼룩 그림을 바닥과 벽에 붙인다 -----
{
  const n = Gore.nStain = isTouch ? 110 : 200, map = paint(512, 512, (g, w) => {
    g.clearRect(0, 0, w, w); const S = w / 2;
    for (let k = 0; k < 4; k++) {
      g.save(); g.beginPath(); g.rect(k % 2 * S, (k >> 1) * S, S, S); g.clip(); g.translate((k % 2 + .5) * S, ((k >> 1) + .5) * S); const blob = (x, y, r, a = 1) => { g.fillStyle = `rgba(${70 + rnd(26) | 0},${4 + rnd(6) | 0},${4 + rnd(4) | 0},${a})`; g.beginPath(); for (let i = 0; i <= 16; i++) { const t = i / 16 * 6.283, q = r * (1 + Math.sin(t * 3 + k * 2) * .13 + Math.sin(t * 5 + x) * .1); g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } g.fill(); };
      const core = [54, 34, 66, 24][k]; blob(0, 0, core, .97); for (let i = 0; i < 9; i++) { const a = rnd(6.28); blob(Math.cos(a) * core * .8, Math.sin(a) * core * .8, core * rnd(.2, .5), .96); }
      if (k !== 2) for (let i = 0; i < 40; i++) { const a = k === 3 ? rnd(-.5, .5) : rnd(6.28), d = core + rnd(8, 118 - core), r = rnd(1.2, 7) * (1 - d / 170); g.save(); g.rotate(a); g.translate(d, 0); g.scale(rnd(1, 3.4), 1); blob(0, 0, r, .95); g.restore(); if (Math.random() < .3) { g.save(); g.rotate(a); g.fillStyle = 'rgba(80,6,6,.9)'; g.fillRect(core * .7, -1.3, d - core * .7, 2.6); g.restore(); } }
      g.restore();
    }
  });
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; const geo = new THREE.PlaneGeometry(1, 1); geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .16, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * .5 + aCell;'); };
  const m = Gore.stains = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; scene.add(m); m.at = 0; m.list = Array.from({ length: n }, () => ({ on: false })); for (let i = 0; i < n; i++) m.setMatrixAt(i, gHID);
}
function stain(x, y, z, size, { nx = 0, ny = 1, nz = 0, cell = Math.floor(rnd(4)), grow = 0, spin = rnd(6.28) } = {}) {
  const m = Gore.stains, i = m.at = (m.at + 1) % Gore.nStain, q = new THREE.Quaternion().setFromUnitVectors(gv.set(0, 0, 1), gw.set(nx, ny, nz)).multiply(gq.setFromAxisAngle(gv.set(0, 0, 1), spin)); m.geometry.attributes.aCell.setXY(i, cell % 2 * .5, (cell >> 1) * .5); m.geometry.attributes.aCell.needsUpdate = true;
  m.list[i] = { on: grow > 0, x, y: y + (i % 24) * .0004, z, q, size, t: 0, grow }; m.setMatrixAt(i, gm.compose(gv.set(x, m.list[i].y, z), q, gs.setScalar(grow ? size * .15 : size))); m.instanceMatrix.needsUpdate = true;
}
const floorStain = (x, z, size, o) => stain(x, floorY(x, z), z, size, o);
function wallStain(x, y, z, dx, dy, dz, max, size) {         // 뒤쪽 벽에 닿으면 그 면에 피가 튄다
  const l = Math.hypot(dx, dy, dz) || 1, o = { x, y, z }, d = { x: dx / l, y: dy / l, z: dz / l }, t = rayWall(o, d, max); if (t >= max) return; const px = x + d.x * t, py = y + d.y * t, pz = z + d.z * t; if (py < .06) return floorStain(px, pz, size);
  let best = .06, n = null; for (const b of solids) { if (!b.on || py > b.h) continue; for (const [k, nx, nz, u, a, c] of [[Math.abs(px - b.x0), -1, 0, pz, b.z0, b.z1], [Math.abs(px - b.x1), 1, 0, pz, b.z0, b.z1], [Math.abs(pz - b.z0), 0, -1, px, b.x0, b.x1], [Math.abs(pz - b.z1), 0, 1, px, b.x0, b.x1]]) if (k < best && u > a - .05 && u < c + .05) { best = k; n = [nx, nz, b]; } }
  if (n && n[2].h > 1.8) stain(px + n[0] * .02, py, pz + n[1] * .02, size, { nx: n[0], ny: 0, nz: n[1] });
}

// ----- 살점·뼛조각·탄피: 튕기고 구르는 작은 덩어리 -----
function bits(geo, mat, n, o) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !!o.cast; scene.add(m); m.at = 0; m.o = o; m.list = Array.from({ length: n }, () => ({ life: 0 })); for (let i = 0; i < n; i++) m.setMatrixAt(i, gHID); Gore.solids.push(m); return m; }
function toss(m, x, y, z, vx, vy, vz, sx, sy = sx, sz = sx) { m.list[m.at = (m.at + 1) % m.list.length] = { life: m.o.life * rnd(.8, 1.2), x, y, z, vx, vy, vz, sx, sy, sz, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(6), rnd(6), rnd(6))), wx: rnd(-14, 14), wy: rnd(-14, 14), wz: rnd(-14, 14), hits: 0, drip: 0 }; }
{
  const meat = new THREE.IcosahedronGeometry(1, 2), p = meat.attributes.position, nr = meat.attributes.normal, col = new Float32Array(p.count * 3), v = new THREE.Vector3(), wob = (a, b, c) => Math.sin(a * 3.1 + b * 2.3) * .22 + Math.sin(b * 5.3 + c * 4.1) * .16 + Math.sin(c * 9 + a * 8) * .08;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + wob(v.x, v.y, v.z), f = Math.sin(v.x * 7 + v.y * 9) * Math.sin(v.z * 8 + 1), fat = f > .45, deep = clamp(1.25 - k, 0, .5); gc.set(fat ? '#a8704e' : '#6e100d').multiplyScalar(1 - deep); nr.setXYZ(i, v.x + wob(v.y, v.z, v.x), v.y + wob(v.z, v.x, v.y), v.z + wob(v.x, v.z, v.y)); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * .62, v.z * .8); gc.toArray(col, i * 3); }
  meat.normalizeNormals(); meat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  Gore.meat = bits(meat, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22, emissive: '#120000' }), isTouch ? 42 : 80, { life: 16, bounce: .22, wet: true, cast: true, r: .5 });
  Gore.bone = bits(new THREE.TetrahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#b89c7a', roughness: .5 }), isTouch ? 24 : 44, { life: 16, bounce: .4, wet: true, r: .5 });
  const shell = new THREE.CylinderGeometry(.0048, .0052, .019, 10); shell.rotateX(Math.PI / 2); Gore.shell = bits(shell, new THREE.MeshStandardMaterial({ color: '#c99a45', metalness: .9, roughness: .28 }), 24, { life: 14, bounce: .5, r: .006, ring: 5200 });
}
// 한 물체의 낙하와 튕김. 바닥에 처음 닿을 때 1, 다시 튕기면 2 를 돌려준다
function fall(d, dt, r, bounce) {
  let hit = 0; if (d.rest) return 0; d.vy -= 9.8 * dt; const ox = d.x, oz = d.z; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (Math.abs(d.vx) + Math.abs(d.vz) > .05) { const bx = d.x, bz = d.z; if (d.y < 1.9) pushOut(d, Math.min(.12, r + .01)); if (Math.abs(d.x - bx) > 1e-4) d.vx *= -.35; if (Math.abs(d.z - bz) > 1e-4) d.vz *= -.35; if (Math.hypot(d.x - ox, d.z - oz) > .6) { d.x = ox; d.z = oz; d.vx = d.vz = 0; } }
  const s = Math.hypot(d.wx, d.wy, d.wz); if (s > .01) d.q.premultiply(gq.setFromAxisAngle(gv.set(d.wx / s, d.wy / s, d.wz / s), s * dt));
  const f = floorY(d.x, d.z) + r; if (d.y < f) { d.y = f; hit = ++d.hits === 1 ? 1 : 2; if (d.vy > -.9) { d.vy = 0; d.vx *= .8; d.vz *= .8; d.wx = d.vz / Math.max(r, .03); d.wz = -d.vx / Math.max(r, .03); d.wy = 0; if (Math.hypot(d.vx, d.vz) < .08) d.rest = true; hit = 0; } else { d.vy *= -bounce; d.vx *= .6; d.vz *= .6; d.wx = d.wx * .4 + d.vz * 8; d.wz = d.wz * .4 - d.vx * 8; } } return hit;
}

// ----- 피가 튄다: (dx,dz) 는 맞은 힘의 방향, k 는 세기 -----
function bleed(x, y, z, dx, dy, dz, k) {
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const n = Math.round((isTouch ? 26 : 46) * k);
  for (let i = 0; i < n; i++) { const v = rnd(.8, 5.2) * (.6 + k * .4), back = i % 5 === 0 ? -.5 : 1, s = .5 + rnd(.5); drop(x, y, z, dx * v * back + rnd(-1.5, 1.5) * s, dy * v + rnd(-.4, 2.6) * s, dz * v * back + rnd(-1.5, 1.5) * s, rnd(.0018, .0062) * (i % 8 === 0 ? 1.9 : 1), i % 3 === 0); }
  mist(x, y, z, dx, dz, k); for (let i = 0; i < 1 + k * 1.6; i++) wallStain(x, y, z, dx + rnd(-.45, .45), dy + rnd(-.45, .25), dz + rnd(-.45, .45), 2.6, rnd(.3, .6) * (.7 + k * .3)); floorStain(x + dx * rnd(.1, .7), z + dz * rnd(.1, .7), rnd(.45, .8) * (.6 + k * .4));
}
function flesh(x, y, z, dx, dy, dz, n, bone = 0, big = 1) {
  for (let i = 0; i < n + bone; i++) { const b = i >= n, v = rnd(.7, 3.6), s = b ? rnd(.007, .02) : rnd(.012, .036) * big; toss(b ? Gore.bone : Gore.meat, x + rnd(-.05, .05), y + rnd(-.05, .05), z + rnd(-.05, .05), dx * v + rnd(-1.3, 1.3), dy * v + rnd(.6, 3), dz * v + rnd(-1.3, 1.3), s * rnd(.7, 1.5), s * rnd(.6, 1), s); }
}
// 붉은 안개
{
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 46; i++) { const a = rnd(6.28), d = rnd(34), r = rnd(8, 26), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const map = new THREE.CanvasTexture(c); Gore.mist = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#5c0806', transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return s; }); Gore.mist.at = 0;
}
function mist(x, y, z, dx, dz, k) { const s = Gore.mist[Gore.mist.at = (Gore.mist.at + 1) % 10]; s.visible = true; s.position.set(x, y, z); s.material.rotation = rnd(6.28); s.userData = { t: 0, vx: dx * 1.1, vz: dz * 1.1, k }; }

// ----- 상처: 맞은 자리의 살이 파이고 속살이 드러난다 -----
// 종류마다 한 번: 머리에 속한 정점을 표시하고, 떼어 낼 머리와 목·머리 가운데를 구한다
function anatomy(kind, mesh) {
  if (kind.body) return kind.body; const g = mesh.geometry, U = kind.unit, bones = mesh.skeleton.bones, isHead = bones.map(b => /HumanHead|HumanLEye/.test(b.name)), ji = g.attributes.skinIndex, jw = g.attributes.skinWeight, P = g.attributes.position, n = P.count, a = new Float32Array(n), mid = new THREE.Vector3(), v = new THREE.Vector3(); let c = 0;
  for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (isHead[ji.getComponent(i, k)]) w += jw.getComponent(i, k); a[i] = w; if (w > .5) { mid.add(v.fromBufferAttribute(P, i)); c++; } } mid.divideScalar(c || 1); g.setAttribute('aHead', new THREE.BufferAttribute(a, 1));
  const ix = g.index, keep = [], neck = new THREE.Vector3(); let nc = 0; for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], h = t.filter(k => a[k] > .5).length; if (h === 3) keep.push(...t); else if (h) for (const k of t) { neck.add(v.fromBufferAttribute(P, k)); nc++; } } neck.divideScalar(nc || 1);
  const head = new THREE.BufferGeometry(); for (const [k, q] of Object.entries(g.attributes)) if (!/skin/.test(k)) head.setAttribute(k, q); head.setIndex(keep); head.boundingSphere = new THREE.Sphere(mid.clone(), 30);
  const pick = [], step = Math.max(1, Math.floor(n / 700)); for (let i = 0; i < n; i += step) pick.push(i); for (let i = 0; i < n; i++) if (a[i] > .5 && i % step && i % 3 === 0) pick.push(i);
  return kind.body = { head, mid, neck, pick, a, headBone: bones.findIndex(b => /HumanHead_/.test(b.name)), U };
}
function wound(e, p, r, depth, head) {                      // p: 세계 좌표. 가장 가까운 정점을 찾아 상처를 새긴다
  const z = e.z3; if (!z) return; const B = anatomy(z.kind, z.mesh), P = z.mesh.geometry.attributes.position; let best = 1e9, at = -1; z.g.updateMatrixWorld(true);
  for (const i of B.pick) { if (head !== B.a[i] > .5) continue; z.mesh.getVertexPosition(i, gv).applyMatrix4(z.mesh.matrixWorld); const d = gv.distanceToSquared(p); if (d < best) { best = d; at = i; } } if (at < 0) return;
  const w = gv.fromBufferAttribute(P, at).clone(), c = head ? B.mid.clone() : new THREE.Vector3(0, w.y, B.mid.z * .3), n = c.sub(w).normalize(); w.multiplyScalar(B.U); e.wounds ??= []; const x = { p: [w.x, w.y, w.z, r], n: [n.x, n.y, n.z, depth] }; if (e.wounds.length < 6) e.wounds.push(x); else e.wounds[Math.floor(rnd(6))] = x; dressWounds(e);
}
function dressWounds(e) { const u = e.z3.mesh.material.userData.u; for (let i = 0; i < 6; i++) { const w = e.wounds?.[i]; u.uWound.value[i].set(...(w?.p ?? [0, 0, 0, 0])); u.uCave.value[i].set(...(w?.n ?? [0, 0, 0, 0])); } u.uOff.value = e.headless ? 1 : 0; const B = anatomy(e.z3.kind, e.z3.mesh); u.uNeck.value.copy(B.neck); }
// 머리가 떨어져 나간다
function behead(e, kx, ky, kz) {
  const z = e.z3; if (!z || e.headless) return false; const B = anatomy(z.kind, z.mesh), sk = z.mesh.skeleton; z.g.updateMatrixWorld(true); const M4 = new THREE.Matrix4().multiplyMatrices(sk.bones[B.headBone].matrixWorld, sk.boneInverses[B.headBone]).multiply(z.mesh.bindMatrix);
  const mat = z.mesh.material.clone(); mat.side = THREE.DoubleSide; const src = z.mesh.material.userData.u, u = {}; for (const [k, v] of Object.entries(src)) u[k] = { value: Array.isArray(v.value) ? v.value.map(q => q.clone()) : v.value?.clone?.() ?? v.value }; mat.userData = { u }; mat.onBeforeCompile = z.mesh.material.onBeforeCompile; mat.customProgramCacheKey = z.mesh.material.customProgramCacheKey; bindZed(mat, u);
  const g = new THREE.Group(), m = new THREE.Mesh(B.head, mat), s = new THREE.Vector3(), q = new THREE.Quaternion(), c = B.mid.clone().applyMatrix4(M4); M4.decompose(gv, q, s); m.scale.copy(s); m.position.copy(B.mid).multiply(s).negate(); m.castShadow = true; m.frustumCulled = false; g.add(m); g.position.copy(c); g.quaternion.copy(q); scene.add(g);
  if (Gore.heads.length > 7) { const o = Gore.heads.shift(); o.g.removeFromParent(); o.mat.dispose(); } Gore.heads.push({ g, mat, x: c.x, y: c.y, z: c.z, vx: kx, vy: ky, vz: kz, wx: kz * 3 + rnd(-4, 4), wy: rnd(-7, 7), wz: -kx * 3 + rnd(-4, 4), q: g.quaternion, hits: 0, life: 26, drip: 0 });
  e.headless = true; e.spurt = 1.9; dressWounds(e); return true;
}
function neckOf(e, o) { const z = e.z3; if (!z) return false; const B = anatomy(z.kind, z.mesh), b = z.mesh.skeleton.bones[B.headBone]; o.setFromMatrixPosition(b.matrixWorld); return true; }
// 떨어지는 탄창
function dropMag(src) { if (!src) return; src.updateWorldMatrix(true, true); const g = new THREE.Group(), o = src.clone(true); src.matrixWorld.decompose(gv, gq, gs); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.copy(gs).multiplyScalar(2); o.visible = true; o.traverse(k => { k.frustumCulled = false; }); g.position.copy(gv); g.quaternion.copy(gq); g.add(o); scene.add(g); Gore.heads.push({ g, mag: true, x: gv.x, y: gv.y, z: gv.z, vx: player.vx * .6 + rnd(-.3, .3), vy: -.6, vz: player.vz * .6 + rnd(-.3, .3), wx: rnd(-5, 5), wy: rnd(-3, 3), wz: rnd(-5, 5), q: g.quaternion, hits: 0, life: 14 }); }

function clearGore() { for (const m of [Gore.drops, Gore.stains, ...Gore.solids]) { for (let i = 0; i < m.list.length; i++) { m.list[i] = { life: 0 }; m.setMatrixAt(i, gHID); } m.instanceMatrix.needsUpdate = true; } for (const h of Gore.heads) { h.g.removeFromParent(); h.mat?.dispose(); } Gore.heads = []; }
function drawGore(dt) {
  if (dt <= 0) return; const D = Gore.drops; let on = false;
  D.list.forEach((d, i) => { if (d.life <= 0) return; on = true; d.life -= dt; d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < floorY(d.x, d.z)) { d.life = 0; if (d.stain) floorStain(d.x, d.z, .03 + d.r * rnd(10, 26)); } if (d.life <= 0) return D.setMatrixAt(i, gHID); const v = Math.hypot(d.vx, d.vy, d.vz); D.setMatrixAt(i, gm.compose(gv.set(d.x, d.y, d.z), gq.setFromUnitVectors(gUP, gw.set(d.vx / v, d.vy / v, d.vz / v)), gs.set(d.r, d.r * (1 + v * .8), d.r))); }); if (on) D.instanceMatrix.needsUpdate = true;
  const S = Gore.stains; let grew = false; S.list.forEach((s, i) => { if (!s.on) return; grew = true; s.t += dt; const k = Math.min(1, s.t / s.grow), z = s.size * (.15 + .85 * (1 - (1 - k) ** 2)); if (k >= 1) s.on = false; S.setMatrixAt(i, gm.compose(gv.set(s.x, s.y, s.z), s.q, gs.setScalar(z))); }); if (grew) S.instanceMatrix.needsUpdate = true;
  for (const m of Gore.solids) { let any = false; m.list.forEach((d, i) => {
    if (d.life <= 0) return; d.life -= dt; if (d.rest && d.life > 1) return; any = true; if (d.life <= 0) return m.setMatrixAt(i, gHID); const h = fall(d, dt, m.o.wet ? d.sy * m.o.r : m.o.r, m.o.bounce);
    if (h && m.o.wet) { if (h === 1) { floorStain(d.x, d.z, d.sx * rnd(6, 11)); if (d.sx > .024) Sound.wet({ x: d.x, z: d.z }, .16); } } else if (h && d.hits < 4) Sound.ting({ x: d.x, z: d.z }, m.o.ring, .1 / d.hits);
    if (m.o.wet && !d.hits && (d.drip -= dt) < 0) { d.drip = .05; drop(d.x, d.y, d.z, d.vx * .4, d.vy * .4, d.vz * .4, .0035, false); }
    const k = Math.min(1, d.life); m.setMatrixAt(i, gm.compose(gv.set(d.x, d.y, d.z), d.q, gs.set((d.sx ?? 1) * k, (d.sy ?? 1) * k, (d.sz ?? 1) * k))); }); if (any) m.instanceMatrix.needsUpdate = true; }
  Gore.heads = Gore.heads.filter(h => {
    h.life -= dt; if (h.life <= 0) { h.g.removeFromParent(); h.mat?.dispose(); return false; } const hit = fall(h, dt, h.mag ? .016 : .1, h.mag ? .25 : .34); h.g.position.set(h.x, h.y - Math.max(0, 1.5 - h.life) * .16, h.z); if (h.mag) { if (hit && h.hits < 4) Sound.ting(h, 1500, .3 / h.hits); return true; }
    if (hit && h.hits < 6) { floorStain(h.x, h.z, rnd(.3, .6) / Math.sqrt(h.hits)); Sound.thud(h, false); if (hit === 1) { Sound.wet(h, .4); for (let i = 0; i < 8; i++) drop(h.x, h.y, h.z, rnd(-1.6, 1.6), rnd(.4, 1.8), rnd(-1.6, 1.6), rnd(.003, .007), true); } }
    if (!h.rest && (h.drip -= dt) < 0) { h.drip = .025; drop(h.x, h.y - .05, h.z, h.vx * .5 + rnd(-.5, .5), h.vy * .4, h.vz * .5 + rnd(-.5, .5), rnd(.003, .007), true); if (h.y < .3) floorStain(h.x, h.z, rnd(.07, .15)); } return true;
  });
  for (const s of Gore.mist) { if (!s.visible) continue; const u = s.userData, k = (u.t += dt) / .42; s.visible = k < 1; s.position.x += u.vx * dt; s.position.z += u.vz * dt; s.position.y -= dt * .25; s.scale.setScalar((.22 + k * .55) * (.7 + u.k * .4)); s.material.opacity = .85 * (1 - k) ** 1.5; }
  for (const e of zombies) {
    if (e.spurt > 0 && neckOf(e, gw)) { e.spurt -= dt; const beat = .35 + Math.max(0, Math.sin(e.spurt * 17)) * .9, x = gw.x, y = gw.y, z = gw.z; if ((e.jet = (e.jet ?? 0) + dt * 210) > 1) { for (; e.jet > 1; e.jet--) drop(x + rnd(-.02, .02), y, z + rnd(-.02, .02), rnd(-.5, .5) + e.kx * .15, rnd(1.2, 3.1) * beat * Math.min(1, e.spurt + .3), rnd(-.5, .5) + e.kz * .15, rnd(.003, .008), Math.random() < .3); } }
    if (e.dead > .85 && !e.pool) { e.pool = 1; if (e.headless ? neckOf(e, gw) : zedHead(e, gw)) floorStain(gw.x, gw.z, e.headless ? 1.7 : 1.2, { cell: 2, grow: 3.5 }); }
  }
}
