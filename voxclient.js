/* Vox Client 2: mods menu (Right Shift), HUD mods, screen filters, zoom, /login password mask,
   account switcher and background picker.
   Everything here runs next to the game, never inside it, and does almost nothing until you use it.
   Defaults live in DEF below. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var KEY = 'vx-cfg-v3', OLDKEY = 'voxstrap-hud-v2';
/* remember which elements the game listens to for key events, so typed-for-you keys reach the same place */
var keyTargets = [];
(function () {
  var o = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (t, l, opt) {
    if ((t === 'keydown' || t === 'keyup') && this !== window && this !== document && this.nodeType === 1 && keyTargets.indexOf(this) < 0 && !(this.closest && this.closest('[id^="vx-"]'))) keyTargets.push(this);
    return o.call(this, t, l, opt);
  };
})();
var synth = false, swallowed = {};

/* ------------------------------------------------------------------ settings */
var DEF = {
  mods: {
    fps:   { on: 1, x: 1,  y: 1,  ms: 0 },
    cps:   { on: 1, x: 1,  y: 8,  right: 1 },
    keys:  { on: 1, x: 1,  y: 55, mouse: 1, space: 1 },
    clock: { on: 0, x: 92, y: 1,  h24: 1, sec: 0 },
    timer: { on: 0, x: 92, y: 8 },
    net:   { on: 0, x: 1,  y: 15, bw: 1 },
    zoom:  { on: 1, key: 'Backquote', amt: 250 },
    filt:  { on: 0, sat: 100, con: 100, bri: 100 },
    mask:  { on: 1, style: 'inline', cmds: 'login,l,register,reg,changepassword,cp,unregister', ch: '*', gui: 'auto' },
    rscale:{ on: 1 }
  },
  ui: { scale: 100, op: 35, blur: 0, style: 'dark', acc: '#7fe3ff', menus: 0 }
};
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function merge(dst, src) {
  for (var k in src) {
    if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
    else if (k in dst) dst[k] = src[k];
  }
}
var S = clone(DEF);
try {
  var raw = localStorage.getItem(KEY);
  if (raw) merge(S, JSON.parse(raw));
  else {
    var old = JSON.parse(localStorage.getItem(OLDKEY) || 'null');   // import settings from Vox Client 1
    if (old) {
      for (var m in old.mods) if (S.mods[m]) { S.mods[m].on = old.mods[m].on ? 1 : 0; S.mods[m].x = old.mods[m].x; S.mods[m].y = old.mods[m].y; }
      S.ui.scale = old.scale || 100; S.ui.op = old.op == null ? 35 : old.op; S.ui.blur = old.blur || 0; S.ui.style = old.style || 'dark';
      if (old.sat) S.mods.filt.sat = old.sat; if (old.con) S.mods.filt.con = old.con;
      S.mods.filt.on = (old.sat !== 100 || old.con !== 100) ? 1 : 0;
      if (old.zkey) S.mods.zoom.key = old.zkey; if (old.zv) S.mods.zoom.amt = old.zv; if (old.zoom != null) S.mods.zoom.on = old.zoom ? 1 : 0;
    }
  }
} catch (e) {}
var saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 200); }

/* ------------------------------------------------------------------ mod registry (drives the menu) */
var CATS = ['HUD', 'Visual', 'Performance', 'Chat'];
var t0 = Date.now();
var MODS = [
  { id: 'fps', cat: 'HUD', name: 'FPS', hud: 1, desc: 'Frames per second counter.',
    opts: [{ k: 'ms', t: 'toggle', l: 'Also show frame time' }] },
  { id: 'cps', cat: 'HUD', name: 'CPS', hud: 1, desc: 'Clicks per second, left and right.',
    opts: [{ k: 'right', t: 'toggle', l: 'Show right clicks' }] },
  { id: 'keys', cat: 'HUD', name: 'Keystrokes', hud: 1, desc: 'WASD, mouse buttons and space bar, lit up as you press them.',
    opts: [{ k: 'mouse', t: 'toggle', l: 'Show mouse buttons' }, { k: 'space', t: 'toggle', l: 'Show space bar' }] },
  { id: 'clock', cat: 'HUD', name: 'Clock', hud: 1, desc: 'Your local time.',
    opts: [{ k: 'h24', t: 'toggle', l: '24 hour clock' }, { k: 'sec', t: 'toggle', l: 'Show seconds' }] },
  { id: 'timer', cat: 'HUD', name: 'Session timer', hud: 1, desc: 'How long this tab has been open.',
    opts: [{ t: 'button', l: 'Restart timer', fn: function () { t0 = Date.now(); } }] },
  { id: 'net', cat: 'HUD', name: 'Network', hud: 1, desc: 'Packets and data per second. Counts new server connections, so enable it before you join.',
    opts: [{ k: 'bw', t: 'toggle', l: 'Show data rate' }] },
  { id: 'zoom', cat: 'Visual', name: 'Zoom', desc: 'Hold a key to zoom in.',
    opts: [{ k: 'key', t: 'key', l: 'Zoom key' }, { k: 'amt', t: 'range', l: 'Zoom amount', min: 120, max: 500, u: '%' }] },
  { id: 'filt', cat: 'Visual', name: 'Color filters', desc: 'Saturation, contrast and brightness. Uses the graphics card, turn off if FPS drops.',
    opts: [{ k: 'sat', t: 'range', l: 'Saturation', min: 0, max: 200, u: '%' }, { k: 'con', t: 'range', l: 'Contrast', min: 80, max: 150, u: '%' }, { k: 'bri', t: 'range', l: 'Brightness', min: 60, max: 140, u: '%' }] },
  { id: 'rscale', cat: 'Performance', name: 'Render scale', noToggle: 1, desc: 'Draw the game at a lower resolution for more FPS. Needs a reload.' },
  { id: 'mask', cat: 'Chat', name: 'Password mask', desc: 'Types ***** in the chat box instead of your password after /login and /register.',
    opts: [{ k: 'style', t: 'select', l: 'Mask style', o: [['inline', 'Stars in the chat box'], ['cover', 'Cover box over the chat bar']] },
           { k: 'cmds', t: 'text', l: 'Hide text after these commands (comma separated)' },
           { k: 'ch', t: 'select', l: 'Mask character', o: [['*', '*  asterisk'], ['\u2022', '\u2022  dot']] },
           { k: 'gui', t: 'select', l: 'Game GUI scale (for alignment)', o: [['auto', 'Auto'], ['1', 'Small (1)'], ['2', 'Normal (2)'], ['3', 'Large (3)'], ['4', 'Huge (4)']] }] }
];
var byId = {};
MODS.forEach(function (m) { byId[m.id] = m; });

/* ------------------------------------------------------------------ HUD markup */
var body = document.body, gf = $('game_frame');
body.insertAdjacentHTML('beforeend',
'<div class="vx" id="vx-root">' +
'<div class="vx-mod" id="vx-m-fps" data-id="fps"><span id="vx-fps">0</span> FPS<small id="vx-ft"></small></div>' +
'<div class="vx-mod" id="vx-m-cps" data-id="cps"><span id="vx-cl">0</span><span id="vx-crw"> | <span id="vx-cr">0</span></span> CPS</div>' +
'<div class="vx-mod" id="vx-m-net" data-id="net">pkts --</div>' +
'<div class="vx-mod" id="vx-m-keys" data-id="keys">' +
' <div data-k="KeyW" style="grid-column:3/5">W</div>' +
' <div data-k="KeyA" style="grid-column:1/3;grid-row:2">A</div><div data-k="KeyS" style="grid-column:3/5;grid-row:2">S</div><div data-k="KeyD" style="grid-column:5/7;grid-row:2">D</div>' +
' <div class="vx-kmb" data-m="0" style="grid-column:1/4;grid-row:3">LMB<small id="vx-kl">0</small></div><div class="vx-kmb" data-m="2" style="grid-column:4/7;grid-row:3">RMB<small id="vx-kr">0</small></div>' +
' <div class="vx-ksp" data-k="Space" style="grid-column:1/7;grid-row:4;height:24px">&#8212;&#8212;&#8212;</div>' +
'</div>' +
'<div class="vx-mod" id="vx-m-clock" data-id="clock">--:--</div>' +
'<div class="vx-mod" id="vx-m-timer" data-id="timer">00:00:00</div>' +
'<div id="vx-mask"><span id="vx-mask-t"></span><i></i></div>' +
'<div id="vx-back"></div>' +
'<div id="vx-hudbar"><span>Drag the boxes to move them</span><button type="button" id="vx-hb-reset">Reset positions</button><button type="button" id="vx-hb-done" class="main">Done</button></div>' +
'<div id="vx-win" role="dialog" aria-label="Vox Client"></div>' +
'<div id="vx-toast">Press Right Shift for the Vox Client menu</div>' +
'</div>');
var win = $('vx-win');

/* ------------------------------------------------------------------ small DOM helper */
function h(tag, cls, kids, attrs) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (var a in attrs) e.setAttribute(a, attrs[a]);
  if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (k) {
    if (k == null) return;
    e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k);
  });
  return e;
}
var ICON = {
  all: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  HUD: 'M3 5h18v14H3zM7 9h4M7 13h10',
  Visual: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  Performance: 'M13 2L4 14h7l-1 8 9-12h-7z',
  Chat: 'M4 5h16v11H9l-5 4z',
  Profiles: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 20c0-4 4-6 8-6s8 2 8 6',
  Settings: 'M12 9a3 3 0 100 6 3 3 0 000-6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4'
};
function icon(n) {
  var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18');
  var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICON[n]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  s.appendChild(p); return s;
}
function keyName(c) { return String(c).replace('Key', '').replace('Digit', '').replace('Backquote', '`').replace('Right', ' Right').replace('Left', ' Left'); }

/* ------------------------------------------------------------------ menu */
var page = 'All', search = '', openMod = null, binding = null;

function buildWin() {
  win.textContent = '';
  var side = h('div', 'vx-side', [h('div', 'vx-logo', ['VOX', h('b', null, 'CLIENT')])]);
  ['All', 'HUD', 'Visual', 'Performance', 'Chat', 'Profiles', 'Settings'].forEach(function (c) {
    var b = h('button', 'vx-nav' + (page === c && !openMod ? ' on' : ''), [icon(c === 'All' ? 'all' : c), h('span', null, c === 'All' ? 'All mods' : c)], { type: 'button' });
    b.onclick = function () { page = c; openMod = null; binding = null; buildWin(); };
    side.appendChild(b);
  });
  side.appendChild(h('div', 'vx-grow'));
  var eb = h('button', 'vx-nav vx-edit', [icon('HUD'), h('span', null, 'Edit HUD layout')], { type: 'button' });
  eb.onclick = function () { setMode('edit'); };
  var fs = h('button', 'vx-nav', [icon('all'), h('span', null, 'Fullscreen')], { type: 'button' });
  fs.onclick = function () { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} };
  side.appendChild(eb); side.appendChild(fs);

  var inp = h('input', 'vx-search', null, { type: 'text', placeholder: 'Search mods', spellcheck: 'false', autocomplete: 'off' });
  inp.value = search;
  inp.oninput = function () { search = inp.value; openMod = null; renderMain(); };
  var x = h('button', 'vx-x', '\u2715', { type: 'button', title: 'Close (Right Shift)' });
  x.onclick = function () { setMode(null); };
  var top = h('div', 'vx-top', [inp, x]);
  var main = h('div', 'vx-main', null, { id: 'vx-main' });
  win.appendChild(side);
  win.appendChild(h('div', 'vx-right', [top, main]));
  renderMain();
}

function sw(on, fn) {
  var b = h('button', 'vx-sw', h('i'), { type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false' });
  b.onclick = function (e) { e.stopPropagation(); fn(); };
  return b;
}
function toggleMod(m) { var c = S.mods[m.id]; c.on = c.on ? 0 : 1; if (m.id === 'net' && c.on) installNet(); save(); apply(); renderMain(); }
function card(m) {
  var c = S.mods[m.id];
  var tg = m.noToggle ? null : sw(c.on, function () { toggleMod(m); });
  var gear = (m.opts || m.id === 'rscale') ? h('button', 'vx-gear', 'Settings', { type: 'button' }) : null;
  if (gear) gear.onclick = function (e) { e.stopPropagation(); openMod = m.id; renderMain(); };
  var el = h('div', 'vx-card2' + (c.on ? ' on' : ''), [
    h('div', 'vx-chead', [h('span', 'vx-cname', m.name), tg]),
    h('p', null, m.desc),
    h('div', 'vx-cfoot', [h('span', 'vx-tag', m.cat), gear])
  ]);
  if (gear) el.onclick = function () { openMod = m.id; renderMain(); };
  return el;
}
function control(m, o) {
  var c = S.mods[m.id], row = h('div', 'vx-row');
  var ctl;
  if (o.t === 'button') {
    ctl = h('button', 'vx-btn3', o.l, { type: 'button' });
    ctl.onclick = function () { o.fn(); };
    return ctl;
  }
  row.appendChild(h('label', null, o.l));
  if (o.t === 'toggle') ctl = sw(c[o.k], function () { c[o.k] = c[o.k] ? 0 : 1; save(); apply(); renderMain(); });
  else if (o.t === 'range') {
    var val = h('span', 'vx-val', c[o.k] + (o.u || ''));
    var r = h('input', null, null, { type: 'range', min: o.min, max: o.max });
    r.value = c[o.k];
    r.oninput = function () { c[o.k] = +r.value; val.textContent = r.value + (o.u || ''); save(); apply(); };
    ctl = h('div', 'vx-rng', [r, val]);
  } else if (o.t === 'select') {
    ctl = h('select', null, o.o.map(function (p) { return h('option', null, p[1], { value: p[0] }); }));
    ctl.value = String(c[o.k]);
    ctl.onchange = function () { c[o.k] = ctl.value; save(); apply(); };
  } else if (o.t === 'key') {
    ctl = h('button', 'vx-btn3', binding === o.k ? 'Press a key...' : keyName(c[o.k]), { type: 'button' });
    ctl.onclick = function () { binding = o.k; renderMain(); };
  } else if (o.t === 'text') {
    row.className = 'vx-row col';
    ctl = h('input', 'vx-txt', null, { type: 'text', spellcheck: 'false', autocomplete: 'off' });
    ctl.value = c[o.k];
    ctl.oninput = function () { c[o.k] = ctl.value; save(); };
  }
  row.appendChild(ctl);
  return row;
}
function modPage(m) {
  var box = h('div', 'vx-mp');
  var back = h('button', 'vx-back2', '\u2190 All mods', { type: 'button' });
  back.onclick = function () { openMod = null; binding = null; renderMain(); };
  box.appendChild(back);
  var c = S.mods[m.id];
  box.appendChild(h('div', 'vx-mph', [h('h2', null, m.name), m.noToggle ? null : sw(c.on, function () { toggleMod(m); })]));
  box.appendChild(h('p', 'vx-mpd', m.desc));
  if (m.id === 'rscale') {
    var note = h('p', 'vx-note', '');
    var sel = h('select', null, [['1', '100% (sharpest)'], ['0.85', '85%'], ['0.75', '75%'], ['0.6', '60%'], ['0.5', '50% (fastest)']].map(function (p) { return h('option', null, p[1], { value: p[0] }); }));
    try { sel.value = localStorage.getItem('vx-dpr') || '1'; } catch (e) {}
    if (!sel.value) sel.value = '1';
    sel.onchange = function () { try { sel.value === '1' ? localStorage.removeItem('vx-dpr') : localStorage.setItem('vx-dpr', sel.value); } catch (e) {} note.textContent = 'Saved. Reload the page to apply.'; };
    box.appendChild(h('div', 'vx-row', [h('label', null, 'Render scale'), sel]));
    box.appendChild(note);
    var rl = h('button', 'vx-btn3', 'Reload now', { type: 'button' }); rl.onclick = function () { location.reload(); };
    box.appendChild(rl);
  }
  (m.opts || []).forEach(function (o) { box.appendChild(control(m, o)); });
  if (m.id === 'mask') {
    box.appendChild(h('p', 'vx-note', 'After /login you type as normal, but the game\u2019s own chat box shows * for each letter. The real password is only put back at the instant you press Enter, so the server still gets it. While typing the password, cursor keys are ignored (use Backspace to fix mistakes). Only what you see is hidden. \u201cCover box\u201d draws a black bar over the chat bar instead; use it if stars ever misbehave, and pick your GUI scale below so the bar lines up.'));
  }
  return box;
}
function presets() {
  var wrap = h('div', 'vx-mp');
  wrap.appendChild(h('h2', null, 'Quick profiles'));
  wrap.appendChild(h('p', 'vx-mpd', 'One click setups. Your HUD positions stay where they are.'));
  [['Performance', 'Only the FPS counter, no filters. Best for old PCs.', 'perf'], ['PvP', 'FPS, CPS and keystrokes on, filters off.', 'pvp'], ['Visual', 'FPS counter with a little extra color.', 'visual'], ['Defaults', 'Put every mod setting back to normal.', 'def']].forEach(function (p) {
    var b = h('button', 'vx-prof', [h('b', null, p[0]), h('span', null, p[1])], { type: 'button' });
    b.onclick = function () { preset(p[2]); b.classList.add('done'); setTimeout(function () { b.classList.remove('done'); }, 700); };
    wrap.appendChild(b);
  });
  return wrap;
}
function settingsPage() {
  var wrap = h('div', 'vx-mp');
  wrap.appendChild(h('h2', null, 'Look'));
  function sel(k, l, opts) {
    var s = h('select', null, opts.map(function (p) { return h('option', null, p[1], { value: p[0] }); }));
    s.value = S.ui[k]; s.onchange = function () { S.ui[k] = s.value; save(); apply(); };
    return h('div', 'vx-row', [h('label', null, l), s]);
  }
  function rng(k, l, min, max, u) {
    var val = h('span', 'vx-val', S.ui[k] + u);
    var r = h('input', null, null, { type: 'range', min: min, max: max }); r.value = S.ui[k];
    r.oninput = function () { S.ui[k] = +r.value; val.textContent = r.value + u; save(); apply(); };
    return h('div', 'vx-row', [h('label', null, l), h('div', 'vx-rng', [r, val])]);
  }
  wrap.appendChild(sel('style', 'HUD style', [['dark', 'Dark'], ['glass', 'Glass']]));
  wrap.appendChild(rng('scale', 'HUD size', 60, 160, '%'));
  wrap.appendChild(rng('op', 'HUD background', 0, 80, '%'));
  wrap.appendChild(rng('blur', 'HUD blur (costs speed)', 0, 20, 'px'));
  var col = h('input', null, null, { type: 'color' }); col.value = S.ui.acc;
  col.oninput = function () { S.ui.acc = col.value; save(); apply(); };
  wrap.appendChild(h('div', 'vx-row', [h('label', null, 'Accent color'), col]));
  wrap.appendChild(h('h2', 'vx-h2b', 'HUD'));
  wrap.appendChild(h('div', 'vx-row', [h('label', null, 'Show HUD on menu screens'), sw(S.ui.menus, function () { S.ui.menus = S.ui.menus ? 0 : 1; save(); apply(); renderMain(); })]));
  wrap.appendChild(h('p', 'vx-note', 'Off by default: the HUD appears once you are in a world, so it never sits on top of the game\u2019s own menus.'));
  var rp = h('button', 'vx-btn3', 'Reset HUD positions', { type: 'button' }); rp.onclick = resetPos;
  var ra = h('button', 'vx-btn3 danger', 'Reset everything', { type: 'button' });
  ra.onclick = function () { S = clone(DEF); save(); apply(); buildWin(); };
  wrap.appendChild(h('div', 'vx-btns', [rp, ra]));
  wrap.appendChild(h('h2', 'vx-h2b', 'Old PC tips'));
  wrap.appendChild(h('p', 'vx-note', 'In the game\u2019s Video Settings: render distance 4 to 6, graphics Fast, smooth lighting Off, clouds Off, particles Minimal, entity shadows Off, max framerate 60. Close other tabs and use a 64-bit Chrome or Edge. Color filters and HUD blur use the graphics card.'));
  return wrap;
}

function renderMain() {
  var main = $('vx-main'); if (!main) return;
  main.textContent = '';
  var q = search.trim().toLowerCase();
  if (openMod) { main.appendChild(modPage(byId[openMod])); return; }
  if (q) {
    var hits = MODS.filter(function (m) { return (m.name + ' ' + m.desc + ' ' + m.cat).toLowerCase().indexOf(q) >= 0; });
    main.appendChild(h('h2', 'vx-h', hits.length ? 'Results' : 'No mods match \u201c' + search + '\u201d'));
    var g = h('div', 'vx-grid'); hits.forEach(function (m) { g.appendChild(card(m)); }); main.appendChild(g); return;
  }
  if (page === 'Profiles') { main.appendChild(presets()); return; }
  if (page === 'Settings') { main.appendChild(settingsPage()); return; }
  (page === 'All' ? CATS : [page]).forEach(function (cat) {
    var list = MODS.filter(function (m) { return m.cat === cat; });
    if (!list.length) return;
    main.appendChild(h('h2', 'vx-h', cat));
    var g = h('div', 'vx-grid'); list.forEach(function (m) { g.appendChild(card(m)); }); main.appendChild(g);
  });
}

/* ------------------------------------------------------------------ modes: menu / HUD edit */
var mode = null;
function setMode(m) {
  mode = m; binding = null;
  body.classList.toggle('vx-open', m === 'menu');
  body.classList.toggle('vx-edit', m === 'edit');
  if (m) { clearKeys(); setZoom(0); try { document.exitPointerLock(); } catch (e) {} }
  if (m === 'menu') { if (!win.firstChild) buildWin(); else renderMain(); }
  apply();
}
function toggleMenu() { setMode(mode ? null : 'menu'); }
window.VX = { open: function () { setMode('menu'); }, close: function () { setMode(null); }, toggle: toggleMenu };
$('vx-back').addEventListener('mousedown', function () { setMode(null); });
$('vx-hb-done').onclick = function () { setMode('menu'); };
$('vx-hb-reset').onclick = function () { resetPos(); };
function resetPos() { for (var id in DEF.mods) if ('x' in DEF.mods[id]) { S.mods[id].x = DEF.mods[id].x; S.mods[id].y = DEF.mods[id].y; } save(); apply(); }

/* ------------------------------------------------------------------ applying settings to the page */
var inWorld = false;
function apply() {
  var r = document.documentElement.style, a = S.ui.op / 100;
  r.setProperty('--vx-scale', S.ui.scale / 100);
  r.setProperty('--vx-blur', S.ui.blur + 'px');
  r.setProperty('--vx-acc', S.ui.acc);
  r.setProperty('--vx-bg', S.ui.style === 'glass' ? 'rgba(255,255,255,' + (a * .5) + ')' : 'rgba(0,0,0,' + a + ')');
  r.setProperty('--vx-bd', S.ui.style === 'glass' ? '.3' : '.08');
  body.classList.toggle('vx-blur', S.ui.blur > 0);
  body.classList.toggle('vx-nohud', !(inWorld || S.ui.menus || mode === 'edit'));
  ['fps', 'cps', 'keys', 'clock', 'timer', 'net'].forEach(function (id) {
    var el = $('vx-m-' + id), m = S.mods[id];
    el.style.display = (m.on || mode === 'edit') ? '' : 'none';
    el.classList.toggle('vx-ghost', !m.on);
    el.style.left = m.x + '%'; el.style.top = m.y + '%';
  });
  $('vx-crw').style.display = S.mods.cps.right ? '' : 'none';
  var k = $('vx-m-keys');
  k.classList.toggle('no-mouse', !S.mods.keys.mouse); k.classList.toggle('no-space', !S.mods.keys.space);
  if (gf) {
    var f = [], F = S.mods.filt;
    if (F.on) {
      if (F.sat !== 100) f.push('saturate(' + F.sat / 100 + ')');
      if (F.con !== 100) f.push('contrast(' + F.con / 100 + ')');
      if (F.bri !== 100) f.push('brightness(' + F.bri / 100 + ')');
    }
    gf.style.filter = f.join(' ');
  }
}
function preset(p) {
  var M = S.mods;
  if (p === 'def') { S.mods = clone(DEF.mods); S.ui = clone(DEF.ui); M = S.mods; }
  if (p === 'perf') { M.fps.on = 1; M.cps.on = 0; M.keys.on = 0; M.clock.on = 0; M.timer.on = 0; M.net.on = 0; M.filt.on = 0; S.ui.blur = 0; S.ui.style = 'dark'; }
  if (p === 'pvp') { M.fps.on = 1; M.cps.on = 1; M.keys.on = 1; M.filt.on = 0; S.ui.blur = 0; }
  if (p === 'visual') { M.fps.on = 1; M.filt.on = 1; M.filt.sat = 125; M.filt.con = 105; }
  save(); apply();
}

/* ------------------------------------------------------------------ zoom / keys / clicks */
function setZoom(on) {
  if (!gf) return;
  gf.style.transition = 'transform .1s';
  gf.style.transform = on ? 'scale(' + S.mods.zoom.amt / 100 + ')' : '';
}
function clearKeys() { document.querySelectorAll('#vx-m-keys .on').forEach(function (d) { d.classList.remove('on'); }); }
function inUI(t) { return t && t.closest && t.closest('#vx-win,#vx-hudbar'); }

window.addEventListener('keydown', function (e) {
  if (synth) return;
  if (e.code === 'ShiftRight') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { if (mode === 'edit') setMode('menu'); else toggleMenu(); } return; }
  if (binding) {
    if (e.code !== 'Escape') { S.mods[openMod][binding] = e.code; save(); }
    binding = null; renderMain(); e.stopImmediatePropagation(); e.preventDefault(); return;
  }
  if (mode) {
    if (e.code === 'Escape') { if (mode === 'edit') setMode('menu'); else if (openMod) { openMod = null; renderMain(); } else setMode(null); }
    e.stopImmediatePropagation();
    if (!inUI(e.target)) e.preventDefault();          // keep typing in the menu's own text boxes working
    return;
  }
  var z = S.mods.zoom;
  if (z.on && e.code === z.key && !e.repeat) setZoom(1);
  var d = document.querySelector('#vx-m-keys [data-k="' + e.code + '"]'); if (d) d.classList.add('on');
  if (maskKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); swallowed[e.code] = 1; return; }
}, true);
window.addEventListener('keyup', function (e) {
  if (synth) return;
  if (e.code === 'ShiftRight') { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (swallowed[e.code]) { delete swallowed[e.code]; e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (e.code === S.mods.zoom.key) setZoom(0);
  if (mode) { e.stopImmediatePropagation(); return; }
  var d = document.querySelector('#vx-m-keys [data-k="' + e.code + '"]'); if (d) d.classList.remove('on');
}, true);
window.addEventListener('blur', function () { clearKeys(); setZoom(0); });
var cl = [], cr = [];
window.addEventListener('mousedown', function (e) {
  if (mode) return;
  var d = document.querySelector('#vx-m-keys [data-m="' + e.button + '"]'); if (d) d.classList.add('on');
  if (e.button === 0) cl.push(performance.now()); else if (e.button === 2) cr.push(performance.now());
}, true);
window.addEventListener('mouseup', function (e) {
  var d = document.querySelector('#vx-m-keys [data-m="' + e.button + '"]'); if (d) d.classList.remove('on');
}, true);
['vx-back', 'vx-win', 'vx-hudbar'].forEach(function (id) {
  ['mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'pointerdown', 'pointerup', 'dblclick'].forEach(function (t) {
    $(id).addEventListener(t, function (e) { e.stopPropagation(); });
  });
});

/* HUD dragging with edge snapping */
var drag = null;
document.querySelectorAll('.vx-mod').forEach(function (el) {
  ['mousedown', 'mouseup', 'click', 'contextmenu'].forEach(function (t) { el.addEventListener(t, function (e) { if (mode === 'edit') e.stopPropagation(); }); });
  el.addEventListener('pointerdown', function (e) {
    if (mode !== 'edit') return;
    var r = el.getBoundingClientRect(); drag = { el: el, dx: e.clientX - r.left, dy: e.clientY - r.top };
    try { el.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
  });
  el.addEventListener('pointermove', function (e) {
    if (!drag || drag.el !== el) return;
    var w = window.innerWidth, hh = window.innerHeight, r = el.getBoundingClientRect();
    var x = e.clientX - drag.dx, y = e.clientY - drag.dy, sn = 10;
    if (Math.abs(x - 8) < sn) x = 8; if (Math.abs(x + r.width - (w - 8)) < sn) x = w - 8 - r.width; if (Math.abs(x + r.width / 2 - w / 2) < sn) x = w / 2 - r.width / 2;
    if (Math.abs(y - 8) < sn) y = 8; if (Math.abs(y + r.height - (hh - 8)) < sn) y = hh - 8 - r.height; if (Math.abs(y + r.height / 2 - hh / 2) < sn) y = hh / 2 - r.height / 2;
    x = Math.max(0, Math.min(w - 40, x)); y = Math.max(0, Math.min(hh - 30, y));
    el.style.left = (x / w * 100) + '%'; el.style.top = (y / hh * 100) + '%';
  });
  function end() { if (!drag || drag.el !== el) return; var m = S.mods[el.dataset.id]; m.x = parseFloat(el.style.left); m.y = parseFloat(el.style.top); drag = null; save(); }
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
});

/* ------------------------------------------------------------------ packet counter (wraps WebSocket for new connections) */
var net = { on: false, s: 0, r: 0, sb: 0, rb: 0 };
function size(d) { try { return d.byteLength || d.size || d.length || 0; } catch (e) { return 0; } }
function installNet() {
  if (net.on || !window.WebSocket) return;
  try {
    var N = window.WebSocket;
    var W = function (u, p) {
      var ws = p === undefined ? new N(u) : new N(u, p);
      try {
        var os = ws.send; ws.send = function (d) { net.s++; net.sb += size(d); return os.apply(ws, arguments); };
        ws.addEventListener('message', function (ev) { net.r++; net.rb += size(ev.data); });
      } catch (e) {}
      return ws;
    };
    W.prototype = N.prototype; ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (k) { W[k] = N[k]; });
    window.WebSocket = W; net.on = true;
  } catch (e) {}
}
if (S.mods.net.on) installNet();

/* ------------------------------------------------------------------ 1 second HUD loop (one rAF counter, DOM touched once a second) */
function pad(n) { return ('0' + n).slice(-2); }
var frames = 0, last = performance.now(), ps = 0, pr = 0, psb = 0, prb = 0;
(function loop(t) {
  frames++;
  if (t - last >= 1000) {
    var dt = (t - last) / 1000, fps = Math.round(frames / dt); frames = 0; last = t;
    var M = S.mods;
    if (M.fps.on || mode === 'edit') { $('vx-fps').textContent = fps; $('vx-ft').textContent = M.fps.ms && fps ? ' \u00b7 ' + (1000 / fps).toFixed(1) + ' ms' : ''; }
    var n = performance.now();
    cl = cl.filter(function (c) { return n - c < 1000; }); cr = cr.filter(function (c) { return n - c < 1000; });
    if (M.cps.on || M.keys.on) { $('vx-cl').textContent = cl.length; $('vx-cr').textContent = cr.length; $('vx-kl').textContent = cl.length; $('vx-kr').textContent = cr.length; }
    if (M.clock.on) {
      var d = new Date(), hr = d.getHours(), s = M.clock.sec ? ':' + pad(d.getSeconds()) : '';
      $('vx-m-clock').textContent = M.clock.h24 ? pad(hr) + ':' + pad(d.getMinutes()) + s : ((hr % 12) || 12) + ':' + pad(d.getMinutes()) + s + (hr < 12 ? ' AM' : ' PM');
    }
    if (M.timer.on) { var sec = Math.floor((Date.now() - t0) / 1000); $('vx-m-timer').textContent = pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor(sec / 60) % 60) + ':' + pad(sec % 60); }
    if (M.net.on) {
      $('vx-m-net').textContent = net.on
        ? 'pkts \u2191' + Math.round((net.s - ps) / dt) + ' \u2193' + Math.round((net.r - pr) / dt) + '/s' + (M.net.bw ? ' \u00b7 ' + (((net.sb - psb) + (net.rb - prb)) / dt / 1024).toFixed(1) + ' KB/s' : '')
        : 'pkts: join a server first';
      ps = net.s; pr = net.r; psb = net.sb; prb = net.rb;
    }
  }
  requestAnimationFrame(loop);
})(last);

document.addEventListener('pointerlockchange', function () {
  if (document.pointerLockElement && !inWorld) { inWorld = true; apply(); }
});

/* ------------------------------------------------------------------ /login password mask
   The game draws chat on its canvas, so we cannot change the letters it draws. Instead, while the chat box holds
   "/login something", a cover the size of the chat box is drawn on top, showing ***** instead.
   The game does not expose its chat text to the page (its hidden input only holds a placeholder), so we follow the
   keys you press, the same way the keystrokes HUD does. When we cannot be sure what is in the box (cursor keys,
   paste, select all) we keep the cover on rather than risk showing the password.
   Nothing typed is stored beyond the open chat line, logged or sent anywhere. For Up-arrow history we only remember
   WHETHER an old line was a protected command and how long it was, never its text. */
var maskEl = $('vx-mask'), maskT = $('vx-mask-t');
var kb = '', rec = null, latch = null, kbOK = true, hold = null, lastParts = null;
var hist = [], hpos = 0, hbuf = null, slashT = 0, lockSeen = false;
function maskList() { return S.mods.mask.cmds.toLowerCase().split(/[\s,]+/).filter(Boolean); }
function parseLine(txt, anchored) {
  var list = maskList(), re = /(^|[^\/])\/([^\s\/]+)(\s+)/g, m, best = null;
  while ((m = re.exec(txt))) {
    if (anchored && m.index + m[1].length !== 0) continue;
    if (list.indexOf(m[2].toLowerCase()) >= 0) best = { head: '/' + m[2] + ' ', n: txt.length - (m.index + m[1].length + 1 + m[2].length + m[3].length) };
  }
  return best;
}
function curParts() {
  var p = null;
  if (rec) p = { head: rec.head, n: rec.n + kb.length };
  else p = parseLine(kb, lockSeen);
  if (p) latch = p; else if (kbOK) latch = null; else if (latch) p = latch;
  return p;
}
function resetLine() { sec = null; kb = ''; rec = null; latch = null; kbOK = true; hpos = hist.length; hbuf = null; }
function sameEntry(a, b) { return a && b && ((a.p && b.p && a.p.head === b.p.head && a.p.n === b.p.n) || (!a.p && !b.p && a.s === b.s)); }
function sendLine() {
  var p = curParts(), e = p ? { p: { head: p.head, n: p.n }, s: null } : { p: null, s: kb };
  if (p || kb) { if (!sameEntry(hist[hist.length - 1], e)) { hist.push(e); if (hist.length > 100) hist.shift(); } }
  if (p) hold = { until: performance.now() + 300, p: p };
  resetLine();
}
function moveHist(d) {
  var max = hist.length, i = Math.max(0, Math.min(max, hpos + d));
  if (i === hpos) return;
  if (i === max) { hpos = max; if (hbuf) { kb = hbuf.kb; rec = hbuf.rec; } else { kb = ''; rec = null; } }
  else {
    if (hpos === max) hbuf = { kb: kb, rec: rec };
    var e = hist[i]; hpos = i;
    if (e.p) { rec = { head: e.p.head, n: e.p.n }; kb = ''; } else { rec = null; kb = e.s; }
  }
  latch = null; kbOK = true;
}
var sec = null;            // real characters typed after "/login " (inline mode only, kept until Enter/Esc)
function pickTarget() {
  for (var i = 0; i < keyTargets.length; i++) if (keyTargets[i].tagName === 'CANVAS') return keyTargets[i];
  var cv = gf && gf.querySelector('canvas');
  return keyTargets[0] || cv || window;
}
function fire(type, o) {
  var ev = new KeyboardEvent(type, { key: o.key, code: o.code || '', keyCode: o.keyCode || 0, which: o.keyCode || 0, shiftKey: !!o.shiftKey, altKey: !!o.altKey, ctrlKey: !!o.ctrlKey, metaKey: !!o.metaKey, bubbles: true, cancelable: true, composed: true });
  synth = true;
  try { pickTarget().dispatchEvent(ev); } finally { synth = false; }
}
function tap(o) { fire('keydown', o); fire('keyup', o); }
function hin() { return document.querySelector('[data-eagler-text-input]'); }
/* the game takes typed letters from the hidden text field's beforeinput event (keys only carry key codes) */
function typeIn(ch) {
  var el = hin(); if (!el) return;
  synth = true;
  try { el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: ch, bubbles: true, cancelable: true, composed: true })); } finally { synth = false; }
}
function delIn() {
  var el = hin(); if (!el) return;
  synth = true;
  try { el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentBackward', data: null, bubbles: true, cancelable: true, composed: true })); } finally { synth = false; }
}
function replaySecret() {
  var n = sec.length, p = parseLine(kb, true), head = p ? p.head : '/';
  var i;
  for (i = 0; i < n; i++) delIn();
  for (i = 0; i < n; i++) typeIn(sec[i]);
  tap({ key: 'Enter', code: 'Enter', keyCode: 13 });
  hist.push({ p: { head: head, n: n }, s: null }); if (hist.length > 100) hist.shift();
  resetLine();
}
function secretKey(e) {
  var c = e.code, altgr = e.getModifierState && e.getModifierState('AltGraph');
  if (c === 'Enter' || c === 'NumpadEnter') { replaySecret(); return true; }
  if (c === 'Escape') { resetLine(); return false; }
  if (/^(Shift|Control|Alt|Meta|CapsLock)/.test(c)) return false;
  if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (sec.length) sec.pop(); else { sec = null; kb = kb.slice(0, -1); }
    return false;
  }
  if ((e.ctrlKey || e.metaKey) && !altgr) {
    if (c === 'KeyV' && navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (t) {
        if (!sec) return;
        t = String(t).replace(/[\r\n]+/g, '');
        for (var i = 0; i < t.length && sec.length < 250; i++) { sec.push(t.charAt(i)); typeIn('*'); }
      }).catch(function () {});
    }
    return true;
  }
  if (e.key && e.key.length === 1) {
    if (sec.length >= 250) return true;
    sec.push(e.key);
    typeIn('*');
    return true;
  }
  return true;                       // cursor keys, Tab, Home/End, Delete...: ignored so the stars and the real text stay in step
}
function maskKey(e) {
  if (!S.mods.mask.on) return false;
  var locked = !!document.pointerLockElement;
  if (locked) { if (e.key === '/') slashT = performance.now(); return false; }
  var inline = S.mods.mask.style !== 'cover';
  if (inline && sec) return secretKey(e);
  if (e.code === 'Enter' || e.code === 'NumpadEnter') { sendLine(); return false; }
  if (e.code === 'Escape') { var p0 = curParts(); if (p0) hold = { until: performance.now() + 300, p: p0 }; resetLine(); return false; }
  var altgr = e.getModifierState && e.getModifierState('AltGraph');
  if ((e.ctrlKey || e.metaKey) && !altgr) { if (e.code !== 'ControlLeft' && e.code !== 'ControlRight') kbOK = false; return false; }
  if (e.key === 'Backspace') { if (kb.length) kb = kb.slice(0, -1); else if (rec && rec.n > 0) rec.n--; return false; }
  if (e.code === 'ArrowUp') { moveHist(-1); return false; }
  if (e.code === 'ArrowDown') { moveHist(1); return false; }
  if (e.key && e.key.length === 1) {
    kb += e.key; if (kb.length > 400) kb = kb.slice(-400);
    if (inline && !rec && kbOK) { var p = parseLine(kb, true); if (p && p.n === 0) sec = []; }
    return false;
  }
  if (/^(Arrow|Home|End|Delete|Tab|Insert|Page)/.test(e.code)) kbOK = false;
  return false;
}
document.addEventListener('pointerlockchange', function () {
  if (document.pointerLockElement) { lockSeen = true; resetLine(); }
  else {
    var wasSlash = performance.now() - slashT < 800;
    resetLine(); if (wasSlash) kb = '/';
  }
});
function guiScale(fw, fh) {
  var g = S.mods.mask.gui, max = g === 'auto' ? 0 : +g, i = 1;
  while (i !== max && i < fw && i < fh && Math.floor(fw / (i + 1)) >= 320 && Math.floor(fh / (i + 1)) >= 240) i++;
  return i;
}
var maskShown = false;
function maskTick() {
  var show = false, p = null;
  if (S.mods.mask.on && !document.pointerLockElement && !mode) {
    p = curParts();
    if (!p && hold && performance.now() < hold.until) p = hold.p;
    if (S.mods.mask.style !== 'cover' && !rec) p = null;      // inline mode: the game shows the stars itself; the cover only hides an Up-arrow recalled line
  }
  if (p) {
    lastParts = p;
    var cv = gf && gf.querySelector('canvas');
    if (cv && cv.width > 0) {
      var r = cv.getBoundingClientRect(), k = r.width / cv.width, s = guiScale(cv.width, cv.height) * k, st = maskEl.style;
      st.left = (r.left + 2 * s) + 'px'; st.width = (r.width - 4 * s) + 'px';
      st.top = (r.bottom - 14 * s) + 'px'; st.height = (12 * s) + 'px';
      st.fontSize = (8 * s) + 'px'; st.paddingLeft = (2 * s) + 'px'; st.lineHeight = (12 * s) + 'px';
      var out = p.head + new Array(p.n + 1).join(S.mods.mask.ch || '*');
      if (maskT.textContent !== out) maskT.textContent = out;
      show = true;
    }
  }
  if (show !== maskShown) { maskShown = show; maskEl.style.display = show ? 'block' : 'none'; }
}
window.addEventListener('keydown', maskTick, false);     // after maskKey (capture) has updated the line, before the next paint
window.addEventListener('keyup', maskTick, true);
window.addEventListener('mousedown', maskTick, true);
setInterval(maskTick, 50);
window.addEventListener('paste', function (e) {
  if (!S.mods.mask.on || document.pointerLockElement) return;
  try { var t = (e.clipboardData && e.clipboardData.getData('text')) || ''; if (t) { kb += t.replace(/[\r\n]+/g, ''); kbOK = false; } } catch (x) {}
}, true);
window.__vxResetLine = resetLine;
window.__vxMaskDebug = function () { return { kb: kb.length, rec: !!rec, latch: !!latch, lockSeen: lockSeen, hist: hist.length }; };

/* ------------------------------------------------------------------ first start */
apply();
var ls = $('loading_screen');
if (ls && ls.firstElementChild && !$('vx-brand')) ls.firstElementChild.insertAdjacentHTML('afterbegin', '<div id="vx-brand">Vox Client<small>Eaglercraft 26.2 build</small></div>');
var tm = setInterval(function () {
  var l = $('loading_screen');
  if (!l || getComputedStyle(l).display === 'none' || l.classList.contains('is-ready')) {
    var t = $('vx-toast'); t.style.display = 'block'; clearInterval(tm); setTimeout(function () { t.style.display = 'none'; }, 6000);
  }
}, 700);
window.__vxCfg = function () { return S; };
})();

/* ===== Vox Client: profile pill, account switcher, background picker ===== */
(function () {
try {
var BG = [['blackhole', 'Black Hole'], ['aurora', 'Aurora'], ['synthwave', 'Synthwave'], ['nebula', 'Nebula'], ['ocean', 'Deep Sea']];
var PKEY = '_eaglercraftX.p', AK = 'vx-accts', BK = 'vx-bg';
function $(i) { return document.getElementById(i); }
function lget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function ldel(k) { try { localStorage.removeItem(k); } catch (e) {} }
var bgId = lget(BK); if (!BG.some(function (b) { return b[0] === bgId; })) bgId = 'blackhole';
document.documentElement.style.setProperty('--vx-ls', 'url(backgrounds/' + bgId + '.jpg)');

/* ---------- accounts ---------- */
var A = null; try { A = JSON.parse(lget(AK) || 'null'); } catch (e) {}
if (!A || !A.list || !A.list.length) A = { active: 'main', list: [{ id: 'main', name: 'Player', head: null, snap: lget(PKEY) }] };
try {
  var pend = sessionStorage.getItem('vx-pending');
  if (pend) {
    sessionStorage.removeItem('vx-pending');
    var tg = A.list.filter(function (a) { return a.id === pend; })[0];
    if (tg) { if (tg.snap != null) lset(PKEY, tg.snap); else ldel(PKEY); A.active = pend; }
  }
} catch (e) {}
function cur() { return A.list.filter(function (a) { return a.id === A.active; })[0] || A.list[0]; }
function saveA() { lset(AK, JSON.stringify(A)); }
function b64bytes(v) { try { var s = atob(v), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; } catch (e) { return null; } }
function gunzip(u) { var ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); w.write(u); w.close(); return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
function findName(b) {
  var key = [117, 115, 101, 114, 110, 97, 109, 101];
  for (var i = 0; i < b.length - 12; i++) {
    var ok = true; for (var k = 0; k < 8; k++) if (b[i + k] !== key[k]) { ok = false; break; }
    if (!ok) continue;
    var len = (b[i + 8] << 8) | b[i + 9];
    if (len >= 3 && len <= 16) { var s = ''; for (var j = 0; j < len; j++) s += String.fromCharCode(b[i + 10 + j]); if (/^[A-Za-z0-9_]+$/.test(s)) return s; }
  }
  return null;
}
function parseName(v) {
  if (!v) return Promise.resolve(null);
  var u = b64bytes(v) || new TextEncoder().encode(v);
  var first = findName(u); if (first) return Promise.resolve(first);
  if (u[0] === 0x1f && u[1] === 0x8b && window.DecompressionStream) return gunzip(u).then(findName).catch(function () { return null; });
  return Promise.resolve(null);
}
function snapshot() {
  var c = cur(), v = lget(PKEY);
  if (v !== c.snap) { c.snap = v; saveA(); parseName(v).then(function (n) { if (n && n !== c.name) { c.name = n; saveA(); render(); } }); }
}
var STEVE = ['bbbbbbbb', 'bbbbbbbb', 'bssssssb', 'ssssssss', 'sweessews', 'ssssssss', 'sssmmsss', 'sssmmsss'];
var SC = { b: '#4a3321', s: '#c58c68', w: '#ffffff', e: '#4b3fb8', m: '#8a5a3c' };
var steveUrl = (function () { var c = document.createElement('canvas'); c.width = c.height = 8; var x = c.getContext('2d');
  for (var y = 0; y < 8; y++) for (var i = 0; i < 8; i++) { x.fillStyle = SC[STEVE[y][i]]; x.fillRect(i, y, 1, 1); } return c.toDataURL(); })();
function headOf(a) { return a.head || steveUrl; }
function headFromFile(file, cb) {
  var img = new Image(); img.onload = function () { var c = document.createElement('canvas'); c.width = c.height = 32; var x = c.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(img, 8, 8, 8, 8, 0, 0, 32, 32); if (img.width >= 48) x.drawImage(img, 40, 8, 8, 8, 0, 0, 32, 32); cb(c.toDataURL()); };
  img.onerror = function () { cb(null); }; img.src = URL.createObjectURL(file);
}

/* ---------- markup ---------- */
document.body.insertAdjacentHTML('beforeend',
'<div id="vx-pill"><button id="vx-pillbtn" type="button"><img id="vx-head" alt=""><span id="vx-pname">Player</span><i></i></button>' +
'<div id="vx-menu"><div id="vx-acclist"></div><button id="vx-addacc" type="button">+ Add account</button><hr>' +
'<button id="vx-bgbtn" type="button">Backgrounds</button><button id="vx-hudbtn" type="button">Mods menu (Right Shift)</button></div></div>' +
'<div class="vx-overlay" id="vx-addbox"><div class="vx-box vx-form" style="width:min(430px,94vw)"><h3>Add account</h3>' +
'<p>Each account keeps its own username and skin. A new account starts empty: after the game loads, open Edit Profile and set the same username and skin. Vox Client remembers it from then on.</p>' +
'<label>Username</label><input type="text" id="vx-newname" maxlength="16" autocomplete="off" spellcheck="false">' +
'<label>Skin picture for the head icon (optional PNG)</label><div class="pv"><img id="vx-newhead" alt=""><input type="file" id="vx-newskin" accept="image/png"></div>' +
'<div class="vx-foot"><span id="vx-addmsg"></span><button class="vx-btn2" id="vx-addcancel" type="button">Cancel</button><button class="vx-btn2 main" id="vx-addok" type="button">Add and switch</button></div></div></div>' +
'<div class="vx-overlay" id="vx-bgbox"><div class="vx-box"><h3>Backgrounds</h3><p>The title screen background slowly turns around you. Pick one and the page reloads with it.</p>' +
'<div id="vx-bggrid"></div><div class="vx-foot"><span id="vx-bgmsg"></span><button class="vx-btn2" id="vx-bgclose" type="button">Close</button><button class="vx-btn2 main" id="vx-bgapply" type="button">Apply and reload</button></div></div></div>');

var pill = $('vx-pill');
['mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress'].forEach(function (t) {
  [pill, $('vx-addbox'), $('vx-bgbox')].forEach(function (el) { el.addEventListener(t, function (e) { e.stopPropagation(); }); });
});
function render() {
  var c = cur(); $('vx-head').src = headOf(c); $('vx-pname').textContent = c.name;
  var list = $('vx-acclist'); list.innerHTML = '';
  A.list.forEach(function (a) {
    var b = document.createElement('button'); b.type = 'button'; if (a.id === A.active) b.className = 'on';
    var im = document.createElement('img'); im.src = headOf(a); var sp = document.createElement('span'); sp.textContent = a.name;
    b.appendChild(im); b.appendChild(sp);
    if (a.id === A.active) { var ck = document.createElement('span'); ck.className = 'chk'; ck.textContent = '\u2713'; b.appendChild(ck); }
    else { var d = document.createElement('span'); d.className = 'del'; d.textContent = '\u00d7'; d.title = 'Remove account';
      d.onclick = function (e) { e.stopPropagation(); if (confirm('Remove account ' + a.name + ' from Vox Client?')) { A.list = A.list.filter(function (x) { return x.id !== a.id; }); saveA(); render(); } }; b.appendChild(d); }
    b.onclick = function () { switchTo(a.id); };
    list.appendChild(b);
  });
}
function switchTo(id) { if (id === A.active) return; snapshot(); try { sessionStorage.setItem('vx-pending', id); } catch (e) {} saveA(); location.reload(); }
$('vx-pillbtn').onclick = function () { pill.classList.toggle('open'); };
document.addEventListener('mousedown', function (e) { if (!pill.contains(e.target)) pill.classList.remove('open'); }, true);
document.addEventListener('pointerlockchange', function () { pill.classList.toggle('hide', !!document.pointerLockElement); if (document.pointerLockElement) pill.classList.remove('open'); });

var newHead = null;
$('vx-addacc').onclick = function () { pill.classList.remove('open'); newHead = null; $('vx-newname').value = ''; $('vx-newhead').src = steveUrl; $('vx-addmsg').textContent = ''; $('vx-newskin').value = ''; $('vx-addbox').classList.add('show'); setTimeout(function () { $('vx-newname').focus(); }, 50); };
$('vx-addcancel').onclick = function () { $('vx-addbox').classList.remove('show'); };
$('vx-newskin').onchange = function () { var f = this.files && this.files[0]; if (!f) return; headFromFile(f, function (u) { newHead = u; if (u) $('vx-newhead').src = u; }); };
$('vx-addok').onclick = function () {
  var n = $('vx-newname').value.trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { $('vx-addmsg').textContent = 'Use 3 to 16 letters, numbers or _'; return; }
  if (A.list.some(function (a) { return a.name.toLowerCase() === n.toLowerCase(); })) { $('vx-addmsg').textContent = 'That account already exists'; return; }
  snapshot(); var id = 'a' + Date.now(); A.list.push({ id: id, name: n, head: newHead, snap: null });
  try { sessionStorage.setItem('vx-pending', id); } catch (e) {} saveA(); location.reload();
};
$('vx-hudbtn').onclick = function () { pill.classList.remove('open'); if (window.VX) window.VX.open(); };

/* ---------- backgrounds (each one is a ready-made game asset file, picked at load time) ---------- */
var chosen = bgId;
function renderBG() {
  var g = $('vx-bggrid'); g.innerHTML = '';
  BG.forEach(function (b, i) {
    var d = document.createElement('div'); d.className = 'vx-card' + (b[0] === chosen ? ' sel' : ''); d.style.backgroundImage = 'url(backgrounds/' + b[0] + '.jpg)'; d.style.animationDelay = (i * 60) + 'ms';
    var s = document.createElement('span'); s.textContent = b[1]; d.appendChild(s);
    d.onclick = function () { chosen = b[0]; $('vx-bgmsg').textContent = b[0] === bgId ? '' : 'Press Apply and reload to switch'; renderBG(); }; g.appendChild(d);
  });
}
$('vx-bgbtn').onclick = function () { pill.classList.remove('open'); chosen = bgId; $('vx-bgmsg').textContent = ''; renderBG(); $('vx-bgbox').classList.add('show'); };
$('vx-bgclose').onclick = function () { $('vx-bgbox').classList.remove('show'); };
$('vx-bgapply').onclick = function () { if (chosen === bgId) { $('vx-bgbox').classList.remove('show'); return; } lset(BK, chosen); location.reload(); };
['vx-addbox', 'vx-bgbox'].forEach(function (id) { $(id).addEventListener('mousedown', function (e) { if (e.target === $(id)) $(id).classList.remove('show'); }); });

render(); setInterval(snapshot, 15000); window.addEventListener('pagehide', snapshot); snapshot();
} catch (e) { try { console.warn('Vox Client profile/background addon failed', e); } catch (x) {} }
})();
