// Overlay bootstrap: settings, sockets, audio and the game loop.
// Rules live in gameEngine.js, drawing in stage3d/ (Three.js r188, WebGL2), texts and panels in hud.js.
import { SoundFXController } from './soundFx.js?v=30';
import { AIVoiceController } from './aiVoice.js?v=30';
import { TetBanhChungGame } from './gameEngine.js?v=30';
import { Hud } from './hud.js?v=30';
import { Stage3D } from './stage3d/stage.js?v=30';

const params = new URLSearchParams(window.location.search);
const isPreview = params.get('preview') === '1';
const isMuted = params.get('muted') === '1';
/** A query parameter wins over the saved setting; null means "follow the dashboard". */
const flag = (name) => (params.has(name) ? params.get(name) === '1' : null);
const forced = { transparentBg: flag('transparent'), showComments: flag('chat'), autoLive: flag('auto') };

const stageContainer = document.getElementById('stageContainer');
const canvas = document.getElementById('gameCanvas');

if (forced.transparentBg) document.body.classList.add('is-transparent');

let settings = {
  transparentBg: false, autoLive: false, showComments: false, showGiftToasts: true, showAiCaption: true, showLeaderboard: true, showGiftLegend: true, autoRestart: true,
  petalLevel: 'low', renderQuality: 'auto', layout: {}
};

// ---------------------------------------------------------------- pieces

/** Stand-in when WebGL 2 is missing, so the rules, the HUD and the sound still run. */
const flatStage = {
  frame() {}, on() {}, resize() {}, setQuality() {}, setTransparent() {}, setPetals() {},
  project: () => ({ x: 0, y: 0, on: false }), throneLabel: () => ({ x: 0, y: 0, on: false }), fps: 0, tierName: 'off'
};
let stage = flatStage;
let game = null;

const hud = new Hud({ onRestart: () => game?.resetGame() });
if (params.has('safeTop')) hud.safeTop = Math.round((Math.max(0, Math.min(35, Number(params.get('safeTop')) || 0)) / 100) * 682);

const soundFx = new SoundFXController();
soundFx.setMuted(isMuted);

const aiVoice = new AIVoiceController({
  muted: isMuted,
  onCaptionShow: (text, tag) => hud.caption(text, tag),
  onCaptionHide: () => hud.hideCaption(),
  onSpeakingChange: (speaking) => soundFx.setBgmDucking(speaking)
});

/** The script is always readable: spoken when the AI voice is on, captioned in silence when it is off. */
function say({ key, text, mood, priority }) {
  if (aiVoice.enabled) aiVoice.enqueue(text, mood, priority);
  else if (GIFT_SOUND[key]) return; // the toast or the headline already thanks the sender
  else if (priority || !hud.captionBusy) hud.caption(text, 'MC BẾP LÀNG', Math.max(2.4, Math.min(5.2, text.length * 0.058)));
}

const GIFT_SOUND = {
  firecracker: 'cracker', lion: 'lion', carp: 'heal', fireworks: 'firework', dragon: 'dragon',
  traffic_rush: 'horn', auntie: 'boss', boss_kpi: 'boss', mecha_nian: 'boss', blackout: 'blackout'
};

function playFor(type, e) {
  switch (type) {
    case 'gift': soundFx.play(GIFT_SOUND[e.action]); break;
    case 'impact': if (e.kind === 'cracker') soundFx.play('pop'); break;
    case 'potHit': soundFx.play(e.shield ? 'shield' : 'thud'); break;
    case 'bossSpawn': soundFx.play('boss'); break;
    case 'enemyDown': if (e.boss) soundFx.play('firework'); break;
    case 'burst': soundFx.play('burst'); break;
    case 'level': soundFx.play('level'); break;
    case 'follow': soundFx.play('follow'); break;
    case 'share': soundFx.play('share'); break;
    case 'throne': if (e.prev) soundFx.play('throne'); break;
    case 'yard': if (e.level > 0) soundFx.play('throne'); break;
    case 'act': if (e.index > 0) soundFx.play('lion'); break;
    case 'sos': soundFx.play(e.state === 'on' ? 'sos' : e.state === 'saved' ? 'throne' : ''); break;
    case 'fortune': soundFx.play('fortune'); break;
    case 'quiz': soundFx.play({ open: 'quiz', reveal: 'answer' }[e.phase]); break;
    case 'countdown': soundFx.play('countdown'); break;
    case 'victory': soundFx.play('gong'); break;
    case 'defeat': soundFx.play('defeat'); break;
    default: break;
  }
}

function handle(type, e) {
  if (type === 'mc') say(e);
  else if (type === 'botChat') hud.chat({ name: e.who.name, text: e.text });
  else {
    stage.on(type, e, game);
    hud.on(type, e, game, stage);
    playFor(type, e);
  }
}

// ---------------------------------------------------------------- settings

function applyStageSettings(raw) {
  if (!raw || typeof raw !== 'object') return;
  settings = { ...settings, ...raw };
  const effective = { ...settings };
  for (const [key, value] of Object.entries(forced)) if (value !== null) effective[key] = value;

  game.applySettings(effective);
  document.body.classList.toggle('is-transparent', Boolean(effective.transparentBg));
  stage.setTransparent(Boolean(effective.transparentBg));
  stage.setQuality(params.get('quality') || effective.renderQuality);
  stage.setPetals(effective.petalLevel);
  hud.applySettings(effective, { comments: Boolean(effective.showComments) });

  if (typeof raw.sfxEnabled === 'boolean') soundFx.setEnabled(raw.sfxEnabled);
  if (raw.sfxVolume !== undefined) soundFx.setVolume(raw.sfxVolume);
  if (raw.bgmTrack !== undefined || raw.bgmCustomUrl !== undefined) {
    soundFx.setBgmTrack(settings.bgmTrack || 'tet_remix', settings.bgmCustomUrl);
  }
  if (typeof raw.bgmEnabled === 'boolean') soundFx.setBgmEnabled(raw.bgmEnabled);
  if (raw.bgmVolume !== undefined) soundFx.setBgmVolume(raw.bgmVolume);

  if (typeof raw.aiVoiceEnabled === 'boolean') aiVoice.setEnabled(raw.aiVoiceEnabled, false);
  if (raw.voiceName) aiVoice.setVoice(raw.voiceName);
  if (raw.voiceVolume !== undefined) aiVoice.setVolume(raw.voiceVolume);
}

// ---------------------------------------------------------------- live events

const whoOf = (evt) => ({ id: evt.uniqueId || '', name: evt.user || 'Người Xem', avatarUrl: evt.avatarUrl || '' });

function onAction(evt) {
  if (!evt?.action) return;
  const who = whoOf(evt);
  if (evt.action === 'like') game.handleLike(who, evt.likeCount || 1);
  else if (evt.action === 'follow') game.handleFollow(who);
  else if (evt.action === 'share') game.handleShare(who);
  else {
    game.handleGift(who, {
      action: evt.action, twin: evt.twin || '', coins: evt.coins, count: evt.count || 1, comboCount: evt.comboCount || 0, giftName: evt.giftName || '', giftIcon: evt.giftIcon || ''
    });
  }
}

function onChat(evt) {
  if (!evt?.text) return;
  const who = whoOf(evt);
  if (!evt.isHost) game.handleChat(who, evt.text);
  hud.chat({ name: who.name, avatarUrl: who.avatarUrl, text: evt.text, isHost: Boolean(evt.isHost), level: evt.isHost ? 0 : game.viewer(who).level });
}

function onControl(cmd) {
  const p = cmd?.payload || {};
  switch (cmd?.type) {
    case 'restart': game.resetGame(); break;
    case 'resetStats': game.resetRoundStats(); break;
    case 'resetSession': game.resetSession(); break;
    case 'quiz': game.openQuiz(true); break;
    case 'autoLive': applyStageSettings({ autoLive: Boolean(p.enabled) }); break;
    case 'transparentBg': applyStageSettings({ transparentBg: Boolean(p.enabled) }); break;
    case 'sfx': soundFx.setEnabled(Boolean(p.enabled)); break;
    case 'bgm': soundFx.setBgmEnabled(Boolean(p.enabled)); break;
    case 'aiVoice': aiVoice.setEnabled(Boolean(p.enabled), Boolean(p.announce) && !isPreview); break;
    case 'voiceChange': aiVoice.setVoice(p.voiceName); break;
    case 'speak':
      if (!p.text) break;
      if (!aiVoice.enabled) aiVoice.setEnabled(true, false);
      aiVoice.enqueue(p.text, p.mood || 'sarcastic', true);
      hud.chat({ name: 'MC AI', text: p.text, isHost: true });
      break;
    default: break;
  }
}

function connect() {
  const socket = typeof window.io === 'function' ? window.io() : null;
  if (!socket) return;
  socket.on('stage:settings', applyStageSettings);
  socket.on('gift:legend', (legend) => hud.setLegend(legend?.items));
  socket.on('game:action', onAction);
  socket.on('game:chat', onChat);
  socket.on('game:viewer_join', (evt) => { if (evt?.user) game.handleJoin(whoOf(evt)); });
  socket.on('tiktok:status', (s) => { if (s) game.setStreamMetrics({ viewerCount: s.viewerCount, totalLikes: s.totalLikes }); });
  socket.on('game:control', onControl);
  if (!isPreview) {
    setInterval(() => {
      socket.emit('overlay:telemetry', { ...game.getTelemetry(), fps: Math.round(stage.fps), renderTier: stage.tierName });
    }, 500);
  }
}

// ---------------------------------------------------------------- start

const nextPaint = () => new Promise((done) => { requestAnimationFrame(() => setTimeout(done, 0)); });

/** Signs and banners are painted into textures once, so the display fonts must be in before the build. */
async function loadFonts() {
  if (!document.fonts) return;
  const wanted = ["400 40px 'Dela Gothic One'", "800 40px 'Be Vietnam Pro'", "700 40px 'Be Vietnam Pro'"].map((f) => document.fonts.load(f, 'TẾT Ế ạ ươ'));
  await Promise.race([Promise.allSettled(wanted), new Promise((done) => { setTimeout(done, 3000); })]);
}

function buildStage() {
  try {
    const s = new Stage3D(canvas);
    s.build();
    stage = s;
  } catch (err) {
    console.error('[overlay] 3D stage unavailable:', err);
    canvas.hidden = true;
    document.getElementById('poster').hidden = Boolean(forced.transparentBg);
  }
}

function resize() {
  hud.resize(stageContainer);
  stage.resize();
}

async function start() {
  hud.resize(stageContainer);
  await loadFonts();
  await nextPaint();
  buildStage();

  const early = [];
  game = new TetBanhChungGame({
    storage: window.localStorage,
    settings: { autoLive: Boolean(forced.autoLive) },
    onEvent: (type, e) => (game ? handle(type, e) : early.push([type, e]))
  });
  for (const [type, e] of early) handle(type, e);
  if (game.yardLevel > 0) stage.on('yard', { level: game.yardLevel, quiet: true }, game);

  applyStageSettings({ ...settings });
  resize();
  window.addEventListener('resize', resize);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(stageContainer);

  canvas.addEventListener('pointerdown', () => game.handleLike({ id: 'host', name: 'Chủ Phòng' }, 1));
  if (!isMuted) {
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => soundFx.unlockIfNeeded(), { passive: true });
  }

  let last = performance.now();
  let failed = false;
  const loop = (now) => {
    // Scheduled first: one bad frame must never end the broadcast.
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(0.5, (now - last) / 1000));
    last = now;
    try {
      for (let left = Math.min(dt, 0.25); left > 1e-4; left -= 0.05) game.update(Math.min(left, 0.05));
      stage.frame(game, dt);
      hud.tick(Math.min(dt, 0.25), game, stage);
    } catch (err) {
      if (!failed) console.error('[overlay] frame failed:', err);
      failed = true;
    }
  };
  requestAnimationFrame(loop);
  await nextPaint();
  document.getElementById('loader').classList.add('is-done');

  fetch('/api/settings').then((r) => (r.ok ? r.json() : null)).then((d) => applyStageSettings(d?.settings)).catch(() => {});
  fetch('/api/gift-map').then((r) => (r.ok ? r.json() : null)).then((d) => hud.setLegend(d?.legend?.items)).catch(() => {});
  connect();
  // Handle for the automated screenshots and for debugging from the console.
  window.__tet = { game, hud, get stage() { return stage; }, soundFx, aiVoice };
}

start();
