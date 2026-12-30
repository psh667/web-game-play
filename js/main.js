'use strict';
// 1장 "늦잠"의 규칙과 진행
const LINE = -48.1;                                          // 성심당 셔터가 내려오는 줄
const HOLD = 120;                                            // 버텨야 하는 시간(초)
const STEPS = ['room', 'hall', 'alley', 'street', 'armed', 'store', 'defend', 'tv'];
const player = { x: 0, z: 0, y: 1.62, yaw: 0, pitch: 0, hp: 100, weapon: null, has: {}, mag: 12, ammo: 48, cool: 0, reload: 0, shoveCd: 0, speed: 0, bob: 0, vx: 0, vz: 0, lookDX: 0, lookDY: 0, sinceHit: 9, recoil: 0, lastSwing: -9 };
const stats = { kills: 0, heads: 0, shots: 0, hits: 0, time: 0, deaths: 0 };
let state = 'title', step = 'room', checkpoint = 'room', time = 0, shake = 0, hurt = 0, fade = 0, fadeTo = 0, hitDir = null, hitMark = 0, spread = 0;
let goal = null, talkQ = [], talkT = 0, talkHold = false, talkDone = null, talkLook = null, taken = {}, shut = 0, spawnT = 0, spawned = 0, timers = [], tvOn = false, ease = 0, stuck = false, ammoCd = 0, dropT = -1;
isPlaying = () => state === 'play';
const after = (sec, fn) => timers.push({ t: sec, fn });

// ----- 화면 -----
function show(next) {
  state = next; for (const id of ['title', 'paused', 'dead', 'clear', 'help']) $(id).classList.toggle('show', id === next);
  document.body.classList.toggle('play', next === 'play' || next === 'paused'); clearInput();
  if (next === 'play') { lockMouse(); fullScreen(); } else unlockMouse();
  if (next === 'title') { $('continue').hidden = saved.get('cp', 'room') === 'room'; $('talk').classList.remove('show'); }
}
onCommand = code => {
  if (code === 'tap') { if (state === 'play' && talkHold) { nextLine(); return true; } return; }
  if (code === 'KeyM') return toggleMute();
  const back = code === 'Escape' || code === 'KeyP';
  if (state === 'title') { if (code === 'continue') begin(saved.get('cp', 'room')); else if (code === 'Enter') { resetStats(); begin('room'); } else if (code === 'KeyH') show('help'); }
  else if (state === 'help') { if (back) show('title'); }
  else if (state === 'play') { if (back) show('paused'); else if (talkHold && ['KeyE', 'Space', 'Enter'].includes(code)) { taps.clear(); nextLine(); } }
  else if (state === 'paused') { if (back || code === 'Enter') show('play'); else if (code === 'retry') begin(checkpoint); else if (code === 'KeyQ') show('title'); }
  else if (state === 'dead') { if (code === 'Enter') begin(checkpoint); else if (code === 'KeyQ') show('title'); }
  else if (state === 'clear') { if (code === 'Enter') { resetStats(); begin('room'); } else if (code === 'KeyQ') show('title'); }
};
let lockLost = 0;
document.addEventListener('pointerlockchange', () => { Input.locked = !!document.pointerLockElement; if (Input.locked) Input.lockFailed = false; else if (state === 'play' && !isTouch) { lockLost = performance.now(); show('paused'); } });
document.addEventListener('pointerlockerror', () => { Input.lockFailed = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') show('paused'); });
addEventListener('blur', () => { clearInput(); if (state === 'play') show('paused'); });
const resetStats = () => { ease = 0; Object.assign(stats, { kills: 0, heads: 0, shots: 0, hits: 0, time: 0, deaths: 0 }); };
function toast(text) { $('toast').textContent = text; $('toast').style.opacity = 1; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').style.opacity = 0, 1600); }

// ----- 대사: hold 면 멈추고 넘기며, 아니면 움직이면서 듣는다 -----
function say(lines, { hold = false, done = null, look = null } = {}) { talkQ = lines.slice(); talkHold = hold; talkDone = done; talkLook = look; Input.fire = false; nextLine(true); }
function nextLine(first) {
  if (!first && talkT < .15) return;
  const l = talkQ.shift();
  if (!l) { $('talk').classList.remove('show'); const d = talkDone; talkHold = false; talkDone = null; talkLook = null; talkT = 0; Mansik.talk = 0; talkNow = null; taps.clear(); d?.(); return; }
  talkNow = l; talkT = 0; $('talk-name').textContent = l[0]; $('talk-text').textContent = ''; $('talk').classList.add('show'); $('talk').classList.toggle('hold', talkHold); $('talk-more').textContent = talkHold ? (isTouch ? '화면을 눌러 계속' : 'E 또는 클릭으로 계속') : ''; Mansik.talk = l[0] === '만식' ? 1 : 0;
}
let talkNow = null, talkShown = 0;
function runTalk(dt) {
  if (!talkNow) return; talkT += dt; const n = Math.min(talkNow[1].length, Math.floor(talkT * 38)); if (n !== talkShown) { talkShown = n; $('talk-text').textContent = talkNow[1].slice(0, n); if (n % 3 === 0 && n < talkNow[1].length) Sound.tone(talkNow[0] === '만식' ? 150 : talkNow[0] === '정우' ? 210 : 180, .04, 'triangle', 140, .03); } if (n >= talkNow[1].length) Mansik.talk = 0;
  if (!talkHold && talkT > 1.5 + talkNow[1].length * .085) nextLine();
}
const setGoal = (text, x, z, y = 1.2, label = '') => { goal = { text, x, y, z, label }; $('goal-text').textContent = text; };

// ----- 진행 단계를 처음 상태로 맞춘다 -----
function begin(cp) {
  step = checkpoint = cp; saved.set('cp', cp); const i = STEPS.indexOf(cp); zombies = []; timers = []; clearGore(); talkQ = []; talkNow = null; talkHold = false; talkDone = null; $('talk').classList.remove('show'); taken = {}; shut = 0; spawned = 0; spawnT = 0; tvOn = false; hurt = 0; hitDir = null; stuck = false; ammoCd = 0; dropT = -1;
  Object.assign(player, { hp: 100, pitch: 0, vx: 0, vz: 0, cool: 0, reload: 0, shoveCd: 0, mag: 12, ammo: 48, sinceHit: 9, recoil: 0, y: 1.62, has: { bat: i >= 1, pistol: i >= 4 }, weapon: i >= 4 ? 'pistol' : i >= 1 ? 'bat' : null, lamp: true });
  World.shutterSolid.on = false; setShutter(0); World.doors.room.open = World.doors.exit.open = false; setDoor('room', i >= 1, true); setDoor('exit', i >= 2, true); $('shutter').style.display = 'none';
  breakPane(1, false, true); breakPane(3, false, true); backDoor(false, true); Object.assign(Mansik, { x: 17, z: -62.75, pose: 'hide', talk: 0 });
  for (const [k, m] of Object.entries(World.items)) m.visible = true; World.items.bat.visible = i < 1; World.items.pistol.visible = i < 4; if (i >= 4) taken.med1 = !(World.items.med1.visible = false);
  if (cp === 'room') {
    Object.assign(player, { x: -1.25, z: 4.4, yaw: .9, y: .8 }); World.night = 0; World.nightTo = 0; fade = 1; fadeTo = 0;
    addZombie(7.4, -1.1, { idle: true, yaw: Math.PI / 2, id: 'landlord', shirt: '#c4beb0', bald: true, fast: .8 });
    addZombie(14.6, -9.5, { idle: true, yaw: 2.6 }); addZombie(13.4, -18.5, { idle: true, yaw: .4 }); addZombie(15.6, -21, { idle: true, yaw: 5 });
    streetCrowd(); setGoal('정신 차리기', null);
    after(1.2, () => say([['', '오후 6시 10분. 재난문자가 서른일곱 개 와 있다.'], ['정우', '으아… 또 하루 다 잤네. 근데 무슨 재난문자가 이렇게 많이….'], ['정우', '“외출 금지. 문을 잠그고… 물린 사람을 피하세요”? 이게 뭔 소리야.'], ['정우', '밖에서 이상한 소리도 나고. 일단 방망이라도 들자.']], { hold: true, done: () => setGoal('책상 옆 야구방망이 챙기기', 2.72, 3.35, .6, '방망이') }));
  } else if (cp === 'armed') { Object.assign(player, { x: 22.4, z: -38.4, yaw: .9 }); World.night = World.nightTo = .45; streetCrowd(true); fade = 1; fadeTo = 0; armedGoal(); }
  else if (cp === 'defend') { Object.assign(player, { x: 16, z: -52, yaw: Math.PI, ammo: 60 }); World.night = World.nightTo = .85; fade = 1; fadeTo = 0; startDefend(); }
  show('play');
}
function streetCrowd(armed) { for (const [x, z] of [[8, -36], [19, -42], [1, -42.5], [30.5, -35.5]]) addZombie(x, z, { idle: true }); if (armed) armedWave(); }
function armedWave() { for (const [x, z] of [[33, -42], [32, -33.5], [2, -37], [-3, -40], [14.5, -27]]) addZombie(x, z); }
function armedGoal() { setGoal('성심당으로 들어가기', 16, -48.5, 1.8, '성심당'); }
function startDefend() {
  step = 'defend'; setGoal('셔터가 고쳐질 때까지 성심당 안에서 버티기', 16, LINE, 2.3, '정문'); $('shutter').style.display = 'block'; Object.assign(Mansik, { x: 27.2, z: -50.2, pose: 'crank', crankYaw: Math.PI / 2 }); spawnT = .8; spawned = 0;
  say([['만식', '셔터 모터 고치는 데 딱 2분! 그동안 안에서 버텨!'], ['만식', '총알은 계산대에 있고, 아프면 빵 먹어! 우리 집 빵 먹으면 기운 나!']]);
}

// ----- 조사할 수 있는 것 -----
const things = [
  { id: 'phone', x: -1.25, y: .1, z: 4.2, text: '보기', ok: () => step === 'room' && !taken.phone && !talkHold && goal?.x, act() { taken.phone = 1; say([['', '문자: “닥터제약 신약 시험 참가비 30만 원이 입금되었습니다.”'], ['정우', '지난달 그 알바비네. 약 한 알 먹고 삼십만 원이면 꿀이지.']]); } },
  { id: 'bat', x: 2.72, y: .6, z: 3.35, text: '들기', ok: () => step === 'room' && !player.has.bat && goal?.x, act() { player.has.bat = true; player.weapon = 'bat'; World.items.bat.visible = false; Sound.pickup(); setGoal('방에서 나가기', 1.5, 0, 1.2, '문'); say([['정우', '중학교 때 산 건데 이걸 이렇게 쓰네.']]); } },
  { id: 'doorRoom', x: 1.5, y: 1.1, z: .05, text: '열기', ok: () => step === 'room' && player.has.bat, act() { setDoor('room', true); step = 'hall'; setGoal('건물 밖으로 나가기', 12.1, -1.1, 1.2, '출구'); World.nightTo = .1; } },
  { id: 'note', x: 1.5, y: 1.5, z: -.05, r: 1.5, text: '읽기', ok: () => step === 'hall' && !taken.note && player.z < 0, act() { taken.note = 1; say([['정우', '“월세 밀린 거 3개월째”… 이 난리에도 이건 그대로네.']]); } },
  { id: 'doorExit', x: 12.1, y: 1.1, z: -1.1, text: '열기', ok: () => step === 'hall', act() { setDoor('exit', true); step = 'alley'; setGoal('골목을 지나 큰길로 가기', 14.3, -31, 1.4, '큰길'); World.nightTo = .25; after(1.2, () => say([['주민', '총각! 거기 있지 말고 뛰어! 큰길 건너 성심당에 사람 있어!'], ['정우', '저건… 사람이 아니잖아.']])); } },
  { id: 'pistol', x: 23.3, y: .15, z: -38.6, r: 2.6, text: '줍기', ok: () => !player.has.pistol && (step === 'street' || step === 'alley'), act() { player.has.pistol = true; player.weapon = 'pistol'; View.raise = 0; World.items.pistol.visible = false; Sound.pickup(); Sound.click(); step = 'armed'; checkpoint = 'armed'; saved.set('cp', 'armed'); World.nightTo = .5; armedGoal(); toast('권총을 얻었습니다'); armedWave(); say([['정우', '군대에서 쏴 본 게 다인데… 머리를 노리자.'], ['만식', '그렇지! 이제 이리로 와! 얼른!']]); } },
  { id: 'mansik', x: 17, y: 1.5, z: -61.9, r: 3, text: '대화', ok: () => step === 'store', act() {
    if (zombies.some(e => !e.dead && Math.hypot(e.x - player.x, e.z - player.z) < 11 && e.state === 'chase')) return say([['만식', '뒤, 뒤! 쟤네부터 어떻게 좀 해 봐!']]);
    say([['만식', '정우 맞지? 살아 있었네! 너 외상 빵값 사만 칠천 원 있는 거 알지?'], ['정우', '사장님, 지금 그게 중요해요?'], ['만식', '중요하지! 우리 성심당은 전쟁통에도 빵을 구웠어. 이깟 좀비한테 가게 못 내줘.'], ['만식', '근데 셔터 모터가 나갔어. 고치는 데 2분만 줘. 그동안 네가 안에서 좀 막아.'], ['정우', '저 혼자요?'], ['만식', '외상값 까 줄게. 튀김소보로도 마음껏 먹고.'], ['정우', '…해 보죠.']], { hold: true, look: Mansik, done: () => { checkpoint = 'defend'; saved.set('cp', 'defend'); World.nightTo = .9; startDefend(); } }); } },
  { id: 'ammo', x: 7.7, y: 1.3, z: -53.2, r: 2.4, text: '챙기기', ok: () => player.has.pistol && ammoCd <= 0 && player.ammo < 72, act() { player.ammo = Math.min(96, player.ammo + 48); ammoCd = 14; Sound.pickup(); toast('탄약 +48'); } },
  ...FOODS.map(f => ({ id: f.id, x: f.x, y: f.y + .25, z: f.z, r: 2.1, text: `${f.name} 먹기`, ok: () => !taken[f.id] && player.hp < 100, act() { taken[f.id] = 1; World.items[f.id].visible = false; player.hp = Math.min(100, player.hp + f.hp); for (const t of [0, .16, .34]) after(t, () => Sound.noise(.09, .35, 1500)); Sound.pickup(); toast(`${f.name}! 체력 +${f.hp}`); after(25, () => { taken[f.id] = 0; World.items[f.id].visible = true; }); } })),
  ...['med1', 'med4'].map((id, i) => { const [x, z] = [[14.8, -6.5], [22.6, -45.6]][i]; return { id, x, y: .3, z, r: 2.3, text: '치료', ok: () => !taken[id] && player.hp < 100, act() { taken[id] = 1; World.items[id].visible = false; player.hp = Math.min(100, player.hp + 50); Sound.pickup(); toast('체력 +50'); } }; }),
  { id: 'tv', x: 8.6, y: 1.8, z: -63.3, r: 7, text: '보기', ok: () => step === 'tv' && tvOn, act() { step = 'end'; say([['미스터 닥터', '시민 여러분, 안심하십시오. 저 미스터 닥터가 치료제를 완성했습니다.'], ['미스터 닥터', '살고 싶은 분은 닥터타워로 오십시오. 한 분도 빠짐없이… 환영합니다.'], ['만식', '들었지? 치료제래! 저 양반 옛날에 시장에서 만병통치약 팔던 사람 같긴 한데….'], ['정우', '그래도 다른 방법이 없잖아요. 가요, 닥터타워로.'], ['무전기', '(치직) …그 방송… 믿지 마라….'], ['정우', '…방금 뭐였지?']], { hold: true, look: { x: 8.6, z: -63.4, y: 1.8 }, done: finish }); } },
];
let focus = null;
function findThing() {
  focus = null; if (talkHold) return; let best = 9; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  for (const t of things) { if (!t.ok()) continue; const dx = t.x - player.x, dz = t.z - player.z, d = Math.hypot(dx, dz); if (d > (t.r ?? 2) || (d > .7 && (dx * fx + dz * fz) / d < .55)) continue; if (d < best) { best = d; focus = t; } }
}
function finish() { fadeTo = 1; after(1.4, () => { checkpoint = 'room'; saved.set('cp', 'room'); const m = Math.floor(stats.time / 60), s = Math.floor(stats.time % 60); $('stats').replaceChildren(...[['걸린 시간', `${m}분 ${s}초`], ['처치', `${stats.kills}`], ['머리 명중', `${stats.heads}`], ['명중률', stats.shots ? `${Math.round(stats.hits / stats.shots * 100)}%` : '-'], ['쓰러진 횟수', `${stats.deaths}`]].map(r => { const tr = document.createElement('tr'); for (const c of r) { const td = document.createElement('td'); td.textContent = c; tr.append(td); } return tr; })); show('clear'); fadeTo = 0; }); }

// ----- 전투 -----
const fwd = new THREE.Vector3(), eye = new THREE.Vector3();
function noiseAt(x, z, r) { for (const e of zombies) if (e.state === 'idle' && Math.hypot(e.x - x, e.z - z) < r) wake(e); }
function wake(e) { if (e.state !== 'idle') return; e.state = 'chase'; e.jerk = 1; Sound.groan(e, true); if (e.id === 'landlord' && !e.said) { e.said = 1; say([['정우', '집주인 아저씨? 월세는 다음 주에… 아저씨?!']]); } }
function headOf(e, o) { if (zedHead(e, o)) return o; const lean = .13 * e.scale; o.set(e.x + Math.sin(e.yaw) * lean, 1.6 * e.scale - (e.state === 'idle' ? .06 : 0), e.z + Math.cos(e.yaw) * lean); return o; }
const hp3 = new THREE.Vector3();
function aimHit(o, d, max) {                                 // 가장 먼저 맞는 좀비와 부위
  let best = null;
  for (const e of zombies) {
    if (e.dead) continue; headOf(e, hp3); const ox = o.x - hp3.x, oy = o.y - hp3.y, oz = o.z - hp3.z, b = ox * d.x + oy * d.y + oz * d.z, q = b * b - (ox * ox + oy * oy + oz * oz - .0256);
    let t = q > 0 ? -b - Math.sqrt(q) : -1, head = t > 0;
    if (!head) { const x = o.x - e.x, z = o.z - e.z, A = d.x * d.x + d.z * d.z, B = x * d.x + z * d.z, D = B * B - A * (x * x + z * z - .078); if (D > 0) { t = (-B - Math.sqrt(D)) / A; const y = o.y + d.y * t; if (y < .02 || y > 1.5 * e.scale) t = -1; } }
    if (t > 0 && t < max && (!best || t < best.t)) best = { e, t, head };
  }
  return best;
}
const gp = new THREE.Vector3(), CRUSH = { left: .7, right: .7, up: .75, slash: .55, down: .12 };   // 방망이로 머리를 쳐서 쓰러뜨릴 때 머리가 날아갈 확률. 아니면 움푹 꺼진다
// hit: 맞은 곳 p, 힘의 방향 d, 방망이면 kind
function tear(e, head, hit, dead) {
  const { p: o, d, kind } = hit, x = o.x, y = o.y, z = o.z;
  if (!kind) {                                               // 총알: 들어간 구멍과 뒤로 터져 나가는 살
    wound(e, o, head ? .05 : .045, .02, head); bleed(x, y, z, d.x, d.y + .1, d.z, head ? 1.6 : .85); gp.copy(o).addScaledVector(d, head ? .2 : .26); if (head) wound(e, gp, dead ? .12 : .08, .06, true); flesh(gp.x, gp.y, gp.z, d.x, d.y + .15, d.z, head ? 8 : 3, head ? 5 : 0); if (head) { mist(gp.x, gp.y, gp.z, d.x, d.z, 1.6); Sound.crunch(e); } Sound.wet(e, head ? .55 : .35); return;
  }
  bleed(x, y, z, d.x, d.y, d.z, dead ? 2.3 : 1.4); Sound.wet(e, dead ? .7 : .45);
  if (!head) { wound(e, o, dead ? .13 : .1, .035, false); flesh(x, y, z, d.x, d.y + .1, d.z, dead ? 8 : 5, dead ? 2 : 1, 1.1); return; }
  Sound.crunch(e); if (dead && Math.random() < CRUSH[kind] && behead(e, d.x * rnd(3, 4.6), kind === 'up' ? 4.4 : rnd(1.6, 2.8), d.z * rnd(3, 4.6))) { headOf(e, hp3); bleed(hp3.x, hp3.y - .1, hp3.z, d.x * .4, .9, d.z * .4, 2); flesh(hp3.x, hp3.y - .08, hp3.z, d.x, .5, d.z, 9, 4); after(.05, () => Sound.wet(e, .8)); return; }
  wound(e, o, dead ? .165 : .115, dead ? .1 : .06, true); flesh(x, y, z, d.x, d.y + .2, d.z, dead ? 11 : 5, dead ? 7 : 3, dead ? 1.15 : .9);
}
function damage(e, n, head, kx, kz, hit) {
  if (e.dead) return; e.hp -= n; e.flash = 1; e.jerk = 1; e.kx += kx; e.kz += kz; e.atk = 0; e.stun = Math.max(e.stun, head ? .4 : .16); if (e.state === 'idle') wake(e); hitMark = 1; $('hitmark').classList.toggle('head', head); tear(e, head, hit, e.hp <= 0);
  if (e.hp <= 0) { e.dead = .001; e.fall = Math.random() < .75 ? 1 : -1; stats.kills++; if (head) stats.heads++; Sound.thud(e, false); Sound.noise(.3, .25, 350, e); after(.38, () => Sound.thud(e, false)); }
}
function shoot() {
  const p = player; if (p.reload > 0) return; if (p.mag <= 0) { if (p.ammo > 0) reload(); else { Sound.click(); p.cool = .3; if (p.has.bat) { p.weapon = 'bat'; View.raise = 0; toast('탄약이 없습니다'); } } return; }
  p.mag--; p.cool = .2; stats.shots++; eye.copy(camera.position); camera.getWorldDirection(fwd);
  if (isTouch) {                                             // 휴대폰은 가까운 조준점으로 살짝 끌어당긴다
    let b = .985, tgt = null; for (const e of zombies) { if (e.dead || !e.sees) continue; headOf(e, hp3).sub(eye); hp3.y -= .12; const c = hp3.normalize().dot(fwd); if (c > b) { b = c; tgt = hp3.clone(); } } if (tgt) fwd.copy(tgt);
  }
  const s = .004 + spread * .028; fwd.x += rnd(-s, s); fwd.y += rnd(-s, s); fwd.z += rnd(-s, s); fwd.normalize();
  const wall = rayWall(eye, fwd, 80), h = aimHit(eye, fwd, wall); if (h) { stats.hits++; const dead = h.e.hp <= (h.head ? 105 : 34); damage(h.e, h.head ? 105 : 34, h.head, fwd.x * (dead ? 3 : 1.9), fwd.z * (dead ? 3 : 1.9), { p: eye.clone().addScaledVector(fwd, h.t), d: fwd.clone() }); h.e.twist = rnd(-.35, .35); hitStop = Math.max(hitStop, h.head ? .05 : .018); } else if (wall < 80) puff(eye.x + fwd.x * wall * .985, eye.y + fwd.y * wall * .985, eye.z + fwd.z * wall * .985, 7, 1.3, '#a59a88', .35);
  spread = Math.min(1, spread + .3); p.recoil += .022; View.kick = 1; Light.muzzle.intensity = 26; shake = Math.max(shake, .14); playGun(p.mag ? 'fire' : 'fireLast', .3); { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), q = camera.position; toss(Gore.shell, q.x + c * .13 - s * .32, q.y - .1, q.z - s * .13 - c * .32, c * rnd(1.4, 2.2) + p.vx, rnd(1.6, 2.4), -s * rnd(1.4, 2.2) + p.vz, 1); } Sound.shot(); noiseAt(p.x, p.z, 26);
}
function reload() { const p = player; if (p.weapon !== 'pistol' || p.reload > 0 || p.mag >= 12 || p.ammo <= 0) return; 
  const empty = p.reloadEmpty = p.mag === 0, L = p.reload = p.reloadLen = empty ? 1.95 : 1.6, on = (k, fn) => after(L * k, () => { if (p.reload > 0 && p.weapon === 'pistol') fn(); });   // k: 동작의 어느 지점인지(0~1)
  on(.08, () => Sound.mech('latch')); on(.13, () => Sound.mech('out')); on(.2, () => dropMag(View.rig?.mag)); on(empty ? .5 : .56, () => Sound.mech('in')); on(empty ? .62 : .74, () => Sound.mech('slap')); if (empty) { on(.8, () => Sound.mech('back')); on(.9, () => { Sound.mech('front'); View.punch.x -= .012; }); }
}
// 멈춰 있거나 앞으로 갈 때는 다섯 방향을 번갈아, 옆으로 갈 때는 그쪽으로, 물러설 때는 올려친다
const COMBO = ['left', 'right', 'down', 'slash', 'up']; let combo = 0, hitStop = 0;
function swing() {
  const p = player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), side = p.vx * -fz + p.vz * fx, ahead = p.vx * fx + p.vz * fz;
  if (stats.time - p.lastSwing > 1.6) combo = 0; p.lastSwing = stats.time; let kind = COMBO[combo % COMBO.length]; const lead = side < -1.8 ? 'left' : side > 1.8 ? 'right' : ahead < -1.5 ? 'up' : null; if (lead && View.kind !== lead) kind = lead; else combo++;
  if (kind === View.kind) kind = COMBO[combo++ % COMBO.length];
  p.cool = .56; View.kind = kind; View.swing = 0; const s = SWINGS[kind]; after(.05, () => Sound.swing());
  after(.18, () => {
    if (state !== 'play') return; let n = 0, killed = false; const rx = -fz, rz = fx;                 // 오른쪽 방향
    for (const e of zombies.filter(e => !e.dead).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))) {
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 2.05 || (dx * fx + dz * fz) / d < (s.targets > 2 ? .5 : .66) || n >= s.targets) continue; n++;
      const head = p.pitch > -.35 && n === 1 && Math.random() < (kind === 'down' ? .85 : .62), dead = e.hp <= (head ? s.power * 1.4 : s.power), boost = dead ? 1.7 : 1, kx = (rx * s.push[0] + fx * s.push[1]) * boost, kz = (rz * s.push[0] + fz * s.push[1]) * boost;
      const y = head ? headOf(e, hp3).y : 1.25, fl = Math.hypot(kx, kz) || 1, side = clamp(-s.push[0] * .03, -.1, .1), at = new THREE.Vector3(e.x - dx / d * .15 + rx * side, y + (kind === 'down' ? .1 : 0), e.z - dz / d * .15 + rz * side); damage(e, head ? s.power * 1.4 : s.power, head, kx, kz, { p: at, d: new THREE.Vector3(kx / fl, kind === 'up' ? .9 : kind === 'down' ? -.35 : .15, kz / fl), kind }); e.stun = Math.max(e.stun, kind === 'up' ? .85 : .6); e.twist = clamp(-s.push[0] * .3, -1, 1) || rnd(-.3, .3); e.jerk = kind === 'down' ? -.7 : 1.5; Sound.crack(e, dead); killed ||= dead;
      if (n === 1) { View.star.position.set(e.x - dx / d * .3, y, e.z - dz / d * .3); View.star.userData.t = 0; View.star.material.rotation = rnd(6.28); View.star.visible = true; }
    }
    if (n) { hitStop = killed ? .15 : .09; View.zoom = killed ? 1 : .6; View.hit = 1; View.punch.y = s.twist[0] * .05; View.punch.x = s.twist[1] * .045; View.punch.z = s.twist[0] * .05; shake = Math.max(shake, killed ? .52 : .36); try { navigator.vibrate?.(killed ? 55 : 30); } catch {} }
    else { eye.copy(camera.position); camera.getWorldDirection(fwd); const w = rayWall(eye, fwd, 1.5); if (w < 1.5) { puff(eye.x + fwd.x * w * .95, eye.y + fwd.y * w * .95, eye.z + fwd.z * w * .95, 8, 1.2, '#a59a88', .35); Sound.thud(null, true); View.punch.y = s.twist[0] * .02; shake = Math.max(shake, .15); } }
  });
}
function shove() { const p = player; if (p.shoveCd > 0 || !p.weapon) return; p.shoveCd = 1.3; View.shove = 0; if (p.weapon === 'pistol') playGun('melee', .5); Sound.swing(); const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); for (const e of zombies) { if (e.dead) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 1.9 || (dx * fx + dz * fz) / d < .3) continue; e.kx += dx / d * 7.5; e.kz += dz / d * 7.5; e.stun = .95; e.atk = 0; e.jerk = 1; Sound.thud(e, false); } }
function hitPlayer(e) {
  const p = player; p.hp -= 11 - ease * 2; p.sinceHit = 0; hurt = 1; shake = Math.max(shake, .35); hitDir = { a: Math.atan2(e.x - p.x, e.z - p.z), t: 1 }; Sound.thud(null, false); Sound.cry(p.hp <= 0 ? 2 : p.hp < 35 ? 1 : 0); View.punch.z += rnd(.05, .09) * (Math.random() < .5 ? -1 : 1); View.punch.x -= .05; try { navigator.vibrate?.(80); } catch {}
  if (p.hp <= 0) { p.hp = 0; stats.deaths++; ease = Math.min(2, ease + 1); // 쓰러질 때마다 조금 쉬워진다
    taps.clear(); $('dead-tip').textContent = pickOf(['여럿이 붙으면 F로 밀쳐내고 물러나세요.', '머리를 맞히면 한 발에 쓰러집니다.', '좀비가 팔을 뻗을 때 뒤로 빠지면 피할 수 있습니다.', '다친 뒤 잠시 피해 있으면 체력이 조금 돌아옵니다.'].filter(t => !isTouch || !t.includes('F로'))); show('dead'); $('talk').classList.remove('show'); }
}

// ----- 매 단계 -----
const dir = { x: 0, z: 0 };
function update(dt) {
  const p = player; for (const t of timers) t.t -= dt; const due = timers.filter(t => t.t <= 0); timers = timers.filter(t => t.t > 0); for (const t of due) t.fn(); if (state !== 'play') return;
  stats.time += dt; ammoCd = Math.max(0, ammoCd - dt); runTalk(dt);
  if (talkHold) { p.speed = damp(p.speed, 0, 10, dt); p.vx = p.vz = 0; Input.lookX = Input.lookY = 0; p.lookDX = p.lookDY = 0; if (talkLook) { p.yaw = angleTo(p.yaw, Math.atan2(p.x - talkLook.x, p.z - talkLook.z), 1 - Math.exp(-4 * dt)); p.pitch = damp(p.pitch, talkLook.y ? Math.atan2(talkLook.y - p.y, Math.hypot(p.x - talkLook.x, p.z - talkLook.z)) : 0, 4, dt); } if (step === 'room') p.y = damp(p.y, talkQ.length < 2 ? 1.62 : .8, 2.4, dt); return; }
  p.y = damp(p.y, 1.62, 4, dt);
  // 시점과 이동
  const kx = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0), ky = (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0); const lx = Input.lookX * Input.sens + kx * 2.1 * dt, ly = Input.lookY * Input.sens + ky * 1.4 * dt; Input.lookX = Input.lookY = 0; p.lookDX = lerp(p.lookDX, lx, .3); p.lookDY = lerp(p.lookDY, ly, .3); p.yaw -= lx; p.pitch = clamp(p.pitch - ly, -1.35, 1.35);
  let mx = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0) + Input.moveX, mz = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0) + Input.moveY; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const run = (held.has('ShiftLeft') || held.has('ShiftRight') || (isTouch && ml > .97)) && mz < -.3 && !Input.fire, sp = goal?.x == null && step === 'room' ? 0 : run ? 5.4 : 3.3, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  p.vx = damp(p.vx, (mx * c + mz * s) * sp, 11, dt); p.vz = damp(p.vz, (-mx * s + mz * c) * sp, 11, dt); const x0 = p.x, z0 = p.z; p.x += p.vx * dt; p.z += p.vz * dt; pushOut(p, .32); pushOut(p, .32); p.speed = Math.hypot(p.x - x0, p.z - z0) / dt;
  const b0 = Math.floor(p.bob / Math.PI); p.bob += p.speed * dt * 2.15; if (Math.floor(p.bob / Math.PI) !== b0) { Sound.step(run); if (run) noiseAt(p.x, p.z, 6); }
  p.recoil = damp(p.recoil, 0, 9, dt); spread = damp(spread, p.speed > 1 ? .35 : 0, 6, dt); p.cool -= dt; p.shoveCd -= dt; p.sinceHit += dt; if (p.sinceHit > 6 && p.hp < 45) p.hp = Math.min(45, p.hp + 4 * dt);
  if (p.reload > 0 && (p.reload -= dt) <= 0) { const n = Math.min(12 - p.mag, p.ammo); p.mag += n; p.ammo -= n; p.reload = 0; }
  // 행동
  findThing(); if (took('KeyE') && focus) { focus.act(); if (talkHold) return; } if (took('KeyR')) reload(); if (took('KeyF')) shove(); if (took('KeyT')) { p.lamp = !p.lamp; Sound.click(p.lamp ? 2400 : 1500); }
  let want = null; if (took('Digit1')) want = 'bat'; if (took('Digit2')) want = 'pistol'; if (took('KeyX')) want = p.weapon === 'bat' ? 'pistol' : 'bat'; if (want && p.has[want] && want !== p.weapon) { p.weapon = want; p.reload = 0; View.raise = 0; Sound.click(700); }
  Input.tapFire = Math.max(0, Input.tapFire - dt);           // 톡 누른 발사는 잠깐 기다렸다가 쏠 수 있을 때 나간다
  if ((Input.fire || Input.tapFire > 0 || held.has('Space')) && p.cool <= 0 && View.shove >= 1) { Input.tapFire = 0; if (p.weapon === 'pistol') shoot(); else if (p.weapon === 'bat') swing(); }
  taps.clear();
  story(dt); Nav.flow(p.x, p.z);
  // 좀비
  let near = 0; p.front = 9;
  for (const e of zombies) {
    e.flash = Math.max(0, e.flash - dt * 6); e.jerk = damp(e.jerk, 0, 7, dt); e.twist = damp(e.twist, 0, 5, dt); e.kx = damp(e.kx, 0, 6, dt); e.kz = damp(e.kz, 0, 6, dt);
    if (e.dead) { e.dead += dt; if (e.dead < .6) { e.x += e.kx * dt; e.z += e.kz * dt; pushOut(e, .3); } continue; }
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1; if ((e.groan -= dt) <= 0) { e.groan = rnd(3, 8); if (d < 24) Sound.groan(e, false); }
    if ((e.think -= dt) <= 0) { e.think = .2; eye.set(e.x, 1.5, e.z); fwd.set(dx / d, 0, dz / d); e.sees = d < 32 && rayWall(eye, fwd, d) >= d - .01; e.open = Nav.clear(e.x, e.z, p.x, p.z); if (e.state === 'idle') { const front = Math.cos(Math.atan2(dx, dz) - e.yaw) > .3; if (e.sees && (d < 3 || (d < 9 && front))) wake(e); } }
    e.stun = Math.max(0, e.stun - dt); e.cd = Math.max(0, e.cd - dt); let v = 0;
    if (e.state === 'idle') e.gait += dt * .8;
    else if (e.stun <= 0) {
      if (e.open || d < 1.2) { dir.x = dx / d; dir.z = dz / d; } else Nav.dir(e.x, e.z, dir); v = e.speed * (d < 4 ? 1.25 : 1);
      // 절뚝임: 성한 다리로 밀 때 빨라지고 다친 다리를 끌어올 때 느려진다. 가끔 발이 걸려 휘청한다
      if (v < 2.6) { v *= (1 + .42 * Math.sin((e.step ?? 0) * 6.283 - .5)) * 1.1; if ((e.trip = (e.trip ?? rnd(2, 8)) - dt) < 0) e.trip = rnd(5, 13); if (e.trip < .7) v *= .45; }
      if (e.atk > 0) { v = .3; e.atk -= dt; if (e.atk <= .16 && !e.struck) { e.struck = true; if (d < 1.35 && e.sees) hitPlayer(e); if (state !== 'play') return; } if (e.atk <= 0) e.cd = .55; } else if (d < 1.12 && e.sees) { v = 0; if (e.cd <= 0) { e.atk = .5; e.struck = false; Sound.groan(e, true); } }
      e.gait += (v * 2.9 + .4) * dt; e.yaw = angleTo(e.yaw, Math.atan2(dir.x, dir.z), 1 - Math.exp(-6 * dt)); if (d < 10) near++; if (d < p.front && (-dx * -Math.sin(p.yaw) + -dz * -Math.cos(p.yaw)) / d > .75) p.front = d;
    }
    let vx = dir.x * v, vz = dir.z * v; if (e.state === 'idle' || e.stun > 0) vx = vz = 0;
    for (const o of zombies) { if (o === e || o.dead) continue; const ox = e.x - o.x, oz = e.z - o.z, q = Math.hypot(ox, oz); if (q < .68 && q > 1e-4) { vx += ox / q * (.68 - q) * 5; vz += oz / q * (.68 - q) * 5; } } if (d < .7) { vx -= dx / d * (.7 - d) * 9; vz -= dz / d * (.7 - d) * 9; }
    const wx = e.x, wz = e.z; e.x += (vx + e.kx) * dt; e.z += (vz + e.kz) * dt; pushOut(e, .28); e.step = ((e.step ?? Math.random()) + Math.min(.05, Math.hypot(e.x - wx, e.z - wz) / ((.56 + .3 * Math.min(2.4, e.v ?? 1)) * e.scale))) % 1;
  }
  zombies = zombies.filter(e => e.dead < 10); heart -= dt; if (heart <= 0) { heart = p.hp < 40 ? .7 : near ? 1.1 : 2.2; Sound.tone(p.hp < 40 ? 58 : 44, .22, 'sine', 32, p.hp < 40 ? .35 : near ? .2 : .08); }
}
let heart = 0;
const GOAL_KILLS = 30;
function story(dt) {
  const p = player;
  if (step === 'alley' && p.z < -29.5) { step = 'street'; World.nightTo = .4; toast('대전 은행동, 대종로480번길'); setGoal('순찰차 옆 권총 줍기', 23.3, -38.6, .5, '권총'); say([['만식', '어이! 거기 학생! 순찰차 옆에 총 떨어져 있어! 그거 들고 뛰어와!'], ['정우', '학생 아닌데… 아무튼 총!']]); }
  if (step === 'armed' && p.z < LINE - .3 && p.x > 4) { step = 'store'; World.nightTo = .7; toast('성심당 본점'); setGoal('안쪽 고로케 코너의 만식에게 말 걸기', 17, -62.4, 1.9, '만식'); }
  // TV 가까이 가면 어느 쪽에서 오든, 버튼을 안 눌러도 방송이 시작된다
  if (step === 'tv' && tvOn && !talkNow && Math.hypot(p.x - 8.6, p.z + 63.3) < 6.2) things.find(t => t.id === 'tv').act();
  if (step === 'defend') {
    const alive = zombies.reduce((n, e) => n + !e.dead, 0);
    if (dropT < 0) {
      stuck = p.z > LINE + .8; if (!stuck) shut = Math.min(1, shut + dt / HOLD); const left = Math.ceil((1 - shut) * HOLD); $('shutter').classList.toggle('stuck', stuck); $('shutter-text').textContent = stuck ? '성심당 안으로 돌아가세요!' : `버티기 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; $('shutter-fill').style.transform = `scaleX(${shut})`;
      // 정문으로 시작해 진열창과 주방 뒷문이 차례로 뚫린다
      const t = shut * HOLD, open = (at, id, fn, line) => { if (t > at && !taken[id]) { taken[id] = 1; fn(); shake = Math.max(shake, .35); say([['만식', line]]); } };
      open(28, 'w3', () => breakPane(3, true), '오른쪽 진열창이 깨졌어! 저쪽으로도 들어온다!'); open(56, 'wb', () => backDoor(true), '주방 뒷문이야! 튀김기 쪽으로 온다!'); open(84, 'w1', () => breakPane(1, true), '왼쪽 창도 나갔어! 조금만, 조금만 더!');
      if ((spawnT -= dt) <= 0 && alive < 4 + shut * 5 - ease) { const back = taken.wb && spawned % 3 === 2, q = back ? [11.2, -65.6] : [[31, -37], [2, -37], [14.5, -27], [33, -41], [-3, -41]][spawned % 5]; spawned++; const e = addZombie(q[0] + rnd(-.8, .8), q[1] + rnd(-.5, .5), { fast: 1.25 + shut * .35 }); if (back) wake(e); spawnT = spawned < 4 ? .7 : rnd(1.6, 3) * (1 - shut * .45); }
      if (shut >= 1) { dropT = 0; $('shutter').style.display = 'none'; say([['만식', '됐다! 셔터 내려간다!']]); }
    } else if (dropT < 1) { dropT = Math.min(1, dropT + dt / .8); setShutter(dropT * dropT); if (dropT >= 1) { World.shutterSolid.on = true; backDoor(false); if (p.z > LINE - .5) { p.z = LINE - .7; p.x = clamp(p.x, 9.4, 22.6); } if (p.z < SHOP.z0 + .2) p.z = SHOP.z0 + .5; Sound.thud(null, true); Sound.noise(1, .5, 900); shake = .6; zombies = zombies.filter(e => e.dead || (e.z < LINE - .2 && e.z > SHOP.z0)); setGoal('안에 남은 좀비 처치하기', null); } }
    else if (!alive) { step = 'tv'; Object.assign(Mansik, { x: 10.7, z: -57.2, pose: 'hide' }); setGoal('튀김 주방의 TV 확인하기', 8.6, -63.3, 2.3, 'TV'); tvOn = true; Sound.tone(900, .12, 'sine', 900, .08); say([['만식', '살았다…! 어? 야, 저기 주방 TV 좀 봐 봐!']]); }
    if (step === 'defend' && dropT >= 1 && Math.random() < dt * .7) Sound.thud({ x: rnd(9, 23), z: LINE }, true);
  } else if ((step === 'tv' || step === 'end') && Math.random() < dt * .35) Sound.thud({ x: rnd(9, 23), z: LINE }, false);
}

// ----- 그리기 -----
const cache = {}; const txt = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }, v3 = new THREE.Vector3();
function draw(dt) {
  time += dt; const p = player, live = state === 'play'; if (state === 'title' || state === 'help') { // 첫 화면: 해 질 녘 큰길
    World.night = damp(World.night, .3, 2, dt); World.nightTo = .3; camera.position.set(2 + Math.sin(time * .08) * 1.5, 1.7, -36.6); camera.rotation.set(.045 + Math.sin(time * .3) * .006, -1.72 + Math.sin(time * .11) * .05, 0); View.g.visible = false; updateLight(time, dt, camera.position);
  } else {
    View.g.visible = state !== 'clear' && state !== 'dead'; shake = Math.max(0, shake - dt * 1.3); const q = shake * shake * .5; if (state === 'dead') { p.y = damp(p.y, .3, 4, dt); }
    camera.position.set(p.x + rnd(-q, q) * .3, p.y - Math.abs(Math.cos(p.bob)) * .035 * Math.min(1, p.speed / 3), p.z); camera.rotation.set(p.pitch + p.recoil + View.punch.x + rnd(-q, q) * .2, p.yaw + View.punch.y + rnd(-q, q) * .2, state === 'dead' ? damp(camera.rotation.z, .9, 4, dt) : View.punch.z + Math.sin(p.bob) * .003 * Math.min(1, p.speed / 3)); if (state !== 'paused') updateLight(time, dt, p);
  }
  { const z = 1 + (View.zoom = damp(View.zoom ?? 0, 0, 12, dt)) * .035; if (Math.abs(camera.zoom - z) > 1e-4) { camera.zoom = z; camera.updateProjectionMatrix(); } }   // 맞는 순간 화면이 살짝 다가간다
  Object.assign(Sound.ear, { x: camera.position.x, z: camera.position.z, yaw: camera.rotation.y }); Light.muzzle.intensity = damp(Light.muzzle.intensity, 0, 26, dt);
  if (state === 'dead') for (const e of zombies) if (!e.dead) e.gait += dt * 2; if (state !== 'paused') { const vdt = hitStop > 0 ? dt * .06 : dt; drawDust(vdt); drawGore(vdt); drawView(vdt, p); drawMansik(time, dt, p); } drawZombies(state === 'paused' ? 0 : hitStop > 0 ? dt * .06 : dt); if ((draw.tv = (draw.tv ?? 0) + dt) > .066 && p.z < -46) { draw.tv = 0; drawTV(time, tvOn); }
  // 화면 표시
  fade = damp(fade, fadeTo, fadeTo ? 3 : 1.4, dt); $('fade').style.opacity = state === 'title' || state === 'clear' || state === 'help' ? 0 : fade; hurt = Math.max(0, hurt - dt * 1.6); $('hurt').style.opacity = live || state === 'paused' ? Math.max(hurt * .8, p.hp < 35 ? .4 + Math.sin(time * 5) * .12 : 0) : state === 'dead' ? .8 : 0;
  if (hitDir && (hitDir.t -= dt * .9) > 0) { $('hit-dir').style.opacity = hitDir.t; $('hit-dir').style.transform = `rotate(${p.yaw - hitDir.a + Math.PI}rad)`; } else $('hit-dir').style.opacity = 0;
  hitMark = Math.max(0, hitMark - dt * 5); $('hitmark').style.opacity = hitMark; $('cross').style.setProperty('--s', `${(spread * 13).toFixed(1)}px`); $('cross').style.display = talkHold || !p.weapon ? 'none' : 'block';
  if (state !== 'play') return; txt('hp-text', `${Math.ceil(p.hp)}`); $('hp-fill').style.transform = `scaleX(${p.hp / 100})`; $('hp-fill').classList.toggle('low', p.hp < 35); txt('gun-name', p.weapon === 'pistol' ? '권총' : p.weapon === 'bat' ? '야구방망이' : ''); txt('ammo-text', p.weapon === 'pistol' ? (p.reload > 0 ? '장전 중' : `${p.mag} / ${p.ammo}`) : '');
  // 지금 쓸 수 있는 버튼만 보인다
  $('t-shove').hidden = !p.weapon; $('t-reload').hidden = p.weapon !== 'pistol'; $('t-swap').hidden = !(p.has.bat && p.has.pistol); $('t-lamp').classList.toggle('on', p.lamp); $('t-swap').classList.toggle('to-bat', p.weapon === 'pistol');   // 바꿔 들 무기를 그림으로 보여 준다
  const f = talkHold ? null : focus; if (cache.focus !== f?.text) { cache.focus = f?.text; $('prompt').textContent = ''; if (f) { if (!isTouch) { const k = document.createElement('kbd'); k.textContent = 'E '; $('prompt').append(k); } $('prompt').append(f.text); } }
  if (f) { // 버튼을 그 물건 옆에 띄운다. 조이스틱과 버튼 자리는 피한다
    v3.set(f.x, f.y, f.z).project(camera); const tall = innerHeight > innerWidth, x = v3.z > 1 ? 0 : v3.x, y = v3.z > 1 ? -.3 : v3.y; $('prompt').style.transform = `translate(${((clamp(x, tall ? -.72 : -.5, tall ? .72 : .5) + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - clamp(y, tall ? -.3 : -.35, .4)) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`; }
  let on = false; if (goal?.x != null && !talkHold) { const d = Math.hypot(goal.x - p.x, goal.z - p.z); v3.set(goal.x, goal.y + .35, goal.z).project(camera); let x = v3.x, y = v3.y; if (v3.z > 1) { x = x > 0 ? -1 : 1; y = -.2; } on = d > 1.6 && !f; $('marker').style.transform = `translate(${(clamp(x, -.93, .93) + 1) / 2 * innerWidth}px, ${(1 - clamp(y, -.75, .72)) / 2 * innerHeight}px)`; txt('marker-text', `${goal.label} ${Math.round(d)}m`); } $('marker').style.display = on ? 'block' : 'none';
}

// ----- 시작 -----
buildLight(); buildRoom(); buildOutside(); buildDaejeon(); buildBakery(); buildMansik(); buildView(); Nav.build(); setShutter(0); drawTV(0, false);
bake(scene, new Set([camera, Mansik.g, Light.sky, View.star, World.shutter, World.back.g, ...Object.values(World.panes).flatMap(q => [q.m, q.j, q.g]), ...World.bags, ...World.cars, ...World.buses, ...Object.values(World.items), ...Object.values(World.doors).map(d => d.g)])); resized(); show('title');
const clock = new THREE.Clock(), STEP = 1 / 60; let acc = 0, slow = 0, frames = 0;
for (const [x, z] of [[13, -41], [18, -37], [9, -39.5]]) addZombie(x, z, { idle: true, yaw: -1.4 });
renderer.setAnimationLoop(() => {
  const raw = clock.getDelta(), dt = Math.min(raw, .1); if (state === 'play') { if (hitStop > 0) hitStop -= raw; else acc += dt; while (acc >= STEP && state === 'play') { update(STEP); acc -= STEP; } } else acc = 0; draw(dt); composer.render();
  // 느린 기기에서는 해상도와 손전등 그림자를 줄인다
  if (state === 'play' && ++frames > 60 && raw < .3) { slow = lerp(slow, raw, .02); if (slow > .026 && maxRatio > .75) { maxRatio = Math.max(.75, maxRatio - .25); slow = .016; frames = 0; if (Light.torch.castShadow) Light.torch.castShadow = false; resized(); } }
});
if (params.has('debug')) window.game = { player, stats, things, Nav, renderer, World, Input, get state() { return state; }, get step() { return step; }, get goal() { return goal; }, get hold() { return talkHold; }, get focus() { return focus?.id; }, get zombies() { return zombies; }, get shut() { return shut; }, get ratio() { return maxRatio; }, get frame() { return slow; } };
