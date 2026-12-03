/* Vox Client: HUD, mods menu, screen filters, zoom, packet stats, render scale.
   Edit DEF below to change the default settings. */
document.body.insertAdjacentHTML('beforeend', `
<div class="vx">
<div class="vx-mod" id="vx-m-fps" data-id="fps"><span id="vx-fps">0</span> FPS</div>
<div class="vx-mod" id="vx-m-cps" data-id="cps"><span id="vx-cl">0</span> | <span id="vx-cr">0</span> CPS</div>
<div class="vx-mod" id="vx-m-net" data-id="net">pkts --</div>
<div class="vx-mod" id="vx-m-keys" data-id="keys">
 <div data-k="KeyW" style="grid-column:3/5">W</div>
 <div data-k="KeyA" style="grid-column:1/3;grid-row:2">A</div><div data-k="KeyS" style="grid-column:3/5;grid-row:2">S</div><div data-k="KeyD" style="grid-column:5/7;grid-row:2">D</div>
 <div data-m="0" style="grid-column:1/4;grid-row:3">LMB<small id="vx-kl">0</small></div><div data-m="2" style="grid-column:4/7;grid-row:3">RMB<small id="vx-kr">0</small></div>
 <div data-k="Space" style="grid-column:1/7;grid-row:4;height:24px">&#8212;&#8212;&#8212;</div>
</div>
<div class="vx-mod" id="vx-m-clock" data-id="clock">--:--</div>
<div id="vx-back"></div>
<div id="vx-panel">
 <h3>Vox Client</h3><p>Drag the HUD boxes to move them. Right Shift or Esc closes this menu.</p>
 <h4>Quick profiles</h4>
 <div class="row prof"><button data-p="perf">Performance</button><button data-p="pvp">PvP</button><button data-p="visual">Visual</button></div>
 <h4>HUD mods</h4>
 <div class="row">FPS<button class="tg" data-m="fps"></button></div>
 <div class="row">CPS<button class="tg" data-m="cps"></button></div>
 <div class="row">Keystrokes<button class="tg" data-m="keys"></button></div>
 <div class="row">Clock<button class="tg" data-m="clock"></button></div>
 <div class="row">Packet stats (reload to start)<button class="tg" data-m="net"></button></div>
 <h4>Screen mods</h4>
 <div class="row">Saturation<input type="range" data-s="sat" min="0" max="200"></div>
 <div class="row">Contrast<input type="range" data-s="con" min="80" max="150"></div>
 <div class="row">Zoom (hold key)<button class="tg" data-t="zoom"></button></div>
 <div class="row">Zoom amount<input type="range" data-s="zv" min="120" max="500"></div>
 <div class="row">Zoom key<button id="vx-zkey"></button></div>
 <h4>Performance</h4>
 <div class="row">Render scale<select id="vx-rs"><option value="1">100%</option><option value="0.85">85%</option><option value="0.75">75%</option><option value="0.6">60%</option><option value="0.5">50%</option></select></div>
 <p class="note">Lower render scale gives more FPS but a blurrier picture. Reload the page after changing it.</p>
 <h4>Look</h4>
 <div class="row">Style<select data-s="style"><option value="dark">Dark</option><option value="glass">Glass</option></select></div>
 <div class="row">Size<input type="range" data-s="scale" min="60" max="160"></div>
 <div class="row">Background<input type="range" data-s="op" min="0" max="80"></div>
 <div class="row">Blur (costs speed)<input type="range" data-s="blur" min="0" max="20"></div>
 <div class="row">Key color<input type="color" data-s="acc"></div>
 <h4>Other</h4>
 <div class="row">Fullscreen<button id="vx-fs">Toggle</button></div>
 <div class="row">HUD positions<button id="vx-reset">Reset</button></div>
 <details><summary>Tips for old PCs</summary>
  <p>Set these in the game's own Video Settings: render distance 4 to 6, graphics Fast, smooth lighting Off, clouds Off, particles Minimal, entity shadows Off, max framerate 60. Close other tabs and use a 64-bit Chrome or Edge. Fullbright is built into the game. Saturation, contrast and HUD blur use the graphics card, so turn them off if your FPS drops.</p></details>
</div>
<div id="vx-toast">Press Right Shift for the Vox Client menu</div>
</div>
`);
(function(){
var K='voxstrap-hud-v2';
var DEF={mods:{fps:{x:1,y:1,on:1},cps:{x:1,y:8,on:1},net:{x:1,y:15,on:0},keys:{x:1,y:55,on:1},clock:{x:92,y:1,on:0}},
  scale:100,op:35,blur:0,style:'dark',acc:'#ffffff',sat:100,con:100,zoom:1,zv:250,zkey:'Backquote'};
function clone(o){return JSON.parse(JSON.stringify(o))}
var S=clone(DEF);
try{var o=JSON.parse(localStorage.getItem(K)||'{}');
  for(var k in o){if(k==='mods'){for(var m in o.mods){if(S.mods[m])Object.assign(S.mods[m],o.mods[m])}}else S[k]=o[k]}}catch(e){}
function $(i){return document.getElementById(i)}
function save(){try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}}
var body=document.body,gf=$('game_frame'),binding=false;
function edit(){return body.classList.contains('vx-edit')}
function nm(c){return c.replace('Key','').replace('Digit','').replace('Backquote','`').replace('Right',' Right').replace('Left',' Left')}

// loading screen branding
var ls=$('loading_screen');
if(ls&&ls.firstElementChild&&!$('vx-brand'))ls.firstElementChild.insertAdjacentHTML('afterbegin','<div id="vx-brand">Vox Client<small>Eaglercraft 26.2 build</small></div>');

// packet counter (wraps WebSocket, only when the Packet stats mod was on at page load)
var net={on:false,s:0,r:0,sb:0,rb:0};
function size(d){try{return d.byteLength||d.size||d.length||0}catch(e){return 0}}
function installNet(){
  if(net.on||!window.WebSocket)return;
  try{
    var N=window.WebSocket;
    var W=function(u,p){
      var ws=p===undefined?new N(u):new N(u,p);
      try{var os=ws.send;ws.send=function(d){net.s++;net.sb+=size(d);return os.apply(ws,arguments)};
        ws.addEventListener('message',function(ev){net.r++;net.rb+=size(ev.data)})}catch(e){}
      return ws};
    W.prototype=N.prototype;['CONNECTING','OPEN','CLOSING','CLOSED'].forEach(function(k){W[k]=N[k]});
    window.WebSocket=W;net.on=true;
  }catch(e){}
}
if(S.mods.net.on)installNet();

function apply(){
  var r=document.documentElement.style,a=S.op/100;
  r.setProperty('--vx-scale',S.scale/100);r.setProperty('--vx-blur',S.blur+'px');r.setProperty('--vx-acc',S.acc);
  r.setProperty('--vx-bg',S.style==='glass'?'rgba(255,255,255,'+(a*.5)+')':'rgba(0,0,0,'+a+')');
  r.setProperty('--vx-bd',S.style==='glass'?'.3':'.08');
  for(var id in S.mods){var el=$('vx-m-'+id),m=S.mods[id];
    el.style.display=m.on?'':'none';el.style.left=m.x+'%';el.style.top=m.y+'%';
    var b=document.querySelector('#vx-panel .tg[data-m="'+id+'"]');b.setAttribute('aria-pressed',!!m.on);b.textContent=m.on?'On':'Off'}
  document.querySelectorAll('#vx-panel .tg[data-t]').forEach(function(b){var on=!!S[b.dataset.t];b.setAttribute('aria-pressed',on);b.textContent=on?'On':'Off'});
  document.querySelectorAll('#vx-panel [data-s]').forEach(function(c){c.value=S[c.dataset.s]});
  $('vx-zkey').textContent=binding?'Press a key...':nm(S.zkey);
  if(gf){var f=[];
    if(S.sat!==100)f.push('saturate('+S.sat/100+')');if(S.con!==100)f.push('contrast('+S.con/100+')');
    gf.style.filter=f.join(' ')}
}
apply();
function setZoom(on){if(!gf)return;gf.style.transition='transform .1s';gf.style.transform=on?'scale('+S.zv/100+')':''}
function clearKeys(){document.querySelectorAll('#vx-m-keys .on').forEach(function(d){d.classList.remove('on')})}
function toggle(){
  body.classList.toggle('vx-edit');binding=false;
  if(edit()){clearKeys();setZoom(0);try{document.exitPointerLock()}catch(e){}}
  apply();
}
window.addEventListener('keydown',function(e){
  if(e.code==='ShiftRight'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)toggle();return}
  if(binding){if(e.code!=='Escape'){S.zkey=e.code;save()}binding=false;apply();e.stopImmediatePropagation();e.preventDefault();return}
  if(edit()){if(e.code==='Escape')toggle();e.stopImmediatePropagation();e.preventDefault();return}
  if(S.zoom&&e.code===S.zkey&&!e.repeat)setZoom(1);
  var d=document.querySelector('#vx-m-keys [data-k="'+e.code+'"]');if(d)d.classList.add('on');
},true);
window.addEventListener('keyup',function(e){
  if(e.code==='ShiftRight'){e.preventDefault();e.stopImmediatePropagation();return}
  if(e.code===S.zkey)setZoom(0);
  if(edit()){e.stopImmediatePropagation();return}
  var d=document.querySelector('#vx-m-keys [data-k="'+e.code+'"]');if(d)d.classList.remove('on');
},true);
window.addEventListener('blur',function(){clearKeys();setZoom(0)});
var cl=[],cr=[];
window.addEventListener('mousedown',function(e){
  if(edit())return;
  var d=document.querySelector('#vx-m-keys [data-m="'+e.button+'"]');if(d)d.classList.add('on');
  if(e.button===0)cl.push(performance.now());else if(e.button===2)cr.push(performance.now());
},true);
window.addEventListener('mouseup',function(e){var d=document.querySelector('#vx-m-keys [data-m="'+e.button+'"]');if(d)d.classList.remove('on')},true);
['vx-back','vx-panel'].forEach(function(id){['mousedown','mouseup','click','wheel','contextmenu','pointerdown','pointerup'].forEach(function(t){
  $(id).addEventListener(t,function(e){e.stopPropagation()})})});
document.querySelectorAll('.vx-mod').forEach(function(el){['mousedown','mouseup','click','contextmenu'].forEach(function(t){
  el.addEventListener(t,function(e){if(edit())e.stopPropagation()})})});
$('vx-back').addEventListener('mousedown',function(){toggle()});

function preset(p){
  var M=S.mods;
  if(p==='perf'){M.fps.on=1;M.cps.on=0;M.keys.on=0;M.clock.on=0;S.sat=100;S.con=100;S.blur=0;S.style='dark';S.zoom=1}
  if(p==='pvp'){M.fps.on=1;M.cps.on=1;M.keys.on=1;M.clock.on=0;S.sat=100;S.con=100;S.blur=0}
  if(p==='visual'){M.fps.on=1;S.sat=125;S.con=105}
}
$('vx-panel').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.m){var m=S.mods[b.dataset.m];m.on=m.on?0:1;if(b.dataset.m==='net'&&m.on)installNet()}
  else if(b.dataset.t){S[b.dataset.t]=S[b.dataset.t]?0:1}
  else if(b.dataset.p){preset(b.dataset.p)}
  else return;
  save();apply();
});
$('vx-panel').addEventListener('input',function(e){
  var c=e.target,k=c.dataset&&c.dataset.s;if(!k)return;
  S[k]=(c.type==='range')?+c.value:c.value;save();apply();
});
$('vx-panel').addEventListener('change',function(e){
  var c=e.target,k=c.dataset&&c.dataset.s;if(!k||c.tagName!=='SELECT')return;S[k]=c.value;save();apply();
});
(function(){var rs=$('vx-rs');try{rs.value=localStorage.getItem('vx-dpr')||'1'}catch(e){}
  if(!rs.value)rs.value='1';
  rs.onchange=function(){try{if(this.value==='1')localStorage.removeItem('vx-dpr');else localStorage.setItem('vx-dpr',this.value)}catch(e){}}})();
$('vx-zkey').onclick=function(){binding=true;apply()};
$('vx-fs').onclick=function(){try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}catch(e){}};
$('vx-reset').onclick=function(){for(var id in DEF.mods){S.mods[id].x=DEF.mods[id].x;S.mods[id].y=DEF.mods[id].y}save();apply()};

var drag=null;
document.querySelectorAll('.vx-mod').forEach(function(el){
  el.addEventListener('pointerdown',function(e){
    if(!edit())return;
    var r=el.getBoundingClientRect();drag={el:el,dx:e.clientX-r.left,dy:e.clientY-r.top};
    try{el.setPointerCapture(e.pointerId)}catch(x){} e.preventDefault();
  });
  el.addEventListener('pointermove',function(e){
    if(!drag||drag.el!==el)return;
    var w=window.innerWidth,h=window.innerHeight;
    var x=Math.max(0,Math.min(w-40,e.clientX-drag.dx)),y=Math.max(0,Math.min(h-30,e.clientY-drag.dy));
    el.style.left=(x/w*100)+'%';el.style.top=(y/h*100)+'%';
  });
  function end(){
    if(!drag||drag.el!==el)return;
    var m=S.mods[el.dataset.id];m.x=parseFloat(el.style.left);m.y=parseFloat(el.style.top);drag=null;save();
  }
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
});

var frames=0,last=performance.now(),lastClock='',ps=0,pr=0;
(function loop(t){frames++;
  if(t-last>=1000){
    var dt=(t-last)/1000;
    $('vx-fps').textContent=Math.round(frames/dt);frames=0;last=t;
    var n=performance.now();cl=cl.filter(function(c){return n-c<1000});cr=cr.filter(function(c){return n-c<1000});
    $('vx-cl').textContent=cl.length;$('vx-cr').textContent=cr.length;$('vx-kl').textContent=cl.length;$('vx-kr').textContent=cr.length;
    var d=new Date(),c=('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2);
    if(c!==lastClock){$('vx-m-clock').textContent=c;lastClock=c}
    if(S.mods.net.on){
      $('vx-m-net').textContent=net.on?('pkts up '+Math.round((net.s-ps)/dt)+' | down '+Math.round((net.r-pr)/dt)+' /s'):'pkts: reload page';
      ps=net.s;pr=net.r}
  }
  requestAnimationFrame(loop)})(last);
var tm=setInterval(function(){
  var l=$('loading_screen');
  if(!l||getComputedStyle(l).display==='none'||l.style.opacity==='0'||l.classList.contains('is-ready')){
    var t=$('vx-toast');t.style.display='block';clearInterval(tm);setTimeout(function(){t.style.display='none'},6000)}
},500);
})();
