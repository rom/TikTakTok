// DOM user interface: screens, dialogs, HUD, speech bubbles, banners.
// Built with a tiny element helper; all text goes through i18n.
import { t, tr, getLanguage, setLanguage, detectLanguage, LANGS, num, dateFmt } from './i18n.js';
import { VARIANTS, VARIANT_IDS, X, O } from './engine.js';
import * as C from './campaign.js';
import { CHARACTERS, REGULAR, BOSSES } from './art/characters.js';
import { Character } from './art/character.js';
import { SCENES, SCENE_IDS } from './art/scenes.js';
import { THEMES, THEME_IDS } from './themes.js';
import { ACTIONS, DEFAULT_KEYS } from './store.js';
import { keyLabel } from './input.js';
import { audio } from './audio.js';
import * as corner from './langflags.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Element builder: h('div.card#id', {onclick, class, ...}, children...) */
export function h(tag, attrs, ...kids) {
  const m = tag.trim().replace(/\s+/g, '.').match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
  if (!m) throw new Error('h: bad tag ' + tag);
  const el = document.createElement(m[1] || 'div');
  for (const p of (m[2] || '').match(/[.#][\w-]+/g) || []) { if (p[0] === '.') el.classList.add(p.slice(1)); else el.id = p.slice(1); }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const svgNS = 'http://www.w3.org/2000/svg';
function svg(markup, cls) {
  const d = new DOMParser().parseFromString(`<svg xmlns="${svgNS}" ${markup}</svg>`, 'image/svg+xml').documentElement;
  if (cls) d.setAttribute('class', cls);
  return document.importNode(d, true);
}

const FLAGS = {
  en: 'viewBox="0 0 60 36"><clipPath id="c"><rect width="60" height="36" rx="4"/></clipPath><g clip-path="url(#c)"><rect width="60" height="36" fill="#012169"/><path d="M0,0 60,36M60,0 0,36" stroke="#fff" stroke-width="7"/><path d="M0,0 60,36M60,0 0,36" stroke="#C8102E" stroke-width="3"/><path d="M30,0v36M0,18h60" stroke="#fff" stroke-width="11"/><path d="M30,0v36M0,18h60" stroke="#C8102E" stroke-width="6"/></g>',
  sv: 'viewBox="0 0 60 36"><clipPath id="d"><rect width="60" height="36" rx="4"/></clipPath><g clip-path="url(#d)"><rect width="60" height="36" fill="#006AA7"/><path d="M0,18h60M22,0v36" stroke="#FECC00" stroke-width="7"/></g>',
};

function pickLanguage(app, l) {
  app.store.settings.language = l; app.store.save(); setLanguage(l); app.sfx('select');
}

/** The flags in the top right corner of the screens and dialogs. */
export function mountFlags(app) {
  corner.mountFlags({ en: 'English', sv: 'Svenska' }, (l) => svg(FLAGS[l]), (l) => pickLanguage(app, l));
  corner.showFlags(true);
}

/** Language flag buttons with names, for the settings. */
function flags(app) {
  return h('div.flags.big', { role: 'group', 'aria-label': t('settings.language') },
    LANGS.map((l) => h('button.flag' + (getLanguage() === l ? '.on' : ''), {
      title: t('lang.' + l), 'aria-label': t('lang.' + l), 'aria-pressed': String(getLanguage() === l),
      onclick: () => pickLanguage(app, l),
    }, svg(FLAGS[l]), h('span', t('lang.short.' + l)))));
}

// ------------------------------------------------------------ screen management

let current = null;   // {name, build, opts}
let dialogStack = [];

function root() { return $('#ui'); }

function mount(app, name, build, opts = {}) {
  current = { name, build, opts };
  app.screen = name;
  const r = root();
  r.replaceChildren();
  dialogStack = [];
  const el = build(app, opts);
  el.classList.add('screen', 'screen-' + name);
  r.append(el);
  focusFirst(el);
}

function focusFirst(el) {
  requestAnimationFrame(() => {
    const f = el.querySelector('[autofocus]') || el.querySelector('button:not([disabled]), input, select');
    if (f) f.focus({ preventScroll: true });
  });
}

/** Re-render the current screen, or the game's HUD, and the dialogs on it (language change). */
export function refresh(app) {
  const dialogs = dialogStack;
  if (app.match) hud(app, app.match);
  else if (current) mount(app, current.name, current.build, current.opts);
  for (const d of dialogs) d.reopen();
}

export function hideAll() { $('#ui').hidden = true; $('#hud').hidden = true; }
export function showAll() { $('#ui').hidden = false; $('#hud').hidden = false; }

export function open(app, name, opts) {
  const map = { title, campaign, quick, duo, settings, help, scores };
  (map[name] || title)(app, opts);
}

// ------------------------------------------------------------ dialogs

function dialog(app, cls, content, { onClose, reopen } = {}) {
  const back = h('div.dialog-back', { onclick: (e) => { if (e.target === back && onClose !== false) closeDialog(); } });
  const d = h('div.dialog.' + cls, { role: 'dialog', 'aria-modal': 'true' }, content);
  back.append(d);
  root().append(back);
  dialogStack.push({ el: back, onClose, reopen });
  focusFirst(d);
  app.sfx('whoosh');
  return d;
}
export function closeDialog() {
  const d = dialogStack.pop();
  if (!d) return;
  d.el.classList.add('closing');
  setTimeout(() => d.el.remove(), 180);
  if (typeof d.onClose === 'function') d.onClose();
}
const hasDialog = () => dialogStack.length > 0;

// ------------------------------------------------------------ keyboard navigation in menus

export function handleAction(app, a) {
  const playing = app.match && app.mode === 'play';
  if (playing && !hasDialog()) return false;
  const scope = hasDialog() ? dialogStack[dialogStack.length - 1].el : root();
  if (a === 'pause') {
    if (hasDialog()) { if (dialogStack[dialogStack.length - 1].onClose !== false) { closeDialog(); app.sfx('back'); } return true; }
    if (current && current.name !== 'title' && !playing) { app.sfx('back'); title(app); return true; }
    return true;
  }
  if (['up', 'down', 'left', 'right'].includes(a)) {
    const items = $$('button:not([disabled]), input, select, [tabindex="0"]', scope).filter((e) => e.offsetParent !== null);
    if (!items.length) return true;
    const cur = document.activeElement;
    if (cur && cur.tagName === 'INPUT' && cur.type === 'range' && (a === 'left' || a === 'right')) return false;
    let i = items.indexOf(cur);
    if (i < 0) { items[0].focus(); return true; }
    // spatial navigation
    const r0 = cur.getBoundingClientRect();
    const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bd = Infinity;
    for (const el of items) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dx = x - cx, dy = y - cy;
      const ok = a === 'up' ? dy < -4 : a === 'down' ? dy > 4 : a === 'left' ? dx < -4 : dx > 4;
      if (!ok) continue;
      const d = (a === 'up' || a === 'down') ? Math.abs(dy) + Math.abs(dx) * 2.5 : Math.abs(dx) + Math.abs(dy) * 2.5;
      if (d < bd) { bd = d; best = el; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); app.sfx('hover'); }
    return true;
  }
  if (a === 'place') {
    const cur = document.activeElement;
    if (cur && scope.contains(cur) && cur.tagName === 'BUTTON') { cur.click(); return true; }
    return true;
  }
  return !playing;
}

// ------------------------------------------------------------ common bits

function btn(label, onclick, opts = {}) {
  return h('button.btn' + (opts.cls ? '.' + opts.cls.trim().split(/\s+/).join('.') : ''), {
    onclick: (e) => { audio.unlock?.(); onclick(e); }, disabled: opts.disabled, title: opts.title, autofocus: opts.autofocus,
    onmouseenter: (e) => e.currentTarget.focus({ preventScroll: true }), onfocus: () => { try { audio.sfx('hover', { vol: 0.4 }); } catch { /* */ } },
  }, opts.icon ? h('span.icon', opts.icon) : null, h('span.label', label), opts.badge != null ? h('span.badge', String(opts.badge)) : null);
}
function backBtn(app, to = title) { return btn(t('ui.back'), () => { app.sfx('back'); to(app); }, { icon: '‹', cls: 'back' }); }
function header(app, titleText, to) {
  return h('header.bar', backBtn(app, to), h('h2', titleText));
}
function seg(options, value, onchange, cls = '') {
  return h('div.seg' + (cls ? '.' + cls : ''), { role: 'radiogroup' }, options.map(([v, label]) =>
    h('button' + (v === value ? '.on' : ''), { role: 'radio', 'aria-checked': String(v === value), onclick: (e) => {
      $$('button', e.currentTarget.parentNode).forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-checked', 'false'); });
      e.currentTarget.classList.add('on'); e.currentTarget.setAttribute('aria-checked', 'true');
      try { audio.sfx('toggle'); } catch { /* */ }
      onchange(v);
    } }, label)));
}
function row(label, control, hint) { return h('div.row', h('label', label, hint ? h('small', hint) : null), h('div.ctl', control)); }
function markSvg(mark) {
  return mark === X ? svg('viewBox="0 0 40 40"><path d="M9 9 31 31M31 9 9 31" stroke="currentColor" stroke-width="6" stroke-linecap="round" fill="none"/>', 'mk mk-x')
    : svg('viewBox="0 0 40 40"><circle cx="20" cy="20" r="11" stroke="currentColor" stroke-width="6" fill="none"/>', 'mk mk-o');
}

/** A small canvas showing a character portrait (static, drawn once). */
function portrait(id, size = 96, mood = 'idle', opts = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = h('canvas.portrait', { width: Math.round(size * dpr), height: Math.round(size * dpr), 'aria-hidden': 'true' });
  c.style.width = size + 'px'; c.style.height = size + 'px';
  try {
    const ch = new Character(id, { quality: 2 });
    ch.s.t = 1.3; ch.s.mood = mood; ch.s.moodT = 3;
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    if (opts.full) ch.draw(x, size / 2, size * 0.97, size * 0.92);
    else ch.portrait(x, size / 2, size / 2, size / 2);
  } catch (e) { console.error(e); }
  return c;
}

// ------------------------------------------------------------ title

export function title(app, opts = {}) {
  app.mode = 'menu';
  app.stopMatch?.();
  app.stage.set(['club', 'lounge', 'station', 'gameroom', 'beach'][Math.floor(Date.now() / 60000) % 5], 'night', 3);
  app.setCharacters(...pickPair(app));
  app.layout();
  try { audio.playTrack('title'); } catch { /* */ }
  mount(app, 'title', () => {
    const items = [];
    if (opts.pressStart) {
      return h('div', h('div.logo-wrap', logo()), h('div.press', btn(t('title.pressStart'), async () => {
        audio.unlock(); app.store.progress.introSeen = true; app.store.save();
        await app.film('intro'); title(app);
      }, { autofocus: true, cls: 'big' }), btn(t('title.skipIntro'), () => { app.store.progress.introSeen = true; app.store.save(); title(app); }, { cls: 'ghost' })));
    }
    const run = app.store.progress.run;
    items.push(btn(run ? t('menu.continue', { n: run.level }) : t('menu.campaign'), () => campaign(app), { icon: '★', autofocus: true, cls: 'primary' }));
    items.push(btn(t('menu.quick'), () => quick(app), { icon: '✕' }));
    items.push(btn(t('menu.duo'), () => duo(app), { icon: '◯' }));
    items.push(btn(t('menu.demo'), () => app.startDemo(), { icon: '▶' }));
    items.push(btn(t('menu.scores'), () => scores(app), { icon: '🏆' }));
    items.push(btn(t('menu.settings'), () => settings(app), { icon: '⚙' }));
    items.push(btn(t('menu.help'), () => help(app), { icon: '?' }));
    if (app.canExit) items.push(btn(app.framed ? t('menu.exitArcade') : t('menu.exit'), () => app.exit(), { icon: '⏏', cls: 'ghost' }));
    const st = app.store.progress.stats, rk = C.rank(st.xp);
    return h('div',
      h('div.logo-wrap', logo(), h('p.tagline', t('app.tagline'))),
      h('nav.menu.glass', items),
      h('div.title-foot',
        h('span.rankchip', h('b', t('rank.' + rk.key)), ' · ', t('stat.xp'), ' ', num(st.xp)),
        h('span', app.framed ? t('title.holdEsc') : t('title.keys')),
        h('span.ver', 'v' + (app.server.version || 'dev'))));
  }, opts);
}

function pickPair(app) {
  const r = REGULAR.slice().sort(() => Math.random() - 0.5);
  return [app.store.settings.avatar || r[0], r.find((x) => x !== app.store.settings.avatar)];
}

export function logo() {
  const word = 'TikTakTok';
  return h('h1.logo', { 'aria-label': 'TikTakTok' }, [...word].map((ch, i) => {
    const s = h('span', { 'aria-hidden': 'true', class: ch === 'T' ? 'cap' : (i === 1 || i === 7 ? 'x' : i === 4 ? 'o' : '') }, ch);
    s.style.animationDelay = (i * 0.07) + 's';
    return s;
  }));
}

// ------------------------------------------------------------ campaign

export function campaign(app, opts = {}) {
  app.stage.set('station', 'day', 5);
  const p = app.store.progress;
  mount(app, 'campaign', () => {
    const st = p.stats, rk = C.rank(st.xp), run = p.run;
    const chapter = opts.chapter || Math.min(4, Math.ceil((run ? run.level : p.unlocked) / 10));
    const stats = h('aside.stats.glass',
      h('div.avatar', portrait(app.store.settings.avatar || 'pixel', 84), h('div', h('b', app.store.settings.name || t('hud.you')), h('small', t('rank.' + rk.key)))),
      h('div.xpbar', h('i', { style: { width: Math.round(rk.progress * 100) + '%' } }), h('span', t('stat.xp') + ' ' + num(st.xp) + (rk.next ? ' / ' + num(rk.next) : ''))),
      h('ul.statlist',
        h('li', h('span', '⚡ ' + t('stat.stamina')), h('b', st.stamina)),
        h('li', h('span', '💪 ' + t('stat.strength')), h('b', st.strength)),
        h('li', h('span', '♥ ' + t('stat.hearts')), h('b', C.hearts(st))),
        h('li', h('span', '✦ ' + t('stat.damage')), h('b', C.damage(st))),
        h('li', h('span', '💡 ' + t('stat.hints')), h('b', C.hints(st))),
        h('li', h('span', '↶ ' + t('stat.undos')), h('b', C.undos(st)))),
      run ? h('div.run',
        h('h3', t('run.title')),
        h('p', t('difficulty.' + run.difficulty) + ' · ' + t('run.score') + ' ', h('b', num(run.score))),
        h('p', t('run.lives') + ' ', h('b.hearts', '★'.repeat(Math.max(0, run.lives)))),
        btn(t('run.play', { n: run.level }), () => briefing(app, run.level), { cls: 'primary', autofocus: true }),
        btn(t('run.end'), () => confirmEndRun(app), { cls: 'ghost' }))
        : h('div.run', h('h3', t('run.none')), h('p', t('run.pick')),
          btn(t('run.new'), () => newRunDialog(app, 1), { cls: 'primary', autofocus: true }),
          p.unlocked > 1 ? btn(t('run.from', { n: p.unlocked }), () => newRunDialog(app, p.unlocked)) : null));
    const tabs = h('div.tabs', [1, 2, 3, 4].map((c) => h('button' + (c === chapter ? '.on' : ''), { onclick: () => campaign(app, { chapter: c }) }, t('chapter.' + c))));
    const grid = h('div.levels');
    for (const L of C.LEVELS.filter((l) => l.chapter === chapter)) {
      const locked = L.level > p.unlocked;
      const isNext = run && run.level === L.level;
      const stars = p.stars[L.level] || 0;
      grid.append(h('button.level' + (L.boss ? '.boss' : '') + (locked ? '.locked' : '') + (isNext ? '.next' : '') + (L.mega ? '.mega' : ''), {
        disabled: locked, onclick: () => briefing(app, L.level), 'aria-label': t('level.n', { n: L.level }) + ' – ' + tr(CHARACTERS[L.opponent].name),
      }, h('span.num', L.level), locked ? h('span.lock', '🔒') : portrait(L.opponent, L.boss ? 72 : 60),
      h('span.who', tr(CHARACTERS[L.opponent].name)),
      h('span.vars', L.variants.map((v) => t('variant.short.' + v)).join(' · ')),
      h('span.stars', '★'.repeat(stars) + '☆'.repeat(3 - stars)),
      L.boss ? h('span.crown', L.mega ? '👑' : '☠') : null));
    }
    return h('div', header(app, t('menu.campaign')), h('div.campaign-body', stats, h('section.map.glass', tabs, h('p.chapter-name', t('chapter.' + chapter + '.name')), grid)));
  }, opts);
}

function newRunDialog(app, startLevel, diff = app.store.settings.difficulty) {
  const s = app.store.settings;
  const d = dialog(app, 'newrun', [
    h('h2', t('run.new')),
    h('p', startLevel > 1 ? t('run.fromText', { n: startLevel }) : t('run.newText')),
    row(t('settings.difficulty'), seg(C.DIFFICULTIES.map((x) => [x, t('difficulty.' + x)]), diff, (v) => { diff = v; }, 'wrap')),
    h('p.small', t('run.multNote')),
    h('div.actions', btn(t('ui.cancel'), () => closeDialog(), { cls: 'ghost' }), btn(t('run.start'), () => {
      s.difficulty = diff;
      app.store.progress.run = { ...C.newRun(diff, startLevel), startLevel };
      app.store.save();
      closeDialog();
      briefing(app, startLevel);
    }, { cls: 'primary', autofocus: true })),
  ], { reopen: () => newRunDialog(app, startLevel, diff) });
  return d;
}

function confirmReset(app) {
  dialog(app, 'confirm', [h('h2', t('settings.resetProgress')), h('p', t('settings.resetProgressText')),
    h('div.actions', btn(t('ui.cancel'), closeDialog, { cls: 'ghost', autofocus: true }), btn(t('settings.reset'), () => { app.store.resetProgress(); closeDialog(); app.toast(t('toast.reset')); }, { cls: 'danger' }))], { reopen: () => confirmReset(app) });
}

function confirmEndRun(app) {
  dialog(app, 'confirm', [h('h2', t('run.end')), h('p', t('run.endText')),
    h('div.actions', btn(t('ui.cancel'), () => closeDialog(), { cls: 'ghost', autofocus: true }), btn(t('run.end'), async () => { closeDialog(); await finishRun(app, 'ended'); }, { cls: 'danger' }))], { reopen: () => confirmEndRun(app) });
}

/** Level briefing: the opponent, rules and stakes. */
export function briefing(app, level) {
  const L = C.LEVELS[level - 1], p = app.store.progress, run = p.run;
  const ch = CHARACTERS[L.opponent];
  const practice = !run || run.level !== level;
  app.stage.set(L.scene, L.mood, level * 13 + 1);
  app.setCharacters(app.store.settings.avatar === L.opponent ? REGULAR.find((x) => x !== L.opponent) : app.store.settings.avatar, L.opponent);
  app.chars.right.setMood(L.boss ? 'taunt' : 'happy', 3);
  app.layout();
  const start = async () => {
    closeDialog();
    if (L.boss && !practice && !p.seenFilms['boss-' + level]) await app.film('boss-' + level);
    app.startMatch({ type: 'campaign', level, difficulty: run ? run.difficulty : app.store.settings.difficulty, practice, left: app.chars.left.id, right: L.opponent, scene: L.scene, mood: L.mood });
  };
  dialog(app, 'briefing' + (L.boss ? ' boss' : ''), [
    h('div.brief-head', portrait(L.opponent, 150, L.boss ? 'taunt' : 'happy', { full: false }),
      h('div', h('small.lvl', t('level.n', { n: level }) + (L.boss ? ' · ' + t(L.mega ? 'level.megaboss' : 'level.boss') : '')),
        h('h2', { style: { color: ch.color } }, tr(ch.name)), h('h3', tr(ch.title)), h('p.bio', tr(ch.bio)))),
    h('div.brief-facts',
      h('div', h('small', t('brief.scene')), h('b', tr(SCENES[L.scene].name))),
      h('div', h('small', t('brief.games')), h('b', L.variants.map((v) => t('variant.' + v)).join(', '))),
      h('div', h('small', t('brief.hp')), h('b', '♦'.repeat(Math.min(14, L.hp)) + ' ' + L.hp)),
      h('div', h('small', t('brief.you')), h('b', '♥ ' + C.hearts(p.stats) + ' · ✦ ' + C.damage(p.stats)))),
    h('p.small', practice ? t('brief.practice') : t('brief.rules')),
    h('div.actions', btn(t('ui.back'), () => { closeDialog(); campaign(app); }, { cls: 'ghost' }), btn(t('brief.start'), start, { cls: 'primary', autofocus: true })),
  ], { onClose: () => {}, reopen: () => briefing(app, level) });
}

export function levelComplete(app, r, counted = false) {
  const m = app.match, practice = m && m.o.practice;
  const after = r.after, before = r.before;
  const statRow = (icon, label, a, b) => h('li', h('span', icon + ' ' + label), h('b.count', { dataset: { from: a, to: b } }, a), h('em', '+' + (b - a)));
  const d = dialog(app, 'result win', [
    h('div.burst', '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars)),
    h('h2', r.final ? t('result.champion') : t('result.levelWon', { n: r.level })),
    practice ? h('p', t('result.practice')) : h('p.points', t('result.points'), ' ', h('b.count', { dataset: { from: 0, to: r.pts } }, '0'), r.flawless ? h('span.flaw', t('result.flawless')) : null),
    practice ? null : h('ul.gains', statRow('✪', t('stat.xp'), before.xp, after.xp), statRow('⚡', t('stat.stamina'), before.stamina, after.stamina), statRow('💪', t('stat.strength'), before.strength, after.strength)),
    h('div.actions',
      btn(t('ui.menu'), () => { closeDialog(); app.toMenu('campaign'); }, { cls: 'ghost' }),
      r.final ? btn(t('result.submit'), async () => { closeDialog(); await finishRun(app, 'champion'); }, { cls: 'primary', autofocus: true })
        : btn(t('result.next'), () => { closeDialog(); app.stopMatch(); briefing(app, Math.min(40, r.level + 1)); }, { cls: 'primary', autofocus: true })),
  ], { onClose: false, reopen: () => levelComplete(app, r, true) });
  if (counted) for (const el of $$('.count', d)) el.textContent = num(+el.dataset.to);
  else countUp(d);
  if (practice) return;
}

function countUp(root) {
  for (const el of $$('.count', root)) {
    const a = +el.dataset.from, b = +el.dataset.to, t0 = performance.now(), dur = 1400;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = num(Math.round(a + (b - a) * e));
      if (k < 1) requestAnimationFrame(step); else { try { audio.sfx('xp', { vol: 0.5 }); } catch { /* */ } }
    };
    setTimeout(() => requestAnimationFrame(step), 400);
  }
}

export function levelFailed(app, r) {
  const out = r.lives <= 0;
  dialog(app, 'result lose', [
    h('h2', out ? t('result.gameOver') : t('result.levelLost', { n: r.level })),
    h('p', out ? t('result.gameOverText') : t('result.livesLeft', { n: r.lives })),
    h('div.actions',
      btn(t('ui.menu'), () => { closeDialog(); if (out) finishRun(app, 'gameover'); else app.toMenu('campaign'); }, { cls: 'ghost' }),
      out ? btn(t('result.submit'), () => { closeDialog(); finishRun(app, 'gameover'); }, { cls: 'primary', autofocus: true })
        : btn(t('result.retry'), () => { closeDialog(); app.stopMatch(); briefing(app, r.level); }, { cls: 'primary', autofocus: true })),
  ], { onClose: false, reopen: () => levelFailed(app, r) });
}

/** End the run: submit the score to the top 10 and show the list. */
async function finishRun(app, why) {
  const p = app.store.progress, run = p.run;
  p.run = null;
  app.store.save();
  app.stopMatch();
  if (!run || run.score <= 0) { campaign(app); return; }
  let name = app.store.settings.name;
  name = await askName(app, name, run.score);
  if (name == null) { campaign(app); return; }
  app.store.settings.name = name; app.store.save();
  const sub = { name, score: run.score, difficulty: run.difficulty, level: run.best, startLevel: run.startLevel || 1, seconds: Math.max(run.seconds, 10 * Math.max(1, run.best - (run.startLevel || 1) + 1)), wins: run.wins, losses: run.losses };
  let rank = 0;
  try {
    const r = await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) });
    const j = await r.json();
    if (r.ok) rank = j.rank; else app.toast(j.error || t('scores.failed'));
  } catch { app.toast(t('scores.offline')); }
  // local list as a fallback / personal record
  app.store.data.local.push({ ...sub, date: new Date().toISOString() });
  app.store.data.local.sort((a, b) => b.score - a.score);
  app.store.data.local.length = Math.min(10, app.store.data.local.length);
  app.store.save();
  scores(app, { difficulty: run.difficulty, highlight: name, rank, why });
}

function askName(app, name, score) {
  return new Promise((res) => showAskName(app, name, score, res));
}
function showAskName(app, name, score, res) {
  const input = h('input.name', { type: 'text', maxlength: '16', value: name || '', autocomplete: 'nickname', 'aria-label': t('settings.name'), autofocus: true });
  const ok = () => { const v = input.value.trim().replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 16); if (!v) { input.focus(); return; } closeDialog(); res(v); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
  dialog(app, 'askname', [h('h2', t('scores.enter')), h('p.points', t('run.score') + ' ', h('b', num(score))), input,
    h('div.actions', btn(t('ui.skip'), () => { closeDialog(); res(null); }, { cls: 'ghost' }), btn(t('ui.ok'), ok, { cls: 'primary' }))], { onClose: false, reopen: () => showAskName(app, input.value, score, res) });
}

// ------------------------------------------------------------ quick play & duo

/** What is chosen on the setup screen. */
function setupState(app) {
  const s = app.store.settings;
  return { variant: s.variant, difficulty: s.difficulty, opponent: REGULAR.find((x) => x !== s.avatar), scene: s.scenario, avatar: s.avatar, avatar2: REGULAR.find((x) => x !== s.avatar) };
}

function gameSetup(app, duoMode, st) {
  const s = app.store.settings;
  const preview = () => {
    const scene = st.scene === 'auto' ? C.HOME[duoMode ? st.avatar2 : st.opponent] : st.scene;
    app.stage.set(scene, 'day', 11);
    app.setCharacters(st.avatar, duoMode ? st.avatar2 : st.opponent);
    app.layout();
  };
  preview();
  const vcards = h('div.variants', VARIANT_IDS.map((v) => h('button.vcard' + (v === st.variant ? '.on' : ''), {
    onclick: (e) => { $$('.vcard', vcards).forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); st.variant = v; app.sfx('select'); },
  }, miniBoard(v), h('b', t('variant.' + v)), h('small', t('variant.tag.' + v)))));
  const charPick = (key) => h('div.charpick', REGULAR.map((id) => h('button.pc' + (id === st[key] ? '.on' : ''), {
    title: tr(CHARACTERS[id].name), 'aria-label': tr(CHARACTERS[id].name),
    onclick: (e) => { $$('.pc', e.currentTarget.parentNode).forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); st[key] = id; preview(); app.sfx('select'); },
  }, portrait(id, 52))));
  const go = () => {
    s.variant = st.variant; s.difficulty = st.difficulty; s.avatar = st.avatar; app.store.save();
    const opp = duoMode ? st.avatar2 : st.opponent;
    const scene = st.scene === 'auto' ? C.HOME[opp] : st.scene;
    app.startMatch({ type: duoMode ? 'duo' : 'quick', variant: st.variant, difficulty: st.difficulty, left: st.avatar, right: opp === st.avatar ? REGULAR.find((x) => x !== opp) : opp, scene, mood: 'day' });
  };
  return h('div',
    header(app, duoMode ? t('menu.duo') : t('menu.quick')),
    h('div.setup.glass',
      h('h3', t('setup.variant')), vcards,
      h('div.setup-cols',
        h('div', h('h3', duoMode ? t('duo.player1') : t('setup.you')), charPick('avatar')),
        h('div', h('h3', duoMode ? t('duo.player2') : t('setup.opponent')), charPick(duoMode ? 'avatar2' : 'opponent'))),
      duoMode ? null : row(t('settings.difficulty'), seg(C.DIFFICULTIES.map((x) => [x, t('difficulty.' + x)]), st.difficulty, (v) => { st.difficulty = v; }, 'wrap')),
      row(t('setup.scene'), sceneSelect(st.scene, (v) => { st.scene = v; preview(); })),
      h('div.actions', btn(t('setup.play'), go, { cls: 'primary big', autofocus: true }))));
}
function sceneSelect(value, onchange) {
  const sel = h('select', { onchange: (e) => onchange(e.target.value) },
    h('option', { value: 'auto' }, t('scene.auto')), SCENE_IDS.map((id) => h('option', { value: id }, tr(SCENES[id].name))));
  sel.value = value;
  return sel;
}
export function quick(app) { app.stage.set('gameroom', 'day', 2); const st = setupState(app); mount(app, 'quick', () => gameSetup(app, false, st)); }
export function duo(app) { const st = setupState(app); mount(app, 'duo', () => gameSetup(app, true, st)); }

/** Tiny SVG preview of a variant's board. */
function miniBoard(v) {
  const V = VARIANTS[v];
  const lines = [];
  const S = 60;
  if (V.layers > 1) {
    for (let z = 0; z < 4; z++) { const y = 8 + z * 12, sk = 10; lines.push(`<path d="M${8 + sk} ${y} h36 l-${sk} 9 h-36 z" fill="none" stroke="currentColor" stroke-width="1.5" opacity="${0.5 + z * 0.15}"/>`); }
  } else if (V.ultimate) {
    for (let i = 1; i < 3; i++) { lines.push(`<path d="M${8 + i * 14.7} 6v48M6 ${8 + i * 14.7}h48" stroke="currentColor" stroke-width="2.5"/>`); }
    for (let i = 1; i < 9; i++) if (i % 3) lines.push(`<path d="M${8 + i * 4.9} 8v44M8 ${8 + i * 4.9}h44" stroke="currentColor" stroke-width="0.7" opacity="0.6"/>`);
  } else {
    const n = V.w, m = V.h, cs = Math.min(44 / n, 44 / m), ox = (S - cs * n) / 2, oy = (S - cs * m) / 2;
    if (V.w > 8 || V.gravity) {
      for (let i = 0; i <= n; i++) lines.push(`<path d="M${ox + i * cs} ${oy}v${cs * m}" stroke="currentColor" stroke-width="${V.gravity ? 1.6 : 0.7}" opacity="0.8"/>`);
      for (let i = 0; i <= m; i++) if (!V.gravity || i === m) lines.push(`<path d="M${ox} ${oy + i * cs}h${cs * n}" stroke="currentColor" stroke-width="${V.gravity ? 2 : 0.7}" opacity="0.8"/>`);
    } else {
      for (let i = 1; i < n; i++) lines.push(`<path d="M${ox + i * cs} ${oy}v${cs * m}" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>`);
      for (let i = 1; i < m; i++) lines.push(`<path d="M${ox} ${oy + i * cs}h${cs * n}" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>`);
    }
    const c = (x, y) => [ox + (x + 0.5) * cs, oy + (y + 0.5) * cs];
    const r = cs * 0.3;
    const xm = (x, y) => { const [a, b] = c(x, y); return `<path d="M${a - r} ${b - r}l${2 * r} ${2 * r}M${a + r} ${b - r}l-${2 * r} ${2 * r}" stroke="var(--x)" stroke-width="${Math.max(1.4, r * 0.6)}" stroke-linecap="round"/>`; };
    const om = (x, y) => { const [a, b] = c(x, y); return `<circle cx="${a}" cy="${b}" r="${r}" fill="none" stroke="var(--o)" stroke-width="${Math.max(1.4, r * 0.6)}"/>`; };
    if (V.gravity) lines.push(xm(3, 5), om(2, 5), xm(3, 4), om(4, 5));
    else if (V.w > 8) lines.push(xm(6, 6), om(7, 7), xm(7, 6), om(8, 6), xm(8, 7));
    else lines.push(xm(0, 0), om(1, 1), V.w > 3 ? xm(3, 0) : xm(2, 0));
  }
  return svg(`viewBox="0 0 60 60">${lines.join('')}`, 'mini');
}

// ------------------------------------------------------------ settings

export function settings(app, opts = {}) {
  const tab = opts.tab || 'general';
  const s = app.store.settings;
  const set = (k, v) => { s[k] = v; app.saveSettings(); };
  const tabs = ['general', 'display', 'audio', 'controls', 'data'];
  mount(app, 'settings', () => {
    let body;
    switch (tab) {
      case 'general':
        body = [
          row(t('settings.language'), flags(app)),
          row(t('settings.name'), h('input', { type: 'text', maxlength: '16', value: s.name, oninput: (e) => set('name', e.target.value.trim().slice(0, 16)) })),
          row(t('settings.difficulty'), seg(C.DIFFICULTIES.map((x) => [x, t('difficulty.' + x)]), s.difficulty, (v) => set('difficulty', v), 'wrap'), t('settings.difficultyHint')),
          row(t('settings.aiSpeed'), range(0.25, 2, 0.05, s.aiSpeed, (v) => set('aiSpeed', v), (v) => '×' + v.toFixed(2))),
          row(t('settings.bubbles'), toggle(s.bubbles, (v) => set('bubbles', v))),
          row(t('settings.avatar'), h('div.charpick', REGULAR.map((id) => h('button.pc' + (id === s.avatar ? '.on' : ''), { title: tr(CHARACTERS[id].name), onclick: (e) => { $$('.pc', e.currentTarget.parentNode).forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); set('avatar', id); app.setCharacters(id, app.chars.right?.id || 'lux'); } }, portrait(id, 52))))),
        ];
        break;
      case 'display':
        body = [
          row(t('settings.view'), seg([['2d', '2D'], ['3d', '3D']], app.view, (v) => app.setView(v))),
          row(t('settings.theme'), h('div.themes', THEME_IDS.map((id) => h('button.theme-sw' + (id === s.theme ? '.on' : ''), { dataset: { theme: id }, onclick: (e) => {
            $$('.theme-sw', e.currentTarget.parentNode).forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on');
            s.xColor = ''; s.oColor = ''; s.accent = ''; set('theme', id); settings(app, { tab: 'display' });
          } }, h('span.sw', { style: { background: THEMES[id].bg, borderColor: THEMES[id].frame } }, h('i', { style: { color: THEMES[id].xColor } }, '✕'), h('i', { style: { color: THEMES[id].oColor } }, '◯')), h('small', tr(THEMES[id].name)))))),
          row(t('settings.xColor'), color(s.xColor || app.theme.xColor, (v) => set('xColor', v))),
          row(t('settings.oColor'), color(s.oColor || app.theme.oColor, (v) => set('oColor', v))),
          row(t('settings.accent'), color(s.accent || app.theme.accent, (v) => set('accent', v))),
          row(t('settings.scene'), sceneSelect(s.scenario, (v) => set('scenario', v))),
          row(t('settings.quality'), seg(['auto', 'low', 'medium', 'high'].map((q) => [q, t('quality.' + q)]), s.quality, (v) => set('quality', v))),
          row(t('settings.reducedMotion'), toggle(s.reducedMotion, (v) => set('reducedMotion', v))),
          row(t('settings.fps'), toggle(s.showFps, (v) => set('showFps', v))),
          app.framed ? null : row(t('settings.fullscreen'), btn(t('settings.toggle'), () => app.toggleFullscreen())),
        ];
        break;
      case 'audio':
        body = [
          row(t('settings.master'), range(0, 1, 0.05, s.masterVolume, (v) => set('masterVolume', v))),
          row(t('settings.music'), range(0, 1, 0.05, s.musicVolume, (v) => set('musicVolume', v))),
          row(t('settings.sfx'), range(0, 1, 0.05, s.sfxVolume, (v) => { set('sfxVolume', v); app.sfx('click'); })),
          row(t('settings.mute'), toggle(s.muted, (v) => set('muted', v))),
          row(t('settings.preview'), h('div.wrapbtns', SCENE_IDS.map((id) => btn(tr(SCENES[id].name), () => { try { audio.preview ? audio.preview(SCENES[id].musicStyle) : audio.playStyle(SCENES[id].musicStyle, 1); } catch { /* */ } }, { cls: 'small' })))),
        ];
        break;
      case 'controls':
        body = [h('p.small', t('settings.keysHint')), h('table.keys', h('tbody', ACTIONS.map((a) => h('tr', h('th', t('action.' + a)), [0, 1].map((slot) => h('td', h('button.key', {
          onclick: (e) => {
            const b = e.currentTarget;
            b.textContent = t('settings.pressKey'); b.classList.add('wait');
            app.input.capture = (code) => {
              if (code !== 'Escape' || a === 'pause') {
                for (const other of ACTIONS) s.keys[other] = s.keys[other].filter((k) => k !== code);
                const list = s.keys[a].slice(); list[slot] = code; s.keys[a] = list.filter(Boolean);
                app.store.save();
              }
              settings(app, { tab: 'controls' });
            };
          },
        }, keyLabel(s.keys[a][slot])))))))),
        h('div.actions', btn(t('settings.resetKeys'), () => { s.keys = structuredClone(DEFAULT_KEYS); app.store.save(); settings(app, { tab: 'controls' }); }, { cls: 'ghost' })),
        h('h3', t('settings.gamepad')), h('p.small', t('settings.gamepadText'))];
        break;
      case 'data':
        body = [
          row(t('settings.intro'), btn(t('settings.watch'), async () => { await app.film('intro'); settings(app, { tab: 'data' }); })),
          row(t('settings.films'), h('div.wrapbtns', ['boss-10', 'boss-20', 'boss-30', 'boss-40', 'ending'].map((f) => btn(t('film.' + f), async () => { await app.film(f); settings(app, { tab: 'data' }); }, { cls: 'small', disabled: !app.store.progress.seenFilms[f] && !app.server.unlockAll })))),
          row(t('settings.resetProgress'), btn(t('settings.reset'), () => confirmReset(app), { cls: 'danger' })),
          row(t('settings.resetSettings'), btn(t('settings.reset'), () => { app.store.resetSettings(); app.saveSettings(); setLanguage(detectLanguage(app.server.language)); settings(app, { tab: 'data' }); }, { cls: 'ghost' })),
        ];
        break;
    }
    return h('div', header(app, t('menu.settings'), opts.back || title),
      h('div.panel.glass', h('div.tabs', tabs.map((x) => h('button' + (x === tab ? '.on' : ''), { onclick: () => settings(app, { ...opts, tab: x }) }, t('settings.tab.' + x)))), h('div.form', body)));
  }, opts);
}

function range(min, max, step, value, onchange, fmt = (v) => Math.round(v * 100) + '%') {
  const out = h('output', fmt(value));
  const i = h('input', { type: 'range', min, max, step, value, oninput: (e) => { const v = +e.target.value; out.textContent = fmt(v); onchange(v); } });
  return h('div.range', i, out);
}
function toggle(on, onchange) {
  return h('button.toggle' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': String(!!on), onclick: (e) => {
    const b = e.currentTarget, v = !b.classList.contains('on'); b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); onchange(v);
    try { audio.sfx('toggle'); } catch { /* */ }
  } }, h('i'));
}
function color(value, onchange) { return h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff', oninput: (e) => onchange(e.target.value) }); }

// ------------------------------------------------------------ help

export function help(app, opts = {}) {
  const inGame = app.match && app.mode === 'play';
  const tabs = ['basics', 'variants', 'campaign', 'controls', 'modes', 'about'];
  const tab = opts.tab || 'basics';
  const content = () => {
    let body;
    if (tab === 'variants') {
      body = VARIANT_IDS.map((v) => h('article.vhelp', miniBoard(v), h('div', h('h3', t('variant.' + v)), richText(t('help.variant.' + v)))));
    } else if (tab === 'controls') {
      const k = app.store.settings.keys;
      body = [richText(t('help.controls')), h('table.keys', h('tbody', ACTIONS.map((a) => h('tr', h('th', t('action.' + a)), h('td', (k[a] || []).map(keyLabel).join('  /  ')))))), richText(t('help.gamepad'))];
    } else if (tab === 'campaign') {
      body = [richText(t('help.campaign')), h('div.bosslist', BOSSES.map((b, i) => h('div.bosscard', portrait(b, 76, 'taunt'), h('b', tr(CHARACTERS[b].name)), h('small', t('level.n', { n: (i + 1) * 10 })))))];
    } else body = [richText(t('help.' + tab))];
    return [h('div.tabs', tabs.map((x) => h('button' + (x === tab ? '.on' : ''), { onclick: () => { if (inGame) { closeDialog(); help(app, { tab: x }); } else help(app, { tab: x }); } }, t('help.tab.' + x)))), h('div.helpbody', body)];
  };
  if (inGame || hasDialog()) {
    dialog(app, 'helpdlg', [h('h2', t('menu.help')), ...content(), h('div.actions', btn(t('ui.close'), closeDialog, { autofocus: true }))], { reopen: () => help(app, { tab }) });
    return;
  }
  mount(app, 'help', () => h('div', header(app, t('menu.help')), h('div.panel.glass.help', content())), opts);
}

/** Very small markup: paragraphs by blank lines, "- " lists, **bold**. Text is escaped. */
function richText(s) {
  const wrap = h('div.rich');
  for (const block of String(s).split(/\n\s*\n/)) {
    const lines = block.split('\n');
    if (lines.every((l) => l.trim().startsWith('- '))) wrap.append(h('ul', lines.map((l) => h('li', inline(l.trim().slice(2))))));
    else if (block.startsWith('## ')) wrap.append(h('h3', inline(block.slice(3))));
    else wrap.append(h('p', inline(block)));
  }
  return wrap;
}
function inline(s) { return s.split(/(\*\*[^*]+\*\*)/).map((p) => (p.startsWith('**') ? h('b', p.slice(2, -2)) : p)); }

// ------------------------------------------------------------ top 10

export function scores(app, opts = {}) {
  const diffs = ['all', ...C.DIFFICULTIES];
  const d = opts.difficulty || 'all';
  mount(app, 'scores', () => {
    const table = h('div.scoretable', h('p.small', t('scores.loading')));
    load();
    async function load() {
      let entries = null, server = true;
      try {
        const r = await fetch('api/scores?difficulty=' + encodeURIComponent(d), { cache: 'no-store' });
        const j = await r.json();
        if (j.enabled === false) server = false; else entries = j.entries;
      } catch { server = false; }
      if (!entries) entries = app.store.data.local.filter((e) => d === 'all' || e.difficulty === d);
      table.replaceChildren(...[
        server ? null : h('p.small', t('scores.local')),
        entries.length ? h('table.top', h('thead', h('tr', h('th', '#'), h('th', t('scores.name')), h('th', t('scores.score')), h('th', t('scores.level')), h('th', t('scores.difficulty')), h('th', t('scores.date')))),
          h('tbody', entries.slice(0, 10).map((e, i) => h('tr' + (opts.highlight === e.name && (!opts.rank || opts.rank === i + 1) ? '.me' : '') + (i < 3 ? '.medal' + (i + 1) : ''),
            h('td', i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1), h('td', e.name), h('td.num', num(e.score)), h('td', e.level ?? '—'), h('td', t('difficulty.' + e.difficulty)), h('td', e.date ? dateFmt(e.date) : '—')))))
          : h('p.empty', t('scores.empty'))].filter(Boolean));
    }
    return h('div', header(app, t('menu.scores')),
      h('div.panel.glass',
        opts.rank ? h('p.rankmsg', t('scores.ranked', { n: opts.rank })) : null,
        h('div.tabs', diffs.map((x) => h('button' + (x === d ? '.on' : ''), { onclick: () => scores(app, { ...opts, difficulty: x }) }, x === 'all' ? t('scores.all') : t('difficulty.' + x)))),
        table));
  }, opts);
}

// ------------------------------------------------------------ pause

export function pause(app) {
  if (!app.match || app.mode !== 'play' || hasDialog()) return;
  const m = app.match;
  dialog(app, 'pause', [
    h('h2', t('pause.title')),
    h('nav.menu', btn(t('pause.resume'), closeDialog, { autofocus: true, cls: 'primary', icon: '▶' }),
      m.type !== 'campaign' ? btn(t('pause.restart'), () => { closeDialog(); app.startMatch(m.o); }, { icon: '↻' }) : null,
      btn(t('pause.view', { v: app.view === '3d' ? '2D' : '3D' }), () => { closeDialog(); app.setView(app.view === '3d' ? '2d' : '3d'); }, { icon: '◩' }),
      btn(t('menu.settings'), () => { closeDialog(); settingsDialog(app); }, { icon: '⚙' }),
      btn(t('menu.help'), () => { closeDialog(); help(app); }, { icon: '?' }),
      btn(m.type === 'campaign' ? t('pause.forfeit') : t('pause.quit'), () => {
        closeDialog();
        if (m.type === 'campaign' && !m.o.practice) { m.heartsLeft = 0; m.stop(); app.store.progress.run && (app.store.progress.run.lives--, app.store.save()); levelFailed(app, { level: m.L.level, lives: app.store.progress.run ? app.store.progress.run.lives : 0 }); }
        else app.toMenu(m.type === 'campaign' ? 'campaign' : 'title');
      }, { icon: '⌂', cls: 'ghost' }),
      app.canExit ? btn(app.framed ? t('menu.exitArcade') : t('menu.exit'), () => app.exit(), { icon: '⏏', cls: 'ghost' }) : null),
  ], { reopen: () => pause(app) });
}

/** Compact settings during a game. */
function settingsDialog(app) {
  const s = app.store.settings;
  const set = (k, v) => { s[k] = v; app.saveSettings(); };
  dialog(app, 'settingsdlg', [h('h2', t('menu.settings')), h('div.form',
    row(t('settings.language'), flags(app)),
    row(t('settings.view'), seg([['2d', '2D'], ['3d', '3D']], app.view, (v) => app.setView(v))),
    row(t('settings.theme'), seg(THEME_IDS.map((id) => [id, tr(THEMES[id].name)]), s.theme, (v) => { s.xColor = s.oColor = s.accent = ''; set('theme', v); }, 'wrap')),
    row(t('settings.music'), range(0, 1, 0.05, s.musicVolume, (v) => set('musicVolume', v))),
    row(t('settings.sfx'), range(0, 1, 0.05, s.sfxVolume, (v) => set('sfxVolume', v))),
    row(t('settings.aiSpeed'), range(0.25, 2, 0.05, s.aiSpeed, (v) => set('aiSpeed', v), (v) => '×' + v.toFixed(2))),
    row(t('settings.reducedMotion'), toggle(s.reducedMotion, (v) => set('reducedMotion', v)))),
  h('div.actions', btn(t('ui.close'), closeDialog, { autofocus: true }))], { reopen: () => settingsDialog(app) });
}

// ------------------------------------------------------------ in-game HUD

let hudEl = null, hudPortraits = [];

export function hud(app, m) {
  hudRemove();
  root().replaceChildren();
  current = { name: 'game', build: () => h('div'), opts: {} };
  app.screen = 'game';
  dialogStack = [];
  const card = (side) => {
    const seat = m.seats[side];
    const cv = h('canvas.hud-portrait', { width: 128, height: 128 });
    hudPortraits.push({ cv, side });
    return h('div.hud-card.' + side, { style: { '--c': app.chars[side]?.art.color || '#fff' } },
      cv, h('div.hud-info', h('b.hud-name', seat.name), h('span.hud-mark'), h('div.hud-meter')));
  };
  hudEl = h('div.hud-wrap',
    h('div.hud-top', card('left'), h('div.hud-center', h('div.hud-variant'), h('div.hud-turn')), card('right')),
    h('div.hud-bottom',
      h('button.hb.hint', { onclick: () => m.hint(), title: t('action.hint') }, '💡', h('span.n')),
      h('button.hb.undo', { onclick: () => m.undo(), title: t('action.undo') }, '↶', h('span.n')),
      h('div.wild', h('button.hb.wx', { onclick: () => m.setWildMark(X), title: 'X' }, markSvg(X)), h('button.hb.wo', { onclick: () => m.setWildMark(O), title: 'O' }, markSvg(O))),
      h('button.hb.view', { onclick: () => app.setView(app.view === '3d' ? '2d' : '3d'), title: t('action.view') }, h('span.v')),
      h('button.hb.pausebtn', { onclick: () => pause(app), title: t('action.pause') }, '☰')),
    m.type === 'demo' ? h('div.demo-banner', h('b', t('demo.title')), h('span', t('demo.press'))) : null);
  $('#hud').replaceChildren(hudEl);
  hudRefresh(app);
}
export function hudRemove() { if (hudEl) hudEl.remove(); hudEl = null; hudPortraits = []; }

export function hudRefresh(app) {
  const m = app.match;
  if (!hudEl || !m || !m.g) return;
  const g = m.g;
  for (const side of ['left', 'right']) {
    const c = $('.hud-card.' + side, hudEl);
    const mark = g.v.wild ? null : m.markOfSeat(side);
    $('.hud-mark', c).replaceChildren(mark ? markSvg(mark) : h('span', 'X/O'));
    c.classList.toggle('turn', m.active && m.turnSeat === side);
    const meter = $('.hud-meter', c);
    if (m.type === 'campaign') {
      if (side === 'left') meter.replaceChildren(h('span.hearts', '♥'.repeat(Math.max(0, m.heartsLeft)), h('i', '♥'.repeat(Math.max(0, m.maxHearts - m.heartsLeft)))));
      else { const bar = h('div.hp', h('i')); bar.firstChild.style.width = Math.round((m.hp / m.maxHp) * 100) + '%'; meter.replaceChildren(bar, h('small', (Math.round(m.hp * 10) / 10) + ' / ' + m.maxHp)); }
    } else meter.replaceChildren(h('span.score', String(m.score[side])));
  }
  $('.hud-variant', hudEl).textContent = t('variant.' + g.v.id) + ' · ' + t('round.title', { n: m.round }) + (m.type === 'campaign' ? ' · ' + t('level.n', { n: m.L.level }) : '');
  const ts = m.turnSeat;
  let turnTxt = '';
  if (g.winner) turnTxt = '';
  else if (m.thinking && m.seats[ts].kind === 'ai') turnTxt = t('turn.thinking', { name: m.seats[ts].name });
  else if (m.seats[ts].kind === 'human') turnTxt = m.type === 'duo' ? t('turn.player', { name: m.seats[ts].name }) : t('turn.you');
  else turnTxt = t('turn.player', { name: m.seats[ts].name });
  if (g.v.ultimate && !g.winner && m.seats[ts].kind === 'human') turnTxt += ' · ' + (g.nextBoard < 0 ? t('turn.anyBoard') : t('turn.board'));
  if (g.v.misere && !g.winner) turnTxt += ' · ' + t('turn.misere');
  $('.hud-turn', hudEl).textContent = turnTxt;
  const human = m.type !== 'demo';
  $('.hb.hint', hudEl).hidden = !human; $('.hb.undo', hudEl).hidden = !human;
  $('.hb.hint .n', hudEl).textContent = m.hintsLeft === Infinity ? '' : m.hintsLeft;
  $('.hb.undo .n', hudEl).textContent = m.undosLeft === Infinity ? '' : m.undosLeft;
  const wild = $('.wild', hudEl);
  wild.hidden = !g.v.wild || !human;
  $('.wx', wild).classList.toggle('on', m.wildMark === X); $('.wo', wild).classList.toggle('on', m.wildMark === O);
  $('.hb.view .v', hudEl).textContent = app.view === '3d' ? '2D' : '3D';
}

// ------------------------------------------------------------ bubbles, banners, toasts

let bubbles = [];
export function bubble(app, side, text, color) {
  bubbles = bubbles.filter((b) => { if (b.side === side) { b.el.remove(); return false; } return true; });
  const el = h('div.bubble.' + side, { role: 'status' }, text);
  el.style.setProperty('--c', color || '#fff');
  $('#bubbles').append(el);
  bubbles.push({ el, side, until: performance.now() + 1800 + text.length * 55 });
}
export function clearBubbles() { bubbles.forEach((b) => b.el.remove()); bubbles = []; }

export function banner(app, title, sub, secs = 1.5) {
  const el = h('div.banner', h('b', title), sub ? h('small', sub) : null);
  $('#banners').replaceChildren(el);
  setTimeout(() => el.classList.add('out'), secs * 1000);
  setTimeout(() => el.remove(), secs * 1000 + 600);
}

export function toast(msg) {
  const el = h('div.toast', msg);
  $('#toasts').append(el);
  setTimeout(() => el.classList.add('out'), 2200);
  setTimeout(() => el.remove(), 2800);
}

export function roundOver(app, m) {
  const g = m.g;
  const w = g.winner;
  const winSeat = w === 3 ? null : m.seatOf(w);
  const txt = !winSeat ? t('round.draw') : m.type === 'duo' ? t('round.wins', { name: m.seats[winSeat].name }) : winSeat === 'left' ? t('round.youWin') : t('round.theyWin', { name: m.seats.right.name });
  dialog(app, 'roundover', [h('h2', txt), h('p.tally', m.seats.left.name + ' ' + m.score.left + ' – ' + m.score.right + ' ' + m.seats.right.name + (m.score.draws ? ' · ' + t('round.draws', { n: m.score.draws }) : '')),
    h('div.actions', btn(t('ui.menu'), () => { closeDialog(); app.toMenu('title'); }, { cls: 'ghost' }), btn(t('round.again'), () => { closeDialog(); m.nextRound(); }, { cls: 'primary', autofocus: true }))], { onClose: false, reopen: () => roundOver(app, m) });
}

/** Per-frame UI work: HUD portraits, bubble positions. */
export function tick(app) {
  const now = performance.now();
  for (const p of hudPortraits) {
    const ch = app.chars[p.side];
    if (!ch) continue;
    const x = p.cv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, 128, 128);
    ch.portrait(x, 64, 64, 64);
  }
  for (const b of bubbles) {
    const ch = app.chars[b.side], pos = app.charPos && app.charPos[b.side];
    if (!ch || !pos) continue;
    const sc = pos.h / ch.art.height;
    const hx = pos.x + ch.art.head.x * sc, hy = pos.y + (ch.art.head.y - ch.art.head.r * 1.6) * sc;
    b.el.style.transform = `translate(${Math.round(hx)}px, ${Math.round(Math.max(70, hy))}px)`;
    if (now > b.until && !b.el.classList.contains('out')) { b.el.classList.add('out'); setTimeout(() => b.el.remove(), 400); }
  }
  bubbles = bubbles.filter((b) => b.el.isConnected);
}
