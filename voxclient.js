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
    zoom:  { on: 1, key: 'Backquote', amt: 250, sharp: 1 },
    fb:    { on: 0, lvl: 55 },
    filt:  { on: 0, sat: 100, con: 100, bri: 100 },
    mask:  { on: 1, style: 'inline', cmds: 'login,l,register,reg,changepassword,cp,unregister', ch: '*', gui: 'auto' },
    rscale:{ on: 1 }
  },
  ui: { scale: 100, op: 35, blur: 0, style: 'glass', acc: '#7fe3ff', menus: 0 }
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
  { id: 'zoom', cat: 'Visual', name: 'Zoom', desc: 'Hold a key to zoom. Scroll the mouse wheel while zooming to zoom more or less. Never zooms while chat or a menu is open.',
    opts: [{ k: 'key', t: 'key', l: 'Zoom key' }, { k: 'amt', t: 'range', l: 'Start zoom', min: 120, max: 500, u: '%' }, { k: 'sharp', t: 'toggle', l: 'Crisp pixels while zoomed' }] },
  { id: 'fb', cat: 'Visual', name: 'Fullbright', desc: 'Lifts dark areas so caves and night are easy to see. Turn it off for the normal look.',
    opts: [{ k: 'lvl', t: 'range', l: 'Strength', min: 10, max: 100, u: '%' }] },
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
'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="vx-fb" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR id="vx-fbr" type="gamma" amplitude="1" exponent="0.7"/><feFuncG id="vx-fbg" type="gamma" amplitude="1" exponent="0.7"/><feFuncB id="vx-fbb" type="gamma" amplitude="1" exponent="0.7"/></feComponentTransfer></filter></svg>' +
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
  r.setProperty('--vx-bg', S.ui.style === 'glass' ? 'linear-gradient(135deg,rgba(255,255,255,' + (.10 + a * .45) + '),rgba(255,255,255,' + (.03 + a * .12) + '))' : 'rgba(0,0,0,' + a + ')');
  r.setProperty('--vx-bd', S.ui.style === 'glass' ? '.34' : '.08');
  body.classList.toggle('vx-glass', S.ui.style === 'glass');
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
    var f = [], F = S.mods.filt, B = S.mods.fb;
    if (B.on) {
      var ex = (1 - B.lvl / 100 * 0.62).toFixed(3);
      ['vx-fbr', 'vx-fbg', 'vx-fbb'].forEach(function (id) { $(id).setAttribute('exponent', ex); });
      f.push('url(#vx-fb)');
    }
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
var zoomOn = false, zoomLive = 250;
function canZoom() { return !(lockSeen && !document.pointerLockElement) && !mode; }   // not while chat or a menu has the mouse
function setZoom(on) {
  if (!gf) return;
  zoomOn = !!on;
  if (on) zoomLive = S.mods.zoom.amt;
  gf.style.transition = on ? 'transform .08s' : 'transform .12s';
  gf.style.transform = on ? 'scale(' + zoomLive / 100 + ')' : '';
  var cv = gf.querySelector('canvas');
  if (cv) cv.style.imageRendering = (on && S.mods.zoom.sharp) ? 'pixelated' : '';
}
window.addEventListener('wheel', function (e) {
  if (!zoomOn) return;
  zoomLive = Math.max(110, Math.min(900, zoomLive * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
  gf.style.transform = 'scale(' + (zoomLive / 100).toFixed(3) + ')';
  e.preventDefault(); e.stopImmediatePropagation();         // do not scroll the hotbar while zooming
}, { capture: true, passive: false });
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
  if (z.on && e.code === z.key && !e.repeat && canZoom()) setZoom(1);
  var d = document.querySelector('#vx-m-keys [data-k="' + e.code + '"]'); if (d) d.classList.add('on');
  if (admTrack(e) || maskKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); swallowed[e.code] = 1; return; }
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
  if (!document.pointerLockElement && zoomOn) setZoom(0);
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
/* typing /voxadmin in chat and pressing Enter opens the admin window (the Enter is swallowed, chat is closed with Escape) */
var ab = '', aSlash = 0;
function admTrack(e) {
  if (document.pointerLockElement) { if (e.key === '/') aSlash = performance.now(); return false; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    var hit = ab.trim().toLowerCase() === '/voxadmin'; ab = '';
    if (hit && window.__vxAdmin) { tap({ key: 'Escape', code: 'Escape', keyCode: 27 }); window.__vxAdmin(); return true; }
    return false;
  }
  if (e.code === 'Escape') { ab = ''; return false; }
  if ((e.ctrlKey || e.metaKey) && !(e.getModifierState && e.getModifierState('AltGraph'))) return false;
  if (e.key === 'Backspace') { ab = ab.slice(0, -1); return false; }
  if (e.key && e.key.length === 1) { ab += e.key; if (ab.length > 40) ab = ab.slice(-40); }
  return false;
}
document.addEventListener('pointerlockchange', function () { var s = performance.now() - aSlash < 800; ab = (!document.pointerLockElement && s) ? '/' : ''; });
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
var BG0 = [['blackhole', 'Black Hole'], ['aurora', 'Aurora'], ['synthwave', 'Synthwave'], ['nebula', 'Nebula'], ['ocean', 'Deep Sea']];
var CK = 'vx-custom-bgs';
function customList() { try { return JSON.parse(localStorage.getItem(CK) || '[]'); } catch (e) { return []; } }
function setCustomList(l) { try { localStorage.setItem(CK, JSON.stringify(l)); } catch (e) {} }
function bgList() { return BG0.concat(customList().map(function (c) { return [c.id, c.name, c.thumb]; })); }
var BG = bgList();
var PKEY = '_eaglercraftX.p', AK = 'vx-accts', BK = 'vx-bg';
function $(i) { return document.getElementById(i); }
function lget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function ldel(k) { try { localStorage.removeItem(k); } catch (e) {} }
var bgId = lget(BK); if (!BG.some(function (b) { return b[0] === bgId; })) bgId = 'blackhole';
(function () { var b = BG.filter(function (x) { return x[0] === bgId; })[0]; document.documentElement.style.setProperty('--vx-ls', b && b[2] ? 'url(' + b[2] + ')' : 'url(backgrounds/' + bgId + '.jpg)'); })();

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
  if (v !== c.snap) { c.snap = v; saveA(); parseName(v).then(function (n) { if (n && n !== c.name) { c.name = n; saveA(); render(); try { window.dispatchEvent(new Event('vx-name')); } catch (e) {} } }); }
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
'<div id="vx-bggrid"></div>' +
'<div class="vx-up"><input type="text" id="vx-upname" maxlength="24" placeholder="Name (for example Classic 1.12.2)" autocomplete="off" spellcheck="false"><button class="vx-btn2" id="vx-uppic" type="button">Upload picture</button><button class="vx-btn2" id="vx-uppano" type="button">Upload panorama (6 files)</button>' +
'<input type="file" id="vx-fpic" accept="image/*" hidden><input type="file" id="vx-fpano" accept="image/png" multiple hidden></div>' +
'<p class="vx-upnote" id="vx-upnote">Picture: any image, it is wrapped around you like the default ones. Panorama: pick all six files panorama_0.png to panorama_5.png from the Minecraft version you want (for example 1.12.2 or 26.3), found in assets/minecraft/textures/gui/title/background of that version.</p>' +
'<div class="vx-foot"><span id="vx-bgmsg"></span><button class="vx-btn2" id="vx-bgclose" type="button">Close</button><button class="vx-btn2 main" id="vx-bgapply" type="button">Apply and reload</button></div></div></div>');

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
  BG = bgList();
  var g = $('vx-bggrid'); g.innerHTML = '';
  BG.forEach(function (b, i) {
    var d = document.createElement('div'); d.className = 'vx-card' + (b[0] === chosen ? ' sel' : '');
    d.style.backgroundImage = b[2] ? 'url(' + b[2] + ')' : 'url(backgrounds/' + b[0] + '.jpg)'; d.style.animationDelay = (i * 60) + 'ms';
    var s = document.createElement('span'); s.textContent = b[1]; d.appendChild(s);
    if (b[2]) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 'vx-del'; x.textContent = '\u00d7'; x.title = 'Delete this background';
      x.onclick = function (e) { e.stopPropagation(); delCustom(b[0]); }; d.appendChild(x);
    }
    d.onclick = function () { chosen = b[0]; $('vx-bgmsg').textContent = b[0] === bgId ? '' : 'Press Apply and reload to switch'; renderBG(); }; g.appendChild(d);
  });
}
function delCustom(id) {
  setCustomList(customList().filter(function (c) { return c.id !== id; }));
  try { caches.open('vx-custom').then(function (c) { c.delete('/vx-custom/' + id + '.epk'); }); } catch (e) {}
  if (bgId === id) { lset(BK, 'blackhole'); bgId = 'blackhole'; }
  if (chosen === id) chosen = bgId;
  renderBG();
}
/* ---------- upload your own background: rebuild the game asset file once in the browser, keep it in Cache Storage ---------- */
var CRCT = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function gzStream(u8, kind) { var ds = new (kind === 'd' ? DecompressionStream : CompressionStream)('gzip'), w = ds.writable.getWriter(); w.write(u8); w.close(); return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
function u32b(n) { return new Uint8Array([n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]); }
function rd32(a, p) { return ((a[p] << 24) | (a[p + 1] << 16) | (a[p + 2] << 8) | a[p + 3]) >>> 0; }
function catU8(list) { var n = 0; list.forEach(function (a) { n += a.length; }); var o = new Uint8Array(n), p = 0; list.forEach(function (a) { o.set(a, p); p += a.length; }); return o; }
function epkReplace(raw, files) {
  var g0 = -1; for (var i = 0; i < 400 && i < raw.length - 2; i++) if (raw[i] === 0x1f && raw[i + 1] === 0x8b && raw[i + 2] === 8) { g0 = i; break; }
  if (g0 < 0) return Promise.reject(new Error('not an EPK file'));
  return gzStream(raw.subarray(g0, raw.length - 8), 'd').then(function (dec) {
    var out = [], p = 0, td = new TextDecoder(), te = new TextEncoder();
    while (p < dec.length) {
      var st = p, tag = td.decode(dec.subarray(p, p + 4)); p += 4;
      if (tag === 'HEAD') { p += 1 + dec[p]; p += 4 + rd32(dec, p); if (dec[p] === 62) p++; out.push(dec.subarray(st, p)); }
      else if (tag === 'FILE') {
        var nl = dec[p], name = td.decode(dec.subarray(p + 1, p + 1 + nl)); p += 1 + nl; var ln = rd32(dec, p); p += 4 + ln; if (dec[p] === 62) p++;
        if (files[name]) { var nb = te.encode(name), d = files[name]; out.push(catU8([te.encode('FILE'), new Uint8Array([nb.length]), nb, u32b(d.length + 5), u32b(crc32(d)), d, new Uint8Array([58, 62])])); }
        else out.push(dec.subarray(st, p));
      } else { out.push(dec.subarray(st)); p = dec.length; }
    }
    return gzStream(catU8(out), 'c');
  }).then(function (comp) { return catU8([raw.subarray(0, g0), comp, raw.subarray(raw.length - 8)]); });
}
function canvasPng(c) { return new Promise(function (res) { c.toBlob(function (b) { b.arrayBuffer().then(function (ab) { res(new Uint8Array(ab)); }); }, 'image/png'); }); }
function facesFromImage(img) {
  var c = document.createElement('canvas'); c.width = 2048; c.height = 512; var x = c.getContext('2d', { willReadFrequently: true });
  var r = Math.max(1024 / img.width, 512 / img.height), w = img.width * r, h = img.height * r, ox = (1024 - w) / 2, oy = (512 - h) / 2;
  x.save(); x.beginPath(); x.rect(0, 0, 1024, 512); x.clip(); x.drawImage(img, ox, oy, w, h); x.restore();
  x.save(); x.beginPath(); x.rect(1024, 0, 1024, 512); x.clip(); x.translate(2048, 0); x.scale(-1, 1); x.drawImage(img, ox, oy, w, h); x.restore();
  function avg(y0) { var d = x.getImageData(0, y0, 1024, 8).data, R = 0, G = 0, B = 0, n = d.length / 4; for (var i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; } return 'rgb(' + Math.round(R / n) + ',' + Math.round(G / n) + ',' + Math.round(B / n) + ')'; }
  var jobs = [];
  for (var i = 0; i < 4; i++) { var f = document.createElement('canvas'); f.width = f.height = 512; f.getContext('2d').drawImage(c, i * 512, 0, 512, 512, 0, 0, 512, 512); jobs.push(canvasPng(f)); }
  [avg(0), avg(504)].forEach(function (col) { var f = document.createElement('canvas'); f.width = f.height = 512; var fx = f.getContext('2d'); fx.fillStyle = col; fx.fillRect(0, 0, 512, 512); jobs.push(canvasPng(f)); });
  var t = document.createElement('canvas'); t.width = 320; t.height = 160; t.getContext('2d').drawImage(c, 0, 0, 1024, 512, 0, 0, 320, 160);
  return Promise.all(jobs).then(function (faces) { return { faces: faces, thumb: t.toDataURL('image/jpeg', 0.8) }; });
}
function loadImg(file) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('That file is not a picture')); }; im.src = URL.createObjectURL(file); }); }
function baseAssets() {
  var url = window.__vxBaseAssetsURL; if (!url) return Promise.reject(new Error('Game files are not ready, reload the page'));
  return (window.caches ? caches.match(url) : Promise.resolve(null)).then(function (hit) { return hit || fetch(url); })
    .then(function (r) { if (!r.ok) throw new Error('Could not read the game files'); return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); });
}
function upNote(t, bad) { var n = $('vx-upnote'); n.textContent = t; n.style.color = bad ? '#ffb4b4' : ''; }
function saveCustom(name, faces, thumb) {
  var files = {}; for (var i = 0; i < 6; i++) files['assets/minecraft/textures/gui/title/background/panorama_' + i + '.png'] = faces[i];
  upNote('Building your background...');
  return baseAssets().then(function (raw) { return epkReplace(raw, files); }).then(function (bytes) {
    var id = 'custom-' + Date.now().toString(36), list = customList();
    if (list.length >= 6) throw new Error('You can keep up to 6 own backgrounds. Delete one first.');
    return caches.open('vx-custom').then(function (c) { return c.put('/vx-custom/' + id + '.epk', new Response(bytes)); }).then(function () {
      list.push({ id: id, name: name, size: bytes.length, thumb: thumb }); setCustomList(list);
      chosen = id; renderBG(); $('vx-bgmsg').textContent = 'Press Apply and reload to switch'; upNote('Done. Press Apply and reload.');
    });
  });
}
function upName(def) { var n = $('vx-upname').value.trim(); return n || def; }
$('vx-uppic').onclick = function () { $('vx-fpic').value = ''; $('vx-fpic').click(); };
$('vx-fpic').onchange = function () {
  var f = this.files && this.files[0]; if (!f) return;
  upNote('Reading picture...');
  loadImg(f).then(facesFromImage).then(function (r) { return saveCustom(upName('My background'), r.faces, r.thumb); }).catch(function (e) { upNote(String(e.message || e), true); });
};
$('vx-uppano').onclick = function () { $('vx-fpano').value = ''; $('vx-fpano').click(); };
$('vx-fpano').onchange = function () {
  var fl = Array.prototype.slice.call(this.files || []), by = {};
  fl.forEach(function (f) { var m = /panorama_(\d)/i.exec(f.name); if (m) by[m[1]] = f; });
  for (var i = 0; i < 6; i++) if (!by[i]) { upNote('Pick all six files: panorama_0.png to panorama_5.png (missing panorama_' + i + ').', true); return; }
  upNote('Reading panorama...');
  var jobs = []; for (var k = 0; k < 6; k++) jobs.push(by[k].arrayBuffer().then(function (b) { return new Uint8Array(b); }));
  Promise.all(jobs).then(function (faces) {
    var t = document.createElement('canvas'); t.width = 320; t.height = 160; var tx = t.getContext('2d');
    return Promise.all([0, 1, 2, 3].map(function (i) { return loadImg(by[i]); })).then(function (ims) {
      ims.forEach(function (im, i) { tx.drawImage(im, 0, 0, im.width, im.height, i * 80, 0, 80, 160); });
      return saveCustom(upName('Classic'), faces, t.toDataURL('image/jpeg', 0.8));
    });
  }).catch(function (e) { upNote(String(e.message || e), true); });
};
$('vx-bgbtn').onclick = function () { pill.classList.remove('open'); chosen = bgId; $('vx-bgmsg').textContent = ''; upNote('Picture: any image, it is wrapped around you like the default ones. Panorama: pick all six files panorama_0.png to panorama_5.png from the Minecraft version you want (for example 1.12.2 or 26.3).'); renderBG(); $('vx-bgbox').classList.add('show'); };
$('vx-bgclose').onclick = function () { $('vx-bgbox').classList.remove('show'); };
$('vx-bgapply').onclick = function () { if (chosen === bgId) { $('vx-bgbox').classList.remove('show'); return; } lset(BK, chosen); location.reload(); };
['vx-addbox', 'vx-bgbox'].forEach(function (id) { $(id).addEventListener('mousedown', function (e) { if (e.target === $(id)) $(id).classList.remove('show'); }); });


/* ---------- bans and /voxadmin ----------
   Everything is read from banned.json (next to index.html):
     "banned":          usernames nobody may use. Trying to create a world or join a server with one shows
                        "This account is banned from Vox Client" and is blocked.
     "banned_browsers": names from the list above that ALSO get the browser that used them blocked completely
     "unbanned":        ban IDs that have been released
   When a name from "banned_browsers" is seen, this browser is marked with a ban ID in four places (cookie, localStorage,
   IndexedDB, Cache Storage). Every load checks all four, so changing the username does not help. Clearing all site
   data, a private window, another browser or a copy of the site hosted elsewhere gets around it: this runs in the page.
   The admin PIN is never stored: only a salted, slow (PBKDF2) hash of it is. */
var ADMIN_SALT = 'f7f2b8ca605e59da89cc5907ec212e27';
var ADMIN_ITER = 600000;
var ADMIN_HASH = '4abbf1b0ea0d0e2f759e5f834b33742983c53ea44b075330b3572de5eb8f28b1';
var LB = 'vx-localbans', LU = 'vx-localunban', LBB = 'vx-localbb', BF = 'vx-banned';
var fileBans = [], fileUnban = [], fileBB = [], banLoaded = false, banShown = false, flagId = null;
function jl(k) { try { var v = JSON.parse(lget(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function uniq(list) { var m = {}, out = []; list.forEach(function (n) { var k = String(n).toLowerCase(); if (k && !m[k]) { m[k] = 1; out.push(String(n)); } }); return out; }
function allBans() { return uniq(fileBans.concat(jl(LB))); }
function allBB() { return uniq(fileBB.concat(jl(LBB))); }
function isBrowserBan(name) { if (!name) return false; var k = String(name).toLowerCase(); return allBB().some(function (n) { return n.toLowerCase() === k; }); }
function allUnban() { return uniq(fileUnban.concat(jl(LU))); }
function isBanned(name) { if (!name) return false; var k = String(name).toLowerCase(); return allBans().some(function (n) { return n.toLowerCase() === k; }); }
/* the ban mark: cookie + localStorage + IndexedDB + Cache Storage */
function cGet() { var m = document.cookie.match(/(?:^|; )vx_banned=([^;]+)/); return m ? decodeURIComponent(m[1]) : null; }
function idb(fn) {
  return new Promise(function (res) {
    try {
      var rq = indexedDB.open('vx-ban', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('s'); };
      rq.onerror = function () { res(null); };
      rq.onsuccess = function () { var db = rq.result; fn(db.transaction('s', 'readwrite').objectStore('s'), function (v) { try { db.close(); } catch (e) {} res(v); }); };
    } catch (e) { res(null); }
  });
}
function readFlag() {
  var id = cGet() || lget(BF); if (id) return Promise.resolve(id);
  return idb(function (st, done) { var g = st.get('b'); g.onsuccess = function () { done(g.result || null); }; g.onerror = function () { done(null); }; }).then(function (v) {
    if (v) return v;
    if (!window.caches) return null;
    return caches.open('vx-ban').then(function (c) { return c.match('/vx-ban/flag'); }).then(function (r) { return r ? r.text() : null; }).catch(function () { return null; });
  });
}
function writeFlag(id) {
  try { document.cookie = 'vx_banned=' + encodeURIComponent(id) + '; max-age=315360000; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {}
  lset(BF, id);
  idb(function (st, done) { var q = st.put(id, 'b'); q.onsuccess = function () { done(true); }; q.onerror = function () { done(false); }; });
  try { if (window.caches) caches.open('vx-ban').then(function (c) { return c.put('/vx-ban/flag', new Response(id)); }); } catch (e) {}
}
function clearFlag() {
  try { document.cookie = 'vx_banned=; max-age=0; path=/'; } catch (e) {}
  ldel(BF);
  idb(function (st, done) { var q = st.delete('b'); q.onsuccess = function () { done(true); }; q.onerror = function () { done(false); }; });
  try { if (window.caches) caches.delete('vx-ban'); } catch (e) {}
}
function newBanId() { var a = new Uint8Array(5); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); var s = ''; for (var i = 0; i < 5; i++) s += ('0' + a[i].toString(16)).slice(-2); return s.toUpperCase().slice(0, 8); }
function blockGame() {
  try {
    var f0 = window.fetch;
    window.fetch = function (u) { if (String(u && u.url || u).indexOf('banned.json') >= 0) return f0.apply(this, arguments); return Promise.reject(new Error('banned')); };
    window.XMLHttpRequest = function () { throw new Error('banned'); };
  } catch (e) {}
}
function showBan(name, id) {
  if (banShown) { var q = document.querySelector('#vx-ban p'); if (q && id) q.textContent = (name ? 'Username: ' + name + '   ' : '') + 'Ban ID: ' + id; return; }
  banShown = true;
  function put() {
    var d = document.getElementById('vx-ban');
    if (!d) {
      d = document.createElement('div'); d.id = 'vx-ban';
      d.innerHTML = '<div><h1>You are banned from Vox Client</h1><p></p><small>If you think this is a mistake, send the owner your Ban ID.</small></div>';
      document.body.appendChild(d);
    }
    d.querySelector('p').textContent = (name ? 'Username: ' + name + '   ' : '') + 'Ban ID: ' + (id || flagId || '');
    var g = $('game_frame'); if (g) g.style.display = 'none';
    var ls = $('loading_screen'); if (ls) ls.style.display = 'none';
  }
  put();
  try { new MutationObserver(put).observe(document.body, { childList: true }); } catch (e) {}
  try { document.querySelectorAll('audio,video').forEach(function (m) { m.pause(); m.muted = true; }); } catch (e) {}
}
function applyBan(name) {
  if (!flagId) { flagId = newBanId(); }
  writeFlag(flagId); showBan(name, flagId);
}
function checkBan() {
  if (!banLoaded) return;
  if (flagId && allUnban().some(function (u) { return u.toUpperCase() === flagId.toUpperCase(); })) { clearFlag(); flagId = null; location.reload(); return; }
  var n = cur().name;
  if (flagId) { writeFlag(flagId); showBan(null, flagId); }
  else if (isBrowserBan(n)) applyBan(n);
}
function loadBans() {
  try {
    fetch('banned.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) {
      fileBans = Array.isArray(j.banned) ? j.banned.map(String) : []; fileUnban = Array.isArray(j.unbanned) ? j.unbanned.map(String) : []; fileBB = Array.isArray(j.banned_browsers) ? j.banned_browsers.map(String) : [];
      banLoaded = true; checkBan();
    }).catch(function () { banLoaded = true; checkBan(); });   // if the list cannot be read the client keeps working
  } catch (e) { banLoaded = true; }
}
/* marked browsers are blocked straight away, before the game starts */
(function () {
  var id = cGet() || lget(BF);
  if (id) { flagId = id; blockGame(); showBan(null, id); }
  readFlag().then(function (v) { if (v && !flagId) { flagId = v; blockGame(); showBan(null, v); } });
})();
function hex(u) { var s = ''; for (var i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2); return s; }
function unhex(h) { var u = new Uint8Array(h.length / 2); for (var i = 0; i < u.length; i++) u[i] = parseInt(h.substr(i * 2, 2), 16); return u; }
function checkPin(pin) {
  if (!(window.crypto && crypto.subtle)) return Promise.resolve(false);
  return crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']).then(function (k) {
    return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(ADMIN_SALT), iterations: ADMIN_ITER }, k, 256);
  }).then(function (bits) { return hex(new Uint8Array(bits)) === ADMIN_HASH; }).catch(function () { return false; });
}
document.body.insertAdjacentHTML('beforeend',
'<div class="vx-overlay" id="vx-adm"><div class="vx-box vx-form" style="width:min(540px,94vw)"><h3>Vox admin</h3>' +
'<div id="vx-adm-lock"><p>Enter the admin PIN.</p><input type="password" id="vx-adm-pin" autocomplete="off" inputmode="numeric" spellcheck="false"><div class="vx-foot"><span id="vx-adm-msg"></span><button class="vx-btn2" id="vx-adm-x1" type="button">Close</button><button class="vx-btn2 main" id="vx-adm-go" type="button">Unlock</button></div></div>' +
'<div id="vx-adm-main" style="display:none"><p>A banned name cannot be used by anyone: creating a world or joining a server with it shows "This account is banned from Vox Client". Tick the box to also block the browser. Add or remove names, release a Ban ID (the banned player sees it on their screen), then copy or download the list and save it as <b>banned.json</b> in your GitHub repo and commit it. Until then a change only applies on this computer.</p>' +
'<div class="vx-up"><input type="text" id="vx-adm-name" maxlength="16" placeholder="Username to ban" autocomplete="off" spellcheck="false"><button class="vx-btn2 main" id="vx-adm-add" type="button">Ban</button></div>' +
'<label class="vx-chk"><input type="checkbox" id="vx-adm-br"> Also block the browser that uses this name (full block, even with a new name)</label>' +
'<div class="vx-up"><input type="text" id="vx-adm-rid" maxlength="16" placeholder="Ban ID to release" autocomplete="off" spellcheck="false"><button class="vx-btn2" id="vx-adm-rel" type="button">Release</button></div>' +
'<div id="vx-adm-list"></div><label>banned.json</label><textarea id="vx-adm-json" readonly rows="6"></textarea>' +
'<div class="vx-foot"><span id="vx-adm-msg2"></span><button class="vx-btn2" id="vx-adm-copy" type="button">Copy</button><button class="vx-btn2" id="vx-adm-dl" type="button">Download</button><button class="vx-btn2" id="vx-adm-x2" type="button">Lock and close</button></div></div></div></div>');
var adm = $('vx-adm'), fails = 0, lockUntil = 0;
['mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress'].forEach(function (t) { adm.addEventListener(t, function (e) { e.stopPropagation(); }); });
function admJson() { return JSON.stringify({ banned: allBans(), banned_browsers: allBB(), unbanned: allUnban() }, null, 2); }
function admRow(label, tag, fn) {
  var row = document.createElement('div'); row.className = 'vx-adm-row'; row.textContent = (tag ? tag + '  ' : '') + label;
  var x = document.createElement('button'); x.type = 'button'; x.textContent = tag ? 'Remove' : 'Unban'; x.onclick = fn; row.appendChild(x); return row;
}
function admRender() {
  var l = $('vx-adm-list'); l.innerHTML = '';
  allBans().forEach(function (n) { l.appendChild(admRow(n + (isBrowserBan(n) ? '   (+ browser)' : ''), '', function () { admRemove(n); })); });
  allUnban().forEach(function (n) { l.appendChild(admRow(n, 'Released ID', function () { admRemoveU(n); })); });
  if (!l.firstChild) l.textContent = 'Nobody is banned.';
  $('vx-adm-json').value = admJson();
}
function dropFrom(key, n) { var k = n.toLowerCase(); lset(key, JSON.stringify(jl(key).filter(function (x) { return String(x).toLowerCase() !== k; }))); }
function admRemove(n) { var k = n.toLowerCase(); fileBans = fileBans.filter(function (x) { return x.toLowerCase() !== k; }); fileBB = fileBB.filter(function (x) { return x.toLowerCase() !== k; }); dropFrom(LB, n); dropFrom(LBB, n); admRender(); }
function admRemoveU(n) { var k = n.toLowerCase(); fileUnban = fileUnban.filter(function (x) { return x.toLowerCase() !== k; }); dropFrom(LU, n); admRender(); }
function admClose() { adm.classList.remove('show'); $('vx-adm-pin').value = ''; $('vx-adm-lock').style.display = ''; $('vx-adm-main').style.display = 'none'; $('vx-adm-msg').textContent = ''; }
window.__vxAdmin = function () {
  try { document.exitPointerLock(); } catch (e) {}
  admClose(); adm.classList.add('show'); setTimeout(function () { $('vx-adm-pin').focus(); }, 50);
};
function tryPin() {
  if (Date.now() < lockUntil) { $('vx-adm-msg').textContent = 'Too many tries. Wait a minute.'; return; }
  var pin = $('vx-adm-pin').value; $('vx-adm-msg').textContent = 'Checking...';
  checkPin(pin).then(function (ok) {
    $('vx-adm-pin').value = '';
    if (ok) { fails = 0; $('vx-adm-lock').style.display = 'none'; $('vx-adm-main').style.display = ''; admRender(); }
    else { fails++; $('vx-adm-msg').textContent = 'Wrong PIN'; if (fails >= 5) { lockUntil = Date.now() + 60000; fails = 0; } }
  });
}
$('vx-adm-go').onclick = tryPin;
$('vx-adm-pin').addEventListener('keydown', function (e) { if (e.key === 'Enter') tryPin(); });
$('vx-adm-x1').onclick = admClose; $('vx-adm-x2').onclick = admClose;
$('vx-adm-add').onclick = function () {
  var n = $('vx-adm-name').value.trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { $('vx-adm-msg2').textContent = 'Use 3 to 16 letters, numbers or _'; return; }
  if (!isBanned(n)) { var l = jl(LB); l.push(n); lset(LB, JSON.stringify(l)); }
  if ($('vx-adm-br').checked && !isBrowserBan(n)) { var lb = jl(LBB); lb.push(n); lset(LBB, JSON.stringify(lb)); }
  $('vx-adm-name').value = ''; $('vx-adm-msg2').textContent = ''; admRender(); checkBan();
};
$('vx-adm-rel').onclick = function () {
  var n = $('vx-adm-rid').value.trim().toUpperCase();
  if (!/^[A-F0-9]{4,16}$/.test(n)) { $('vx-adm-msg2').textContent = 'A Ban ID is letters A-F and digits'; return; }
  var l = jl(LU); if (l.indexOf(n) < 0) { l.push(n); lset(LU, JSON.stringify(l)); }
  $('vx-adm-rid').value = ''; $('vx-adm-msg2').textContent = ''; admRender();
};
$('vx-adm-copy').onclick = function () { var t = $('vx-adm-json'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } $('vx-adm-msg2').textContent = 'Copied'; };
$('vx-adm-dl').onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([admJson()], { type: 'application/json' })); a.download = 'banned.json'; a.click(); };

/* ---------- banned username: block creating a world / joining a server ---------- */
var nameBanned = false;
function nameBlocked() { return banLoaded && isBanned(cur().name); }
function showNameBan() {
  var n = cur().name, d = document.getElementById('vx-nameban');
  if (!d) {
    d = document.createElement('div'); d.id = 'vx-nameban';
    d.innerHTML = '<div><h1>This account is banned from Vox Client</h1><p></p><small>Change your username in Edit Profile to keep playing with a different account.</small><br><button type="button">OK</button></div>';
    d.querySelector('button').onclick = function () { d.style.display = 'none'; };
    ['mousedown', 'mouseup', 'click', 'keydown', 'keyup', 'pointerdown'].forEach(function (t) { d.addEventListener(t, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(d);
  }
  d.querySelector('p').textContent = 'Username: ' + n;
  d.style.display = 'flex';
  try { document.exitPointerLock(); } catch (e) {}
}
(function () {
  var WS0 = window.WebSocket;
  if (WS0) {
    var WS = function (u, p) {
      if (nameBlocked()) { showNameBan(); return new WS0('ws://127.0.0.1:9/vox-banned'); }   // fails at once, the game shows its own "connection failed"
      return p === undefined ? new WS0(u) : new WS0(u, p);
    };
    WS.prototype = WS0.prototype; ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (k) { WS[k] = WS0[k]; });
    window.WebSocket = WS;
  }
  var W0 = window.Worker;
  if (W0) {
    var W = function (u, o) {
      var us = String(u);
      if (nameBlocked() && (us === String(window.__eaglerWasmServerWorkerBootstrapURL || '\0') || us === String(window.__eaglerInlineWorkerBlobURL || '\0'))) {
        showNameBan();
        return new W0(URL.createObjectURL(new Blob(['throw new Error("vox-banned")'], { type: 'text/javascript' })));   // the game sees the world fail to start
      }
      return o === undefined ? new W0(u) : new W0(u, o);
    };
    W.prototype = W0.prototype; window.Worker = W;
  }
  /* notice a changed username right away (the game saves its profile to localStorage) */
  var si = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k) { var r = si.apply(this, arguments); if (k === PKEY) setTimeout(snapshot, 0); return r; };
})();

loadBans(); setInterval(loadBans, 300000);
window.addEventListener('vx-name', checkBan);

render(); setInterval(snapshot, 3000); window.addEventListener('pagehide', snapshot); snapshot();
} catch (e) { try { console.warn('Vox Client profile/background addon failed', e); } catch (x) {} }
})();
