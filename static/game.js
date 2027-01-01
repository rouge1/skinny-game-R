const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const scoreEl = document.querySelector('#score');
const waveEl = document.querySelector('#wave');
const livesEl = document.querySelector('#lives');
const message = document.querySelector('#message');
const startButton = document.querySelector('#start-button');
const encounterButton = document.querySelector('#encounter-button');
const cabinet = document.querySelector('.cabinet');

const W = canvas.width;
const H = canvas.height;
const keys = new Set();
let player, enemies, shots, enemyShots, particles, stars, score, wave, lives, state, lastTime, enemyDirection;
let mode = 'mission'; // 'mission' is the endless wave game, 'encounter' is the boss prototype

function initScene() {
  stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, size: Math.random() * 1.8 + .3, speed: Math.random() * 18 + 8 }));
  player = { x: W / 2, y: H - 55, width: 42, speed: 430, cooldown: 0 };
  enemies = []; shots = []; enemyShots = []; particles = []; enemyDirection = 1;
}

function resetGame(nextMode) {
  mode = nextMode; cabinet.classList.toggle('encounter', mode === 'encounter');
  score = 0; wave = 1; lives = 3; state = 'playing';
  initScene();
  if (mode === 'encounter') startEncounter(); else createWave();
  updateHud(); message.classList.add('hidden'); lastTime = performance.now(); requestAnimationFrame(loop);
}

function createWave() {
  enemies = [];
  const rows = Math.min(3 + wave, 6), cols = 10;
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    enemies.push({ x: 185 + col * 59, y: 85 + row * 42, width: 27, height: 20, row, alive: true });
  }
}

function updateHud() { scoreEl.textContent = String(score).padStart(6, '0'); waveEl.textContent = mode === 'encounter' ? 'BOSS' : String(wave).padStart(2, '0'); livesEl.textContent = String(lives).padStart(2, '0'); }
function fire() { if (player.cooldown <= 0) { shots.push({ x: player.x, y: player.y - 22, speed: 650 }); player.cooldown = .24; } }
function explode(x, y, color) { for (let i = 0; i < 10; i++) particles.push({ x, y, vx: (Math.random() - .5) * 180, vy: (Math.random() - .5) * 180, life: .45, color }); }

function update(dt) {
  for (const star of stars) { star.y += star.speed * dt; if (star.y > H) star.y = 0; }
  if (keys.has('ArrowLeft') || keys.has('a')) player.x -= player.speed * dt;
  if (keys.has('ArrowRight') || keys.has('d')) player.x += player.speed * dt;
  player.x = Math.max(28, Math.min(W - 28, player.x)); player.cooldown -= dt;
  if (mode === 'encounter') updateEncounter(dt); else updateMission(dt);
  particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }); particles = particles.filter(p => p.life > 0);
}

function updateMission(dt) {
  if (keys.has(' ') || keys.has('Spacebar')) fire();
  shots.forEach(s => s.y -= s.speed * dt); shots = shots.filter(s => s.y > 0);
  const alive = enemies.filter(e => e.alive);
  const minX = Math.min(...alive.map(e => e.x)), maxX = Math.max(...alive.map(e => e.x));
  // Only turn when heading into a wall, so a short frame after a long one can't re-trigger it on the way out.
  if (enemyDirection < 0 ? minX < 52 : maxX > W - 52) { enemyDirection *= -1; alive.forEach(e => e.y += 17); }
  alive.forEach(e => { e.x += enemyDirection * (22 + wave * 3) * dt; if (Math.random() < dt * .12) enemyShots.push({ x: e.x, y: e.y + 12, speed: 190 + wave * 10 }); });
  enemyShots.forEach(s => s.y += s.speed * dt); enemyShots = enemyShots.filter(s => s.y < H);
  for (const shot of shots) for (const enemy of enemies) if (enemy.alive && Math.abs(shot.x - enemy.x) < 20 && Math.abs(shot.y - enemy.y) < 15) { enemy.alive = false; shot.y = -10; score += 100; explode(enemy.x, enemy.y, enemy.row % 2 ? '#ffb35c' : '#61f4ff'); updateHud(); }
  for (const shot of enemyShots) if (Math.abs(shot.x - player.x) < 25 && Math.abs(shot.y - player.y) < 24) { shot.y = H + 1; lives--; explode(player.x, player.y, '#ff6f9e'); updateHud(); if (lives <= 0) endGame('MISSION FAILED'); }
  if (enemies.some(e => e.alive && e.y > player.y - 25)) endGame('THE LINE BROKE');
  if (!enemies.some(e => e.alive)) { wave++; createWave(); updateHud(); }
}

function draw() {
  ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#7597a8'; stars.forEach(s => { ctx.globalAlpha = .25 + s.size / 3; ctx.fillRect(s.x, s.y, s.size, s.size); }); ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(97,244,255,.12)'; ctx.beginPath(); ctx.moveTo(0, H - 30); ctx.lineTo(W, H - 30); ctx.stroke();
  if (mode === 'encounter') drawEncounter(); else drawMission();
  if (shipVisible()) drawShip();
  particles.forEach(p => { ctx.globalAlpha = Math.max(0, p.life * 2); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 4, 4); }); ctx.globalAlpha = 1;
}

function drawMission() {
  enemies.filter(e => e.alive).forEach(e => { ctx.fillStyle = e.row % 2 ? '#ffb35c' : '#61f4ff'; ctx.fillRect(e.x - 13, e.y - 8, 26, 16); ctx.fillStyle = '#071018'; ctx.fillRect(e.x - 8, e.y - 3, 4, 5); ctx.fillRect(e.x + 4, e.y - 3, 4, 5); ctx.fillRect(e.x - 17, e.y + 8, 6, 3); ctx.fillRect(e.x + 11, e.y + 8, 6, 3); });
  ctx.fillStyle = '#ffb35c'; shots.forEach(s => ctx.fillRect(s.x - 2, s.y - 9, 4, 9)); ctx.fillStyle = '#ff6f9e'; enemyShots.forEach(s => ctx.fillRect(s.x - 2, s.y, 4, 10));
}

function drawShip() {
  ctx.fillStyle = '#d6f8ff'; ctx.beginPath(); ctx.moveTo(player.x, player.y - 20); ctx.lineTo(player.x - 24, player.y + 20); ctx.lineTo(player.x + 24, player.y + 20); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff6f9e'; ctx.fillRect(player.x - 5, player.y - 10, 10, 17);
}

// ---------------------------------------------------------------------------
// Boss encounter prototype (knowledge/implementation-notes.md, "R-Type-inspired
// vertical slice"). Values marked GUESS are design choices the notes leave open.
// ---------------------------------------------------------------------------

// GUESS: thresholds, damage and sizes. A full charge beats tapping on damage per
// second (about 6 vs 4), so holding is worth the risk of standing still.
const chargeLevels = [
  { time: .4, damage: 2, width: 10, height: 20, color: '#ffb35c' },
  { time: .9, damage: 5, width: 24, height: 28, color: '#61f4ff' },
  { time: 1.6, damage: 10, width: 44, height: 38, color: '#d6f8ff' },
];
const DRONE_RECHARGE = .9;    // GUESS: seconds offline after a block, so it stops one projectile at a time
const DRONE_TICK = .8;        // GUESS: a launched drone chips 1 hp this often from whatever it touches
const HIT_GRACE = 1.5;        // GUESS: seconds of safety after a hit, so one attack costs one shield
const WEAVER_HP = 3, NODE_HP = 40, CORE_HP = 80; // GUESS: long enough to see all three attacks in each half
const WARNING_TIME = 1.3, REST_TIME = 2, BEAM_TIME = .9, BEAM_WIDTH = 84; // GUESS
const CURTAIN_GAPS = [210, 690, 450]; // the safe lane always moves in this order
const patternNames = { volley: 'SPREAD VOLLEY', beam: 'LANE BEAM', curtain: 'CURTAIN' };

let encounter, drone, boss;

function overlaps(a, b) { return Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2; }

function startEncounter() {
  enemies = []; boss = null;
  Object.assign(player, { height: 40, charge: 0, firePressed: false, invulnerable: 0 });
  drone = { x: player.x, y: player.y - 40, width: 32, height: 16, mode: 'attached', recharge: 0, tick: 0 };
  encounter = { stage: 'intro', timer: 2.2 };
}

function encounterKeyDown(key) {
  if (key === ' ' || key === 'Spacebar') player.firePressed = true;
  if (key === 'Shift') drone.mode = drone.mode === 'out' ? 'returning' : 'out';
}

function spawnWeavers(directions) { enemies = directions.map(direction => ({ direction, t: 0, x: W / 2, y: -40, width: 40, height: 26, hp: WEAVER_HP, score: 300, alive: true, flash: 0 })); }

function spawnBoss() {
  const part = (kind, offset, size, hp, points) => ({ kind, offset, x: W / 2 + offset, y: -80, width: size, height: size, hp, maxHp: hp, score: points, alive: true, flash: 0 });
  boss = {
    t: 0, y: -80, phase: 'rest', timer: 3, pattern: null, nextPattern: 0, nextGap: 0, gap: 0, burst: 0,
    nodes: [part('node', -165, 62, NODE_HP, 1000), part('node', 165, 62, NODE_HP, 1000)],
    core: part('core', 0, 76, CORE_HP, 5000),
  };
}

const coreExposed = () => boss.nodes.every(node => !node.alive);
// Attacks come from the living nodes, then from the core once it is exposed: the lane you shoot from is the lane you defend.
const emitters = () => coreExposed() ? [boss.core] : boss.nodes.filter(node => node.alive);
const fanAngles = () => coreExposed() ? [-.6, -.3, 0, .3, .6] : [-.35, 0, .35];
const curtainColumns = gap => Array.from({ length: 15 }, (_, i) => 30 + i * 60).filter(x => Math.abs(x - gap) > 80);
const chargeLevel = () => chargeLevels.filter(level => player.charge >= level.time).length;

function updateEncounter(dt) {
  player.invulnerable -= dt;
  updateWeapon(dt);
  updateDrone(dt);
  updateStage(dt);
  enemyShots.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; }); enemyShots = enemyShots.filter(s => s.y < H + 10);
  resolveEncounterHits();
}

function updateWeapon(dt) {
  // A tap still fires a Pulse at once. Holding then builds the Wave Shot, released when the key comes up.
  if (player.firePressed && player.cooldown <= 0) {
    shots.push({ x: player.x, y: player.y - 26, width: 4, height: 10, damage: 1, color: '#ffb35c', speed: 650 });
    player.cooldown = .24; player.firePressed = false;
  }
  if (keys.has(' ') || keys.has('Spacebar')) player.charge += dt;
  else {
    const level = chargeLevels[chargeLevel() - 1];
    if (level) shots.push({ ...level, x: player.x, y: player.y - 30, speed: 650 });
    player.charge = 0;
  }
  shots.forEach(s => s.y -= s.speed * dt); shots = shots.filter(s => s.y > 0);
}

function updateDrone(dt) {
  drone.recharge -= dt; drone.tick -= dt;
  const homeY = player.y - 40;
  if (drone.mode === 'attached') { drone.x = player.x; drone.y = homeY; return; }
  if (drone.mode === 'returning') {
    const dx = player.x - drone.x, dy = homeY - drone.y, distance = Math.hypot(dx, dy), step = 900 * dt;
    if (distance <= step) { drone.mode = 'attached'; drone.x = player.x; drone.y = homeY; }
    else { drone.x += dx / distance * step; drone.y += dy / distance * step; }
    return;
  }
  // GUESS: launched, it climbs its lane until it meets a target, then holds there and grinds.
  const target = targets().find(t => overlaps(drone, t));
  if (!target) drone.y = Math.max(90, drone.y - 520 * dt);
  else if (drone.tick <= 0) { drone.tick = DRONE_TICK; damageTarget(target, 1, drone.x, drone.y - 8); }
}

function targets() { return [...enemies, ...(boss ? [...boss.nodes, boss.core] : [])].filter(t => t.alive); }

function damageTarget(target, amount, x, y) {
  if (target.kind === 'core' && !coreExposed()) { explode(x, y, '#526b7b'); return; }
  target.hp -= amount; target.flash = .09;
  if (target.hp > 0) return;
  target.alive = false; score += target.score; updateHud();
  for (let i = 0; i < (target.kind ? 4 : 1); i++) explode(target.x + (Math.random() - .5) * target.width, target.y + (Math.random() - .5) * target.height, i % 2 ? '#ffb35c' : '#61f4ff');
  if (target.kind === 'node' && coreExposed()) Object.assign(boss, { phase: 'rest', timer: 2.4, pattern: null, nextPattern: 0 });
  if (target.kind === 'core') { encounter = { stage: 'victory', timer: 1.8 }; enemyShots = []; }
}

// Intro, one Weaver alone, a mirrored pair, then the boss.
function updateStage(dt) {
  encounter.timer -= dt;
  targets().forEach(t => t.flash -= dt);
  const next = (stage, timer = 0) => { encounter = { stage, timer }; };
  if (encounter.stage === 'intro' && encounter.timer <= 0) { spawnWeavers([1]); next('weaver'); }
  else if (encounter.stage === 'weaver' || encounter.stage === 'pair') {
    enemies.forEach(enemy => updateWeaver(enemy, dt)); enemies = enemies.filter(e => e.alive);
    if (!enemies.length && encounter.stage === 'weaver') { spawnWeavers([1, -1]); next('pair'); }
    else if (!enemies.length) next('approach', 2.6);
  } else if (encounter.stage === 'approach' && encounter.timer <= 0) { spawnBoss(); next('boss'); }
  else if (encounter.stage === 'boss') updateBoss(dt);
  else if (encounter.stage === 'victory') {
    if (Math.random() < dt * 14) explode(boss.core.x + (Math.random() - .5) * 420, boss.y + (Math.random() - .5) * 110, '#ffb35c');
    if (encounter.timer <= 0) endGame('CORE DESTROYED');
  }
}

// The Weaver repeats one sine path forever and fires only at the bottom of each dip.
const weaverPath = (t, direction) => ({ x: W / 2 + direction * 330 * Math.sin(t * .6), y: 165 + 55 * Math.sin(t * 2.4) });
const WEAVER_PERIOD = Math.PI * 2 / 2.4;
const untilDip = t => WEAVER_PERIOD - (t + WEAVER_PERIOD * .75) % WEAVER_PERIOD;

function updateWeaver(enemy, dt) {
  const before = untilDip(enemy.t); enemy.t += dt;
  const path = weaverPath(enemy.t, enemy.direction), entering = Math.max(0, 1 - enemy.t / 1.4);
  enemy.x = path.x; enemy.y = path.y - entering * 260;
  enemy.warning = !entering && untilDip(enemy.t) < .6;
  if (!entering && untilDip(enemy.t) > before) enemyShots.push({ x: enemy.x, y: enemy.y + 16, vx: 0, vy: 230, width: 8, height: 14 });
}

function updateBoss(dt) {
  boss.y = Math.min(135, boss.y + 110 * dt);
  // The boss drifts between attacks and holds still to warn and fire.
  if (boss.phase === 'rest') boss.t += dt;
  for (const part of [...boss.nodes, boss.core]) { part.x = W / 2 + 60 * Math.sin(boss.t * .9) + part.offset; part.y = boss.y; }
  boss.timer -= dt;
  if (boss.phase === 'attack' && boss.pattern === 'volley' && boss.burst === 1 && boss.timer <= .1) fireVolley();
  if (boss.timer > 0) return;
  if (boss.phase === 'rest') {
    boss.pattern = ['volley', 'beam', 'curtain'][boss.nextPattern++ % 3];
    if (boss.pattern === 'curtain') boss.gap = CURTAIN_GAPS[boss.nextGap++ % CURTAIN_GAPS.length];
    boss.phase = 'warning'; boss.timer = WARNING_TIME;
  } else if (boss.phase === 'warning') {
    boss.phase = 'attack'; boss.timer = boss.pattern === 'beam' ? BEAM_TIME : .7; boss.burst = 0;
    if (boss.pattern === 'volley') fireVolley();
    if (boss.pattern === 'curtain') curtainColumns(boss.gap).forEach(x => enemyShots.push({ x, y: boss.y + 60, vx: 0, vy: 190, width: 8, height: 14 }));
  } else { boss.phase = 'rest'; boss.timer = REST_TIME; }
}

function fireVolley() {
  boss.burst++;
  for (const from of emitters()) for (const angle of fanAngles()) enemyShots.push({ x: from.x, y: from.y + 34, vx: Math.sin(angle) * 230, vy: Math.cos(angle) * 230, width: 8, height: 14 });
}

const beamLanes = () => emitters().map(from => ({ x: from.x, y: (from.y + H) / 2, width: BEAM_WIDTH, height: H - from.y }));

function resolveEncounterHits() {
  for (const shot of shots) {
    const target = targets().find(t => overlaps(shot, t));
    if (target) { damageTarget(target, shot.damage, shot.x, shot.y); shot.spent = true; }
  }
  shots = shots.filter(s => !s.spent);
  if (encounter.stage === 'victory') return;
  const ship = { x: player.x, y: player.y, width: player.width, height: player.height };
  for (const shot of enemyShots) {
    if (drone.recharge <= 0 && overlaps(shot, drone)) { shot.spent = true; drone.recharge = DRONE_RECHARGE; explode(shot.x, shot.y, '#61f4ff'); }
    else if (overlaps(shot, ship)) { shot.spent = true; hitPlayer(); }
  }
  enemyShots = enemyShots.filter(s => !s.spent);
  if (boss && boss.phase === 'attack' && boss.pattern === 'beam' && beamLanes().some(lane => overlaps(lane, ship))) hitPlayer();
}

function hitPlayer() {
  if (player.invulnerable > 0 || state !== 'playing') return;
  player.invulnerable = HIT_GRACE; lives--; explode(player.x, player.y, '#ff6f9e'); updateHud();
  if (lives <= 0) endGame('MISSION FAILED');
}

function shipVisible() { return mode !== 'encounter' || player.invulnerable <= 0 || Math.floor(player.invulnerable * 8) % 2 === 0; }

function drawEncounter() {
  if (boss && boss.phase !== 'rest' && encounter.stage === 'boss') drawDanger();
  enemies.forEach(drawWeaver);
  if (boss && encounter.stage === 'boss') drawBoss();
  shots.forEach(s => { ctx.fillStyle = s.color; ctx.fillRect(s.x - s.width / 2, s.y - s.height / 2, s.width, s.height); });
  ctx.fillStyle = '#ff6f9e'; enemyShots.forEach(s => ctx.fillRect(s.x - s.width / 2, s.y - s.height / 2, s.width, s.height));
  drawDrone(); drawCharge(); drawBanner();
}

// Every boss attack shows exactly where it will land before it can hurt.
function drawDanger() {
  const firing = boss.phase === 'attack';
  ctx.fillStyle = 'rgba(255,111,158,.16)'; ctx.strokeStyle = 'rgba(255,111,158,.6)'; ctx.lineWidth = 2;
  if (boss.pattern === 'beam') for (const lane of beamLanes()) {
    if (firing) { ctx.fillStyle = '#ff6f9e'; ctx.fillRect(lane.x - lane.width / 2, boss.y, lane.width, H); ctx.fillStyle = '#d6f8ff'; ctx.fillRect(lane.x - lane.width / 5, boss.y, lane.width / 2.5, H); }
    else { ctx.fillRect(lane.x - lane.width / 2, boss.y, lane.width, H); ctx.strokeRect(lane.x - lane.width / 2, boss.y, lane.width, H); }
  } else if (!firing && boss.pattern === 'curtain') {
    ctx.fillRect(0, boss.y + 60, boss.gap - 76, H); ctx.fillRect(boss.gap + 76, boss.y + 60, W, H);
  } else if (!firing) {
    ctx.beginPath();
    for (const from of emitters()) for (const angle of fanAngles()) { ctx.moveTo(from.x, from.y + 34); ctx.lineTo(from.x + Math.tan(angle) * (H - from.y - 34), H); }
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

function drawWeaver(enemy) {
  ctx.fillStyle = 'rgba(185,140,255,.3)';
  for (let t = 0; t < Math.PI * 2 / .6; t += .09) { const p = weaverPath(t, enemy.direction); ctx.fillRect(p.x, p.y, 2, 2); }
  ctx.fillStyle = enemy.flash > 0 ? '#d6f8ff' : '#b98cff';
  ctx.beginPath(); ctx.moveTo(enemy.x, enemy.y + 16); ctx.lineTo(enemy.x - 22, enemy.y - 13); ctx.lineTo(enemy.x, enemy.y - 5); ctx.lineTo(enemy.x + 22, enemy.y - 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = enemy.warning ? '#ff6f9e' : '#071018'; const size = enemy.warning ? 12 : 6; ctx.fillRect(enemy.x - size / 2, enemy.y + 2 - size / 2, size, size);
}

function drawBoss() {
  const { core, nodes, y } = boss, exposed = coreExposed();
  ctx.fillStyle = '#314455'; ctx.fillRect(core.x - 165, y - 9, 330, 18);
  ctx.fillStyle = '#1c2e3d'; ctx.beginPath(); ctx.moveTo(core.x - 70, y - 55); ctx.lineTo(core.x + 70, y - 55); ctx.lineTo(core.x + 52, y + 46); ctx.lineTo(core.x - 52, y + 46); ctx.closePath(); ctx.fill();
  for (const node of nodes) {
    ctx.fillStyle = !node.alive ? '#1c2e3d' : node.flash > 0 ? '#d6f8ff' : '#ffb35c'; ctx.fillRect(node.x - 31, y - 31, 62, 62);
    ctx.fillStyle = '#071018'; ctx.fillRect(node.x - 14, y - 14, 28, 28);
    if (node.alive) drawBar(node.x - 31, y - 45, 62, node.hp / node.maxHp, '#ffb35c');
  }
  ctx.fillStyle = !exposed ? '#526b7b' : core.flash > 0 ? '#d6f8ff' : '#ff6f9e'; ctx.beginPath(); ctx.arc(core.x, y, 30, 0, Math.PI * 2); ctx.fill();
  if (exposed) drawBar(core.x - 60, y - 70, 120, core.hp / core.maxHp, '#ff6f9e');
  else { ctx.strokeStyle = '#61f4ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(core.x, y, 38, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1; }
}

function drawBar(x, y, width, ratio, color) { ctx.fillStyle = '#314455'; ctx.fillRect(x, y, width, 5); ctx.fillStyle = color; ctx.fillRect(x, y, width * Math.max(0, ratio), 5); }

function drawDrone() {
  const ready = drone.recharge <= 0;
  ctx.strokeStyle = ctx.fillStyle = ready ? '#61f4ff' : '#526b7b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(drone.x, drone.y + 8, 17, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(drone.x, drone.y + 3, 6, 0, Math.PI * 2); ctx.fill();
}

function drawCharge() {
  const level = chargeLevel(), full = chargeLevels[2].time, left = player.x - 30, y = player.y + 28;
  if (player.charge < .15) return;
  drawBar(left, y, 60, Math.min(1, player.charge / full), level ? chargeLevels[level - 1].color : '#7597a8');
  ctx.fillStyle = '#071018'; chargeLevels.slice(0, 2).forEach(l => ctx.fillRect(left + 60 * l.time / full - 1, y, 2, 5));
  if (level) { ctx.fillStyle = chargeLevels[level - 1].color; ctx.beginPath(); ctx.arc(player.x, player.y - 20, 3 + level * 3, 0, Math.PI * 2); ctx.fill(); }
}

function drawBanner() {
  let text = '', color = '#61f4ff';
  if (encounter.stage === 'intro') text = 'HOLD SPACE TO CHARGE / SHIFT LAUNCHES THE DRONE';
  else if (encounter.stage === 'approach') { text = 'WARNING / HEAVY CONTACT'; color = '#ff6f9e'; }
  else if (encounter.stage === 'boss' && boss.phase === 'warning') { text = `WARNING / ${patternNames[boss.pattern]}`; color = '#ff6f9e'; }
  else if (encounter.stage === 'boss' && !boss.pattern) text = coreExposed() ? 'CORE EXPOSED' : 'BREAK BOTH SIDE NODES';
  if (!text || state === 'paused') return; // the pause message takes the same spot
  ctx.font = "700 20px 'Space Mono', monospace"; ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.fillText(text, W / 2, 300);
}

function loop(now) { if (state !== 'playing') return; const dt = Math.min((now - lastTime) / 1000, .04); lastTime = now; update(dt); draw(); if (state === 'playing') requestAnimationFrame(loop); }
const endHeadings = { 'MISSION FAILED': 'GAME<span>//</span>OVER', 'THE LINE BROKE': 'BREACH<span>//</span>ED', 'CORE DESTROYED': 'CORE<span>//</span>DOWN' };
function endGame(title) {
  state = 'over';
  document.querySelector('.message h1').innerHTML = endHeadings[title];
  document.querySelector('.message p:not(.eyebrow)').textContent = `Final score: ${String(score).padStart(6, '0')}`;
  startButton.textContent = mode === 'mission' ? 'PLAY AGAIN' : 'START MISSION';
  encounterButton.textContent = mode === 'encounter' ? 'FIGHT AGAIN' : 'BOSS ENCOUNTER';
  message.classList.remove('hidden');
}

function drawPaused() {
  ctx.fillStyle = 'rgba(5,13,20,.72)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d6f8ff'; ctx.font = "800 84px 'Syne', sans-serif"; ctx.fillText('PAUSED', W / 2, H / 2 - 20);
  ctx.fillStyle = '#61f4ff'; ctx.font = "700 20px 'Space Mono', monospace"; ctx.fillText('PRESS P TO RESUME', W / 2, H / 2 + 50);
  ctx.restore();
}

function togglePause() {
  if (state === 'playing') { state = 'paused'; draw(); drawPaused(); }
  else if (state === 'paused') { state = 'playing'; lastTime = performance.now(); requestAnimationFrame(loop); }
}

// Shift turns 'a' into 'A', and so does Caps Lock, so letters are stored lowercase or a held key would stick when the drone is launched.
const keyName = event => event.key.length === 1 ? event.key.toLowerCase() : event.key;
window.addEventListener('keydown', event => {
  const key = keyName(event);
  keys.add(key);
  if (['ArrowLeft', 'ArrowRight', ' '].includes(key)) event.preventDefault();
  if (event.repeat) return;
  if (mode === 'encounter' && state === 'playing') encounterKeyDown(key);
  if (key === 'p') togglePause();
});
window.addEventListener('keyup', event => keys.delete(keyName(event)));
window.addEventListener('blur', () => keys.clear());
startButton.addEventListener('click', () => resetGame('mission'));
encounterButton.addEventListener('click', () => resetGame('encounter'));
initScene();
draw();
