/* Voxstrap HUD + mods menu. Edit this file to change features.
   Default module positions and settings are in the DEF line below. */
document.body.insertAdjacentHTML('beforeend', `
<div class="vx">
<div class="vx-mod" id="vx-m-fps" data-id="fps"><span id="vx-fps">0</span> FPS</div>
<div class="vx-mod" id="vx-m-cps" data-id="cps"><span id="vx-cl">0</span> | <span id="vx-cr">0</span> CPS</div>
<div class="vx-mod" id="vx-m-keys" data-id="keys">
 <div data-k="KeyW" style="grid-column:3/5">W</div>
 <div data-k="KeyA" style="grid-column:1/3;grid-row:2">A</div><div data-k="KeyS" style="grid-column:3/5;grid-row:2">S</div><div data-k="KeyD" style="grid-column:5/7;grid-row:2">D</div>
 <div data-m="0" style="grid-column:1/4;grid-row:3">LMB<small id="vx-kl">0</small></div><div data-m="2" style="grid-column:4/7;grid-row:3">RMB<small id="vx-kr">0</small></div>
 <div data-k="Space" style="grid-column:1/7;grid-row:4;height:24px">&#8212;&#8212;&#8212;</div>
</div>
<div class="vx-mod" id="vx-m-clock" data-id="clock">--:--</div>
<div id="vx-back"></div>
<div id="vx-panel">
 <h3>Voxstrap mods</h3><p>Drag the HUD boxes to move them. Right Shift or Esc closes this menu.</p>
 <h4>Mods</h4>
 <div class="row">FPS<button class="tg" data-m="fps"></button></div>
 <div class="row">CPS<button class="tg" data-m="cps"></button></div>
 <div class="row">Keystrokes<button class="tg" data-m="keys"></button></div>
 <div class="row">Clock<button class="tg" data-m="clock"></button></div>
 <h4>Look</h4>
 <div class="row">Style<select id="vx-style"><option value="dark">Dark</option><option value="glass">Glass</option></select></div>
 <div class="row">Size<input type="range" id="vx-scale" min="60" max="160"></div>
 <div class="row">Background<input type="range" id="vx-op" min="0" max="80"></div>
 <div class="row">Blur<input type="range" id="vx-blur" min="0" max="20"></div>
 <div class="row">Key color<input type="color" id="vx-acc"></div>
 <h4>Other</h4>
 <div class="row">Fullscreen<button id="vx-fs">Toggle</button></div>
 <div class="row">Positions<button id="vx-reset">Reset</button></div>
</div>
<div id="vx-toast">Press Right Shift for the Voxstrap mods menu</div>
</div>
`);
(function(){
var K='voxstrap-hud-v2';
var DEF={mods:{fps:{x:1,y:1,on:1},cps:{x:1,y:8,on:1},keys:{x:1,y:55,on:1},clock:{x:92,y:1,on:0}},scale:100,op:35,blur:6,style:'dark',acc:'#ffffff'};
function clone(o){return JSON.parse(JSON.stringify(o))}
var S=clone(DEF);
try{var o=JSON.parse(localStorage.getItem(K)||'{}');
  for(var k in o){if(k==='mods'){for(var m in o.mods){if(S.mods[m])Object.assign(S.mods[m],o.mods[m])}}else S[k]=o[k]}}catch(e){}
function $(i){return document.getElementById(i)}
function save(){try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}}
var body=document.body,edit=function(){return body.classList.contains('vx-edit')};
function apply(){
  var r=document.documentElement.style,a=S.op/100;
  r.setProperty('--vx-scale',S.scale/100);r.setProperty('--vx-blur',S.blur+'px');r.setProperty('--vx-acc',S.acc);
  r.setProperty('--vx-bg',S.style==='glass'?'rgba(255,255,255,'+(a*.5)+')':'rgba(0,0,0,'+a+')');
  r.setProperty('--vx-bd',S.style==='glass'?'.3':'.08');
  for(var id in S.mods){var el=$('vx-m-'+id),m=S.mods[id];
    el.style.display=m.on?'':'none';el.style.left=m.x+'%';el.style.top=m.y+'%';
    var b=document.querySelector('#vx-panel .tg[data-m="'+id+'"]');b.setAttribute('aria-pressed',!!m.on);b.textContent=m.on?'On':'Off'}
  $('vx-style').value=S.style;$('vx-scale').value=S.scale;$('vx-op').value=S.op;$('vx-blur').value=S.blur;$('vx-acc').value=S.acc;
}
apply();
function clearKeys(){document.querySelectorAll('#vx-m-keys .on').forEach(function(d){d.classList.remove('on')})}
function toggle(){
  body.classList.toggle('vx-edit');
  if(edit()){clearKeys();try{document.exitPointerLock()}catch(e){}}
}
window.addEventListener('keydown',function(e){
  if(e.code==='ShiftRight'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)toggle();return}
  if(edit()){if(e.code==='Escape')toggle();e.stopImmediatePropagation();e.preventDefault();return}
  var d=document.querySelector('#vx-m-keys [data-k="'+e.code+'"]');if(d)d.classList.add('on');
},true);
window.addEventListener('keyup',function(e){
  if(e.code==='ShiftRight'){e.preventDefault();e.stopImmediatePropagation();return}
  if(edit()){e.stopImmediatePropagation();return}
  var d=document.querySelector('#vx-m-keys [data-k="'+e.code+'"]');if(d)d.classList.remove('on');
},true);
window.addEventListener('blur',clearKeys);
var cl=[],cr=[];
window.addEventListener('mousedown',function(e){
  if(edit())return;
  var d=document.querySelector('#vx-m-keys [data-m="'+e.button+'"]');if(d)d.classList.add('on');
  if(e.button===0)cl.push(performance.now());else if(e.button===2)cr.push(performance.now());
},true);
window.addEventListener('mouseup',function(e){var d=document.querySelector('#vx-m-keys [data-m="'+e.button+'"]');if(d)d.classList.remove('on')},true);
// keep menu clicks away from the game
['vx-back','vx-panel'].forEach(function(id){['mousedown','mouseup','click','wheel','contextmenu','pointerdown','pointerup'].forEach(function(t){
  $(id).addEventListener(t,function(e){e.stopPropagation()})})});
document.querySelectorAll('.vx-mod').forEach(function(el){['mousedown','mouseup','click','contextmenu'].forEach(function(t){
  el.addEventListener(t,function(e){if(edit())e.stopPropagation()})})});
$('vx-back').addEventListener('mousedown',function(){toggle()});
$('vx-panel').addEventListener('click',function(e){
  var b=e.target.closest('.tg');if(b){var m=S.mods[b.dataset.m];m.on=m.on?0:1;save();apply()}
});
$('vx-style').onchange=function(){S.style=this.value;save();apply()};
$('vx-scale').oninput=function(){S.scale=+this.value;save();apply()};
$('vx-op').oninput=function(){S.op=+this.value;save();apply()};
$('vx-blur').oninput=function(){S.blur=+this.value;save();apply()};
$('vx-acc').oninput=function(){S.acc=this.value;save();apply()};
$('vx-fs').onclick=function(){try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}catch(e){}};
$('vx-reset').onclick=function(){for(var id in DEF.mods){S.mods[id].x=DEF.mods[id].x;S.mods[id].y=DEF.mods[id].y}save();apply()};
// drag modules while the menu is open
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
var frames=0,last=performance.now(),lastClock='';
(function loop(t){frames++;
  if(t-last>=1000){
    $('vx-fps').textContent=Math.round(frames*1000/(t-last));frames=0;last=t;
    var n=performance.now();cl=cl.filter(function(c){return n-c<1000});cr=cr.filter(function(c){return n-c<1000});
    $('vx-cl').textContent=cl.length;$('vx-cr').textContent=cr.length;$('vx-kl').textContent=cl.length;$('vx-kr').textContent=cr.length;
    var d=new Date(),c=('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2);
    if(c!==lastClock){$('vx-m-clock').textContent=c;lastClock=c}
  }
  requestAnimationFrame(loop)})(last);
var tm=setInterval(function(){
  var l=$('loading_screen');
  if(!l||getComputedStyle(l).display==='none'||l.style.opacity==='0'){
    var t=$('vx-toast');t.style.display='block';clearInterval(tm);setTimeout(function(){t.style.display='none'},6000)}
},500);
})();
