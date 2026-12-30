'use strict';
// 실사 재질·하늘·소품을 불러와 코드로 그린 것을 바꾼다. 못 불러오면(파일로 바로 연 경우 등) 원래 그림이 남는다.
const Assets = { sky: false, props: {} };
{
  const tl = new THREE.TextureLoader(), get = (name, color) => new Promise((ok, no) => tl.load(`assets/${name}.webp`, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = isTouch ? 4 : 8; if (color) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, no));
  // meters: 무늬 한 장의 실제 크기, tint: 게임 분위기에 맞춘 색
  const photo = async (mat, name, meters, tint, bump = 1) => {
    const [map, n, r] = await Promise.all([get(name, true), get(name + '-n'), get(name + '-r')]), k = mat.userData.m / meters; for (const t of [map, n, r]) t.repeat.set(k, k);
    r.channel = 0; Object.assign(mat, { map, normalMap: n, roughnessMap: r, aoMap: r, bumpMap: null, roughness: 1, aoMapIntensity: .5 }); mat.normalScale.setScalar(bump); mat.color.set(tint); mat.needsUpdate = true; return map;
  };
  // 건물 벽: 콘크리트 사진 위에 창문을 그린다
  const facade = img => {
    const N = 1536, U = N / 3, draw = rough => paint(N, N, (g, w, h) => {
      if (rough) { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); } else { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) g.drawImage(img, x * w / 2, y * h / 2, w / 2, h / 2); g.fillStyle = '#5a504a55'; g.fillRect(0, 0, w, h); }
      let seed = 7; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const X = c * U + 96, Y = r * U + 110, W = 320, H = 250, on = rand() < .22, broken = rand() < .3, blind = rand();
        if (rough) { g.fillStyle = '#303030'; g.fillRect(X, Y, W, H); continue; }
        const drip = g.createLinearGradient(0, Y + H, 0, Y + H + 170); drip.addColorStop(0, '#1a1410b0'); drip.addColorStop(1, '#1a141000'); g.fillStyle = drip; for (let i = 0; i < 7; i++) g.fillRect(X + rand() * W, Y + H + 14, 5 + rand() * 24, 60 + rand() * 110);
        g.fillStyle = '#2b2826'; g.fillRect(X - 14, Y - 14, W + 28, H + 28); const q = g.createLinearGradient(X, Y, X + W * .4, Y + H); if (on) { q.addColorStop(0, '#e0a555'); q.addColorStop(1, '#8a5524'); } else { q.addColorStop(0, '#4a5058'); q.addColorStop(.45, '#20262d'); q.addColorStop(1, '#0d1013'); } g.fillStyle = q; g.fillRect(X, Y, W, H);
        if (blind < .55) { g.fillStyle = on ? '#c9a06a' : '#6b665d'; const d = H * (.2 + blind); for (let y = 0; y < d; y += 13) g.fillRect(X, Y + y, W, 9); }
        if (broken) { g.fillStyle = '#050505'; g.beginPath(); const x = X + 60 + rand() * 180, y = Y + 70 + rand() * 100; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28, l = i % 2 ? 22 : 40 + rand() * 45; g.lineTo(clamp(x + Math.cos(a) * l, X, X + W), clamp(y + Math.sin(a) * l, Y, Y + H)); } g.fill(); }
        g.fillStyle = '#4d4a46'; g.fillRect(X + W / 2 - 7, Y, 14, H); g.fillStyle = '#8f887c'; g.fillRect(X - 22, Y + H + 10, W + 44, 16); g.fillStyle = '#0007'; g.fillRect(X - 22, Y + H + 26, W + 44, 8); g.fillStyle = '#0006'; g.fillRect(X, Y, W, 16);
        if (rand() < .4) { const ax = X + W - 90, ay = Y + H - 6; g.fillStyle = '#b5b1a6'; g.fillRect(ax, ay, 118, 82); g.fillStyle = '#3a3a38'; g.beginPath(); g.arc(ax + 48, ay + 41, 31, 0, 6.3); g.fill(); g.strokeStyle = '#b5b1a6'; g.lineWidth = 3; for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(ax + 48, ay + 41, i * 8, 0, 6.3); g.stroke(); } }
      }
    }, 9);
    const map = draw(false), r = draw(true); r.colorSpace = THREE.NoColorSpace; Object.assign(M.facade, { map, bumpMap: map, roughnessMap: r, roughness: 1 }); M.facade.color.set('#ffffff'); M.facade.needsUpdate = true;
    for (const m of World.facades) { Object.assign(m, { map, bumpMap: map, roughnessMap: r, roughness: 1 }); m.color.setRGB(...m.userData.tint); m.needsUpdate = true; }
  };
  const glb = n => new THREE.GLTFLoader().loadAsync(`assets/${n}.glb`);
  const jobs = [
    photo(M.asphalt, 'asphalt', 3.2, '#e6e0da', 1.2), photo(M.brick, 'brick', 2.4, '#fff1e6', 1.2).then(() => { const g = World.greyBrick; for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap']) g[k] = M.brick[k]; Object.assign(g, { bumpMap: null, roughness: 1 }); g.needsUpdate = true; }), photo(M.plaster, 'plaster', 2.6, '#c9c4b8', .9), photo(M.concrete, 'concrete', 3, '#b9b7b4').then(t => facade(t.image)),
    get('sky', true).then(src => {
      // 지평선 아래(사진 속 바다와 난간)는 먼지 낀 색으로 덮는다
      const t = paint(2048, 1024, (g, w, h) => { g.drawImage(src.image, 0, 0, w, h); const q = g.createLinearGradient(0, h * .47, 0, h * .53); q.addColorStop(0, '#6b545000'); q.addColorStop(1, '#6b5450'); g.fillStyle = q; g.fillRect(0, h * .47, w, h * .53); }); t.wrapS = THREE.RepeatWrapping; src.dispose();
      const m = Light.sky.material; m.map = t; m.needsUpdate = true; Light.sky.rotation.y = 2.93; Assets.sky = true;
      const p = new THREE.PMREMGenerator(renderer), e = t.clone(); e.mapping = THREE.EquirectangularReflectionMapping; scene.environment = p.fromEquirectangular(e).texture; scene.environmentRotation.y = 2.93; p.dispose();   // 유리·금속·젖은 길에 노을이 비친다
    }),
    new THREE.GLTFLoader().loadAsync('assets/props.glb').then(g => {
      for (const n of [...g.scene.children]) { Assets.props[n.name.replace('prop_', '')] = n; n.traverse(o => { o.castShadow = o.receiveShadow = true; }); }
      placeProps(Assets.props);
    }),
    glb('things').then(g => { const T = {}; for (const n of g.scene.children) T[n.name.replace('thing_', '')] = n; placeThings(T); }), glb('mansik').then(setMansik), glb('gun').then(setGun),
    fetch('assets/voice.mp3').then(r => { if (!r.ok) throw Error('voice'); return r.arrayBuffer(); }).then(b => { Sound.raw = b; if (Sound.ctx) Sound.unlock(); }),
    get('fridge', true).then(t => { World.fridgeM.map = t; World.fridgeM.color.set('#b9c4c9'); World.fridgeM.needsUpdate = true; }),
    Promise.allSettled([glb('zombie'), glb('zombie-woman'), glb('zombie-cop')]).then(r => { const o = [{ share: 5, tall: 1.76 }, { share: 3.4, tall: 1.66, skin: 1.25 }, { share: 1.2, tall: 1.82, skin: 1.3 }]; r.forEach((x, i) => { o[i].gltf = x.value; if (!x.value) console.warn('좀비 자료를 불러오지 못했습니다', i); }); if (!r[0].value) throw r[0].reason; setZed(o.filter(x => x.gltf)); }),
  ];
  Assets.ready = Promise.allSettled(jobs).then(r => { for (const x of r) if (x.status === 'rejected') console.warn('자료를 불러오지 못했습니다', x.reason?.message ?? x.reason); });
}
function placeProps(P) {
  const root = new THREE.Group(); scene.add(root); const put = (name, x, y, z, ry = 0, s = 1) => { const o = P[name].clone(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); root.add(o); return o; };
  for (const b of World.bags) { b.visible = false; put('trashbag', b.position.x, b.position.y - .27, b.position.z, b.rotation.y * 1.7, rnd(.95, 1.25)); }
  for (const c of World.cars) if (c.userData.cover) { c.visible = false; put('covered_car', c.position.x, 0, c.position.z, c.rotation.y + Math.PI / 2); }
  for (const [x, z, r] of [[12.75, -11.2, .4], [16.05, -8.4, 2], [5, -31, 1], [21.4, -46.9, 0]]) put('metal_trash_can', x, .03, z, r);
  for (const [x, z, r] of [[12.55, -21.5, Math.PI / 2], [3.3, -47.1, 0], [27, -30.6, Math.PI]]) put('utility_box_01', x, .05, z, r);
  for (const [x, y, z, r] of [[15.95, .2, -3.2, .3], [15.8, .2, -3.9, 1.2], [15.9, .56, -3.5, .7], [9.2, .23, -31, 2]]) put('cardboard_box_01', x, y, z, r, 1.1);
  bake(root);
}
function placeThings(T) {
  const root = new THREE.Group(); scene.add(root);
  const put = (name, x, y, z, ry, tint, s) => { const o = T[name].clone(true), h = new THREE.Group(); h.add(o); h.position.set(x, y, z); h.rotation.y = ry; if (s) h.scale.set(...s); let m; o.traverse(k => { if (k.isMesh) { k.castShadow = k.receiveShadow = true; if (tint) { m ??= k.material.clone(); m.color.setRGB(...tint); k.material = m; } } }); root.add(h); return h; };
  let n = 0; for (const c of World.cars) {
    if (c.userData.cover) continue; const police = c.userData.police; for (const k of c.children) k.visible = !!police?.includes(k);
    if (police) { put('car', c.position.x, 0, c.position.z, c.rotation.y, [1.9, 1.85, 1.75]); for (const k of police) if (k.position.y > 1) k.position.y = 1.4; else k.position.z = Math.sign(k.position.z) * .865; }
    else if (n++ === 0) put('wreck', c.position.x, .12, c.position.z, c.rotation.y); else put('car', c.position.x, 0, c.position.z, c.rotation.y, [.75, .95, 1.35]);
  }
  World.buses.forEach((b, i) => { b.visible = false; put('bus', b.position.x, 0, b.position.z, b.rotation.y, [[.62, .66, .6], [.5, .6, .8], [.72, .7, .64], [.8, .66, .52]][i]); });
  World.goods.visible = false; World.shelves.forEach((r, i) => { for (const o of r.old) o.visible = false; const L = r.z1 - r.z0; for (const s of [-1, 1]) { const chips = (i + (s > 0)) % 2, k = chips ? 2 : 3, w = L / k; for (let j = 0; j < k; j++) put(chips ? 'chips' : 'drinks', r.cx + s * (chips ? .27 : .22), .16, r.z0 + w * (j + .5), s * Math.PI / 2, null, [w / (chips ? 2.73 : 1.81), chips ? 1.02 : 1.08, chips ? .85 : 1]); } });
  bake(root);
}
