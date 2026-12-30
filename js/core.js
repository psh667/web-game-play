'use strict';
// 공용 도구, 렌더러, 소리, 입력
const $ = id => document.getElementById(id);
const { clamp, damp, lerp } = THREE.MathUtils;
const params = new URLSearchParams(location.hash.slice(1));
const isTouch = params.has('touch') || matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', isTouch);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const angleTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const saved = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('taehyun:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('taehyun:' + k, JSON.stringify(v)); } catch {} },
};

// ----- 렌더러 -----
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
catch (e) {
  $('title').innerHTML = '<div><h2>3D 화면을 열 수 없습니다</h2><p>이 게임은 WebGL이 필요합니다. 브라우저 설정에서 하드웨어 가속을 켜 주세요.</p></div>';
  throw e;
}
let maxRatio = isTouch ? 1.25 : 1.75;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const canvas = renderer.domElement;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#000');
scene.fog = new THREE.FogExp2('#c98d62', 0.02);
const camera = new THREE.PerspectiveCamera(72, 1, 0.04, 1000);
camera.rotation.order = 'YXZ';
scene.add(camera);
const composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: isTouch ? 0 : 4 }));
composer.addPass(new THREE.RenderPass(scene, camera));
composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.6, 1.0));
composer.addPass(new THREE.OutputPass());
function resized() {
  const r = Math.min(devicePixelRatio, maxRatio);
  camera.aspect = innerWidth / innerHeight;
  // 세로 화면은 좌우가 너무 좁아지지 않게 위아래 시야를 넓힌다
  camera.fov = camera.aspect < 1 ? clamp(2 * Math.atan(Math.tan(0.5) / camera.aspect) * 180 / Math.PI, 72, 92) : camera.aspect > 1.9 ? 64 : 72;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(r); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resized);
// 아이폰은 돌린 직후 옛 크기를 알려 주므로 잠시 뒤 한 번 더 맞춘다
addEventListener('orientationchange', () => { clearInput(); setTimeout(resized, 300); });
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
function fullScreen() {
  if (!isTouch || document.fullscreenElement) return;
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); } catch {}
}

// ----- 소리: 모두 합성 -----
const Sound = {
  ctx: null, out: null, buf: null, muted: saved.get('muted', false), ear: { x: 0, z: 0, yaw: 0 },
  unlock() {
    try {
      if (!this.ctx) {
        const c = this.ctx = new AudioContext();
        this.out = c.createDynamicsCompressor(); this.out.connect(c.destination);
        this.buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const d = this.buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.raw) { const r = this.raw; this.raw = null; this.ctx.decodeAudioData(r, b => { this.voice = b; }, () => {}); }
    } catch {}
  },
  // 소리마다 크기 변화와, 위치가 있으면 좌우 방향·거리를 준다
  chain(sec, vol, at, attack = 0) {
    const c = this.ctx, g = c.createGain(), t = c.currentTime; let pan = 0;
    if (at) {
      const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz);
      vol *= 1 / (1 + d * 0.16 + d * d * 0.012);
      pan = clamp((dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / (d + 1), -0.9, 0.9);
    }
    g.gain.setValueAtTime(attack ? 0.0001 : Math.max(vol, 0.0001), t);
    if (attack) g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.out);
    return g;
  },
  get ready() { return !this.muted && this.ctx?.state === 'running'; },
  tone(f, sec, type = 'sine', to = f, vol = 0.1, at, attack = 0, cut = 0) {
    if (!this.ready) return;
    const c = this.ctx, o = c.createOscillator(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + sec);
    let n = o;
    if (cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; l.Q.value = 4; n = o.connect(l); }
    n.connect(this.chain(sec, vol, at, attack)); o.start(t); o.stop(t + sec);
  },
  noise(sec, vol, cut, at, type = 'lowpass', attack = 0) {
    if (!this.ready) return;
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime;
    s.buffer = this.buf; f.type = type; f.frequency.value = cut;
    s.connect(f).connect(this.chain(sec, vol, at, attack)); s.start(t, Math.random() * 0.3); s.stop(t + sec);
  },
  groan(at, angry) { const f = rnd(65, 105); this.tone(f, angry ? 0.7 : 1.3, 'sawtooth', f * (angry ? 1.5 : 0.7), angry ? 0.3 : 0.18, at, 0.12, angry ? 900 : 520); this.noise(angry ? 0.6 : 1, 0.07, 700, at, 'bandpass', 0.15); },
  step(run) { this.noise(0.09, run ? 0.09 : 0.05, rnd(350, 600)); },
  shot() { this.noise(0.28, 0.55, 2600); this.noise(0.05, 0.5, 9000); this.tone(170, 0.16, 'square', 45, 0.25); },
  swing() { this.noise(0.2, 0.13, 900, null, 'bandpass', 0.06); },
  crack(at, kill) { this.noise(.05, .75, 3800, at, 'bandpass'); this.noise(.16, .7, 900, at); this.tone(190, .09, 'square', 70, .3, at, 0, 1400); this.tone(82, kill ? .3 : .2, 'sine', 34, .8, at); if (kill) this.noise(.22, .4, 480, at, 'lowpass', .03); },
  wet(at, vol = .4) { this.noise(.16, vol, rnd(500, 900), at, 'lowpass', .012); this.noise(.24, vol * .7, rnd(1300, 2100), at, 'bandpass', .05); this.tone(rnd(120, 170), .13, 'sine', 45, vol * .6, at); },
  crunch(at) { for (let i = 0; i < 5; i++) setTimeout(() => { this.noise(.035, .6 - i * .08, rnd(1700, 4200), at, 'bandpass'); this.tone(rnd(240, 420), .03, 'square', 90, .12, at, 0, 2200); }, i * rnd(12, 24)); this.noise(.2, .5, 620, at); },
  ting(at, f = 5200, vol = .1) { this.tone(f * rnd(.94, 1.06), .09, 'sine', f * .98, vol, at); this.tone(f * 1.51, .05, 'sine', f * 1.5, vol * .5, at); this.noise(.02, vol, 6000, at, 'highpass'); },
  mech(kind) {                                               // 권총 쇳소리: 멈치, 탄창 빠짐, 끼움, 손바닥으로 침, 슬라이드 당김과 놓음
    const k = { latch: [[.025, .22, 3200, 1500]], out: [[.09, .2, 1500, 0], [.03, .2, 2600, 700]], in: [[.05, .3, 1300, 420], [.03, .35, 3000, 900]], slap: [[.06, .5, 900, 210], [.03, .3, 3400, 1300]], back: [[.09, .3, 2300, 0], [.03, .34, 3600, 1100]], front: [[.04, .55, 2700, 650], [.05, .4, 1300, 240]] }[kind];
    k.forEach(([t, v, f, g], i) => setTimeout(() => { this.noise(t, v, f, null, 'bandpass'); if (g) this.tone(g, .04, 'square', g * .7, v * .25, null, 0, 3200); }, i * 34));
  },
  // 정우의 목소리: assets/voice.mp3 한 파일을 [시작, 길이]로 나눠 쓴다
  cuts: [[0, .52], [.6, .54], [1.22, .56], [1.864, .57], [2.518, .64], [3.244, .7], [4.024, .87], [4.974, .78], [5.834, 1.56], [7.474, 1.53], [9.084, 1.83]], raw: null, voice: null, saidAt: -9, last: -1,
  cry(level) {                                               // 0: 윽, 1: 크게 다쳤을 때 비명, 2: 쓰러질 때
    if (!this.ready) return; const c = this.ctx, t = c.currentTime; if (level < 2 && t - this.saidAt < .4) return; this.saidAt = t;
    if (!this.voice) { const f = rnd(190, 240); this.tone(f, .1, 'sawtooth', f * 1.35, .2, null, .02, 1100); this.tone(f * 1.3, level ? .6 : .3, 'sawtooth', f * .6, .28, null, .03, 900); return; }
    const pool = [[0, 1, 2, 3, 4, 5], [6, 7, 8], [9, 10]][level].filter(i => i !== this.last), i = this.last = pool[Math.floor(Math.random() * pool.length)], [at, len] = this.cuts[i], s = c.createBufferSource(), g = c.createGain(); s.buffer = this.voice; s.playbackRate.value = rnd(.94, 1.03); g.gain.value = level ? .95 : .85;
    if (this.nowCry) try { this.nowCry.stop(t + .03); } catch {} this.nowCry = s; s.connect(g).connect(this.out); s.start(t, at + .03, len);
  },
  thud(at, hard) { this.noise(0.13, 0.5, hard ? 1200 : 600, at); this.tone(hard ? 150 : 100, 0.13, 'sine', 50, 0.5, at); },
  click(f = 1800) { this.noise(0.03, 0.2, f, null, 'highpass'); },
  door(at) { this.noise(0.5, 0.12, 1400, at, 'bandpass', 0.1); this.tone(210, 0.6, 'sawtooth', 320, 0.03, at, 0.1, 900); },
  pickup() { this.tone(420, 0.09, 'triangle', 620, 0.12); this.noise(0.08, 0.12, 3000); },
};
function toggleMute() { Sound.muted = !Sound.muted; saved.set('muted', Sound.muted); muteLabel(); }
function muteLabel() { for (const b of document.querySelectorAll('.mute')) b.textContent = Sound.muted ? '소리 켜기' : '소리 끄기'; }
muteLabel();

// ----- 입력 -----
const held = new Set(), taps = new Set();
const Input = { lookX: 0, lookY: 0, fire: false, tapFire: 0, moveX: 0, moveY: 0, sens: saved.get('sens', 1), locked: false, lockFailed: false };
const took = code => taps.delete(code);
let onCommand = () => {}, isPlaying = () => false;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(Arrow|Space|Slash|Tab)/.test(e.code)) e.preventDefault();
  if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
  if (e.repeat) return;
  Sound.unlock(); held.add(e.code); if (isPlaying()) taps.add(e.code);
  if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
  onCommand(e.code);
});
addEventListener('keyup', e => held.delete(e.code));
addEventListener('contextmenu', e => e.preventDefault());
function lockMouse() {
  if (isTouch || document.pointerLockElement) return;
  try { canvas.requestPointerLock()?.catch?.(() => { Input.lockFailed = true; }); } catch { Input.lockFailed = true; }
}
function unlockMouse() { if (document.pointerLockElement) document.exitPointerLock(); }
addEventListener('mousemove', e => {
  if (!isPlaying() || isTouch || (!Input.locked && !Input.lockFailed)) return;
  Input.lookX += clamp(e.movementX, -200, 200) * 0.0021; Input.lookY += clamp(e.movementY, -200, 200) * 0.0021;
});
const fingers = { move: null, look: null }, touches = new Map();  // touches: 오른쪽 화면에 닿은 손가락. 끌지 않고 바로 떼면 발사
canvas.addEventListener('pointerdown', e => {
  Sound.unlock();
  if (e.pointerType !== 'touch') { if (isPlaying()) { if (e.button === 0 && (Input.locked || Input.lockFailed)) Input.fire = true; lockMouse(); } onCommand('tap'); return; }
  if (!isPlaying()) { onCommand('tap'); return; }
  const used = onCommand('tap');                             // 대사를 넘긴 손가락은 쏘지 않는다
  const f = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY };
  if (e.clientX < innerWidth * 0.48) { if (!fingers.move) fingers.move = f; } else { if (!used) touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp }); if (!fingers.look) fingers.look = f; }
  drawStick();
});
addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') return;
  const q = touches.get(e.pointerId);
  if (q) { if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < 9) return; touches.delete(e.pointerId); }  // 톡 누를 때 조준이 흔들리지 않게
  if (fingers.move?.id === e.pointerId) {
    const f = fingers.move, dx = e.clientX - f.ox, dy = e.clientY - f.oy, d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 48);
    if (d > 64) { f.ox += dx / d * (d - 64); f.oy += dy / d * (d - 64); }  // 조이스틱이 손가락을 따라온다
    Input.moveX = dx / d * m; Input.moveY = dy / d * m; drawStick();
  } else if (fingers.look?.id === e.pointerId) {
    const f = fingers.look; Input.lookX += (e.clientX - f.x) * 0.0055 * clamp(700 / innerWidth, 1, 1.5); Input.lookY += (e.clientY - f.y) * 0.0045; f.x = e.clientX; f.y = e.clientY;
  }
});
function lift(e) {
  if (e.pointerType !== 'touch') { if (e.button === 0) Input.fire = false; return; }
  if (fingers.move?.id === e.pointerId) { fingers.move = null; Input.moveX = Input.moveY = 0; drawStick(); }
  if (fingers.look?.id === e.pointerId) fingers.look = null;
  const q = touches.get(e.pointerId); touches.delete(e.pointerId);
  if (q && e.type === 'pointerup' && isPlaying() && e.timeStamp - q.t < 300) Input.tapFire = 0.25;
}
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
function drawStick() {
  const f = fingers.move, s = $('stick');
  s.style.left = f ? f.ox + 'px' : 'calc(var(--b) * 1.5 + env(safe-area-inset-left))'; s.style.top = f ? f.oy + 'px' : 'calc(100% - var(--low) - var(--b) * 1.1)'; s.style.opacity = f ? 1 : 0.5;
  s.firstElementChild.style.transform = `translate(${Input.moveX * 46}px, ${Input.moveY * 46}px)`;
}
drawStick();
for (const b of document.querySelectorAll('[data-tap]')) b.addEventListener('pointerdown', e => { e.preventDefault(); Sound.unlock(); taps.add(b.dataset.tap); });
if (isTouch) $('prompt').addEventListener('pointerdown', e => { e.preventDefault(); taps.add('KeyE'); });
for (const b of document.querySelectorAll('[data-code]')) b.addEventListener('click', () => { Sound.unlock(); b.blur(); onCommand(b.dataset.code); });
addEventListener('wheel', () => { if (isPlaying()) taps.add('KeyX'); }, { passive: true });
function clearInput() { held.clear(); taps.clear(); touches.clear(); fingers.move = fingers.look = null; Object.assign(Input, { lookX: 0, lookY: 0, fire: false, tapFire: 0, moveX: 0, moveY: 0 }); drawStick(); }
$('sens').value = Input.sens;
$('sens').addEventListener('input', e => { Input.sens = Number(e.target.value); saved.set('sens', Input.sens); });
