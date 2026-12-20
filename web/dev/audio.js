// Developer page for the procedural audio system (not shipped in the game UI).
import { audio, renderOffline, STYLE_IDS, TRACK_IDS, SFX_NAMES } from '../js/audio.js';

const $ = (id) => document.getElementById(id);
// default campaign mapping used for this page only (the game passes its own)
const SCENE_STYLE = ['jazz', 'pastoral', 'chanson', 'chiptune', 'cozy', 'tropical', 'folk', 'tribal', 'lounge', 'steam'];
const BOSS_STYLE = { 10: 'folk', 20: 'tropical', 30: 'steam', 40: 'lounge' };
export function levelStyle(l) { return BOSS_STYLE[l] || SCENE_STYLE[(l - 1) % 10]; }

function btn(parent, label, fn, cls) {
  const b = document.createElement('button');
  b.textContent = label;
  if (cls) b.className = cls;
  b.addEventListener('click', () => { audio.unlock(); fn(); });
  parent.appendChild(b);
  return b;
}

for (const id of TRACK_IDS) btn($('tracks'), id, () => audio.playTrack(id));
for (const s of STYLE_IDS) btn($('styles'), s, () => audio.playStyle(s, 1));
for (const s of STYLE_IDS) btn($('previews'), 'preview ' + s, () => audio.preview(s));
for (let l = 1; l <= 40; l++) {
  const boss = l % 10 === 0;
  btn($('levels'), `L${l} ${levelStyle(l)}`, () => audio.playLevel(l, levelStyle(l), boss), l === 40 ? 'mega' : boss ? 'boss' : '');
}
for (const n of SFX_NAMES) btn($('sfx'), n, () => audio.sfx(n, { pan: +$('pan').value, pitch: +$('pitch').value }));

$('unlock').addEventListener('click', () => audio.unlock());
$('stop').addEventListener('click', () => audio.stopMusic(1));
$('mute').addEventListener('change', (e) => audio.setMuted(e.target.checked));
const vols = () => audio.setVolumes({ master: +$('vMaster').value, music: +$('vMusic').value, sfx: +$('vSfx').value });
for (const id of ['vMaster', 'vMusic', 'vSfx']) $(id).addEventListener('input', vols);
$('intensity').addEventListener('input', (e) => audio.setIntensity(+e.target.value));
window.addEventListener('keydown', () => audio.unlock(), { once: true });

setInterval(() => { $('stats').textContent = JSON.stringify(audio.stats(), null, 1); }, 500);

/** Render every track/style/level/sfx offline and check levels. Exposed for Playwright. */
async function runAll(opts = {}) {
  const out = [];
  const log = (s) => { $('results').textContent += s + '\n'; };
  $('results').textContent = '';
  const secs = opts.seconds || 10;
  const jobs = [];
  for (const id of TRACK_IDS) jobs.push({ kind: 'track', id, label: 'track ' + id });
  for (const s of STYLE_IDS) jobs.push({ kind: 'style', style: s, label: 'style ' + s });
  for (let l = 1; l <= 40; l++) jobs.push({ kind: 'level', level: l, style: levelStyle(l), boss: l % 10 === 0, label: 'level ' + l });
  if (opts.intensity) for (const s of STYLE_IDS) jobs.push({ kind: 'style', style: s, intensity: 1, label: 'style ' + s + ' @intensity 1' });
  for (const n of SFX_NAMES) jobs.push({ kind: 'sfx', name: n, label: 'sfx ' + n, seconds: n === 'thunder' ? 4 : 3 });
  for (const j of jobs) {
    const res = await renderOffline({ seconds: secs, sampleRate: opts.sampleRate || 22050, ...j });
    const okPeak = res.peak < 1 && res.peak > 0.02;
    const okRms = j.kind === 'sfx' ? res.rms > 0.0003 : res.rms > 0.02 && res.rms < 0.35;
    const okGap = j.kind === 'sfx' ? true : res.silentWindows <= 2;
    const ok = okPeak && okRms && okGap;
    const row = { label: j.label, ok, peak: +res.peak.toFixed(3), rms: +res.rms.toFixed(4), minWin: +res.minWindowRms.toFixed(4), silent: res.silentWindows, voices: res.voicesTotal, left: res.voicesActive, song: res.song && `${res.song.key} ${res.song.mode} ${res.song.tempo}bpm ${res.song.parts.lead}/${res.song.parts.comp}` };
    out.push(row);
    log(`${ok ? 'OK  ' : 'FAIL'} ${row.label.padEnd(28)} peak ${row.peak.toFixed(3)} rms ${row.rms.toFixed(4)} minWin ${row.minWin.toFixed(4)} voices ${row.voices} ${row.song || ''}`);
  }
  window.__audioTestResults = out;
  return out;
}
window.__audioLab = { audio, runAll, renderOffline, levelStyle };
$('runTests').addEventListener('click', () => runAll());
