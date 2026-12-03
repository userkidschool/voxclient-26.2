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

/* ===== Vox Client: profile pill, account switcher, background picker ===== */
(function(){
try{
var BG=[['blackhole','Black Hole'],['city','Night City'],['aurora','Aurora'],['synthwave','Synthwave'],['nebula','Nebula'],['ocean','Deep Sea']];
var PKEY='_eaglercraftX.p',AK='vx-accts',BK='vx-bg';
function $(i){return document.getElementById(i)}
function lget(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lset(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function ldel(k){try{localStorage.removeItem(k)}catch(e){}}
var bgId=lget(BK);if(!BG.some(function(b){return b[0]===bgId}))bgId='blackhole';
document.documentElement.style.setProperty('--vx-ls','url(backgrounds/'+bgId+'.jpg)');

/* ---------- accounts ---------- */
var A=null;try{A=JSON.parse(lget(AK)||'null')}catch(e){}
if(!A||!A.list||!A.list.length)A={active:'main',list:[{id:'main',name:'Player',head:null,snap:lget(PKEY)}]};
try{var pend=sessionStorage.getItem('vx-pending');
  if(pend){sessionStorage.removeItem('vx-pending');
    var tg=A.list.filter(function(a){return a.id===pend})[0];
    if(tg){if(tg.snap!=null)lset(PKEY,tg.snap);else ldel(PKEY);A.active=pend}}}catch(e){}
function cur(){return A.list.filter(function(a){return a.id===A.active})[0]||A.list[0]}
function saveA(){lset(AK,JSON.stringify(A))}
function b64bytes(v){try{var s=atob(v),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}catch(e){return null}}
function gunzip(u){var ds=new DecompressionStream('gzip'),w=ds.writable.getWriter();w.write(u);w.close();return new Response(ds.readable).arrayBuffer().then(function(b){return new Uint8Array(b)})}
function findName(b){
  var key=[117,115,101,114,110,97,109,101];
  for(var i=0;i<b.length-12;i++){var ok=true;for(var k=0;k<8;k++)if(b[i+k]!==key[k]){ok=false;break}
    if(!ok)continue;
    var len=(b[i+8]<<8)|b[i+9];
    if(len>=3&&len<=16){var s='';for(var j=0;j<len;j++)s+=String.fromCharCode(b[i+10+j]);if(/^[A-Za-z0-9_]+$/.test(s))return s}
  }
  return null;
}
function parseName(v){
  if(!v)return Promise.resolve(null);
  var u=b64bytes(v)||new TextEncoder().encode(v);
  var first=findName(u);if(first)return Promise.resolve(first);
  if(u[0]===0x1f&&u[1]===0x8b&&window.DecompressionStream)return gunzip(u).then(findName).catch(function(){return null});
  return Promise.resolve(null);
}
function snapshot(){
  var c=cur(),v=lget(PKEY);
  if(v!==c.snap){c.snap=v;saveA();parseName(v).then(function(n){if(n&&n!==c.name){c.name=n;saveA();render()}})}
}
var STEVE=['bbbbbbbb','bbbbbbbb','bssssssb','ssssssss','sweessews','ssssssss','sssmmsss','sssmmsss'];
var SC={b:'#4a3321',s:'#c58c68',w:'#ffffff',e:'#4b3fb8',m:'#8a5a3c'};
var steveUrl=(function(){var c=document.createElement('canvas');c.width=c.height=8;var x=c.getContext('2d');
  for(var y=0;y<8;y++)for(var i=0;i<8;i++){x.fillStyle=SC[STEVE[y][i]];x.fillRect(i,y,1,1)}return c.toDataURL()})();
function headOf(a){return a.head||steveUrl}
function headFromFile(file,cb){
  var img=new Image();img.onload=function(){var c=document.createElement('canvas');c.width=c.height=32;var x=c.getContext('2d');
    x.imageSmoothingEnabled=false;x.drawImage(img,8,8,8,8,0,0,32,32);if(img.width>=48)x.drawImage(img,40,8,8,8,0,0,32,32);cb(c.toDataURL())};
  img.onerror=function(){cb(null)};img.src=URL.createObjectURL(file);
}

/* ---------- markup ---------- */
document.body.insertAdjacentHTML('beforeend',
'<div id="vx-pill"><button id="vx-pillbtn" type="button"><img id="vx-head" alt=""><span id="vx-pname">Player</span><i></i></button>'+
'<div id="vx-menu"><div id="vx-acclist"></div><button id="vx-addacc" type="button">+ Add account</button><hr>'+
'<button id="vx-bgbtn" type="button">Backgrounds</button><button id="vx-hudbtn" type="button">HUD and mods (Right Shift)</button></div></div>'+
'<div class="vx-overlay" id="vx-addbox"><div class="vx-box vx-form" style="width:min(430px,94vw)"><h3>Add account</h3>'+
'<p>Each account keeps its own username and skin. A new account starts empty: after the game loads, open Edit Profile and set the same username and skin. Vox Client remembers it from then on.</p>'+
'<label>Username</label><input type="text" id="vx-newname" maxlength="16" autocomplete="off" spellcheck="false">'+
'<label>Skin picture for the head icon (optional PNG)</label><div class="pv"><img id="vx-newhead" alt=""><input type="file" id="vx-newskin" accept="image/png"></div>'+
'<div class="vx-foot"><span id="vx-addmsg"></span><button class="vx-btn2" id="vx-addcancel" type="button">Cancel</button><button class="vx-btn2 main" id="vx-addok" type="button">Add and switch</button></div></div></div>'+
'<div class="vx-overlay" id="vx-bgbox"><div class="vx-box"><h3>Backgrounds</h3><p>The title screen background slowly turns around you. Pick one, then reload to see it.</p>'+
'<div id="vx-bggrid"></div><div class="vx-foot"><span id="vx-bgmsg"></span><button class="vx-btn2" id="vx-bgclose" type="button">Close</button><button class="vx-btn2 main" id="vx-bgapply" type="button">Apply and reload</button></div></div></div>');

var pill=$('vx-pill');
['mousedown','mouseup','click','wheel','contextmenu','pointerdown','pointerup','keydown','keyup','keypress'].forEach(function(t){
  [pill,$('vx-addbox'),$('vx-bgbox')].forEach(function(el){el.addEventListener(t,function(e){e.stopPropagation()})})});

function render(){
  var c=cur();$('vx-head').src=headOf(c);$('vx-pname').textContent=c.name;
  var list=$('vx-acclist');list.innerHTML='';
  A.list.forEach(function(a){
    var b=document.createElement('button');b.type='button';if(a.id===A.active)b.className='on';
    var im=document.createElement('img');im.src=headOf(a);var sp=document.createElement('span');sp.textContent=a.name;
    b.appendChild(im);b.appendChild(sp);
    if(a.id===A.active){var ck=document.createElement('span');ck.className='chk';ck.textContent='\u2713';b.appendChild(ck)}
    else{var d=document.createElement('span');d.className='del';d.textContent='\u00d7';d.title='Remove account';
      d.onclick=function(e){e.stopPropagation();if(confirm('Remove account '+a.name+' from Vox Client?')){A.list=A.list.filter(function(x){return x.id!==a.id});saveA();render()}};b.appendChild(d)}
    b.onclick=function(){switchTo(a.id)};
    list.appendChild(b);
  });
}
function switchTo(id){
  if(id===A.active)return;snapshot();
  try{sessionStorage.setItem('vx-pending',id)}catch(e){}
  saveA();location.reload();
}
$('vx-pillbtn').onclick=function(e){pill.classList.toggle('open')};
document.addEventListener('mousedown',function(e){if(!pill.contains(e.target))pill.classList.remove('open')},true);
document.addEventListener('pointerlockchange',function(){pill.classList.toggle('hide',!!document.pointerLockElement);if(document.pointerLockElement)pill.classList.remove('open')});

/* add account */
var newHead=null;
$('vx-addacc').onclick=function(){pill.classList.remove('open');newHead=null;$('vx-newname').value='';$('vx-newhead').src=steveUrl;$('vx-addmsg').textContent='';$('vx-newskin').value='';$('vx-addbox').classList.add('show');setTimeout(function(){$('vx-newname').focus()},50)};
$('vx-addcancel').onclick=function(){$('vx-addbox').classList.remove('show')};
$('vx-newskin').onchange=function(){var f=this.files&&this.files[0];if(!f)return;headFromFile(f,function(u){newHead=u;if(u)$('vx-newhead').src=u})};
$('vx-addok').onclick=function(){
  var n=$('vx-newname').value.trim();
  if(!/^[A-Za-z0-9_]{3,16}$/.test(n)){$('vx-addmsg').textContent='Use 3 to 16 letters, numbers or _';return}
  if(A.list.some(function(a){return a.name.toLowerCase()===n.toLowerCase()})){$('vx-addmsg').textContent='That account already exists';return}
  snapshot();var id='a'+Date.now();A.list.push({id:id,name:n,head:newHead,snap:null});
  try{sessionStorage.setItem('vx-pending',id)}catch(e){}
  saveA();location.reload();
};
$('vx-hudbtn').onclick=function(){pill.classList.remove('open');try{window.dispatchEvent(new KeyboardEvent('keydown',{code:'ShiftRight',key:'Shift',bubbles:true}))}catch(e){}};

/* ---------- backgrounds ---------- */
var chosen=bgId;
function renderBG(){
  var g=$('vx-bggrid');g.innerHTML='';
  BG.forEach(function(b,i){
    var d=document.createElement('div');d.className='vx-card'+(b[0]===chosen?' sel':'');d.style.backgroundImage='url(backgrounds/'+b[0]+'.jpg)';d.style.animationDelay=(i*60)+'ms';
    var s=document.createElement('span');s.textContent=b[1];d.appendChild(s);
    d.onclick=function(){chosen=b[0];$('vx-bgmsg').textContent=b[0]===bgId?'':'Press Apply and reload to switch';renderBG()};g.appendChild(d)});
}
$('vx-bgbtn').onclick=function(){pill.classList.remove('open');chosen=bgId;$('vx-bgmsg').textContent='';renderBG();$('vx-bgbox').classList.add('show')};
$('vx-bgclose').onclick=function(){$('vx-bgbox').classList.remove('show')};
$('vx-bgapply').onclick=function(){if(chosen===bgId){$('vx-bgbox').classList.remove('show');return}lset(BK,chosen);location.reload()};
['vx-addbox','vx-bgbox'].forEach(function(id){$(id).addEventListener('mousedown',function(e){if(e.target===$(id))$(id).classList.remove('show')})});

render();setInterval(snapshot,5000);window.addEventListener('pagehide',snapshot);snapshot();

/* ---------- swap the title screen panorama inside the game files before the game reads them ---------- */
if(bgId!=='blackhole'&&window.DecompressionStream&&window.CompressionStream){
  (function(){
    var CT=null;function crc(u){if(!CT){CT=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?(0xEDB88320^(c>>>1)):(c>>>1);CT[n]=c>>>0}}
      var c=0xFFFFFFFF;for(var i=0;i<u.length;i++)c=CT[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
    function cat(parts){var n=0;parts.forEach(function(p){n+=p.length});var o=new Uint8Array(n),p0=0;parts.forEach(function(p){o.set(p,p0);p0+=p.length});return o}
    function u32(n){return new Uint8Array([n>>>24&255,n>>>16&255,n>>>8&255,n&255])}
    function gz(u){var cs=new CompressionStream('gzip'),w=cs.writable.getWriter();w.write(u);w.close();return new Response(cs.readable).arrayBuffer().then(function(b){return new Uint8Array(b)})}
    function png(c){return new Promise(function(res){c.toBlob(function(b){b.arrayBuffer().then(function(a){res(new Uint8Array(a))})},'image/png')})}
    function faces(img){
      var s=document.createElement('canvas');s.width=2048;s.height=512;var x=s.getContext('2d');
      x.drawImage(img,0,0,1024,512);x.save();x.translate(2048,0);x.scale(-1,1);x.drawImage(img,0,0,1024,512);x.restore();
      var out=[];for(var i=0;i<4;i++){var c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(s,i*512,0,512,512,0,0,512,512);out.push(png(c))}
      function avg(y0){var d=x.getImageData(0,y0,1024,8).data,r=0,g=0,b=0,n=d.length/4;for(var i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}return'rgb('+Math.round(r/n)+','+Math.round(g/n)+','+Math.round(b/n)+')'}
      [avg(0),avg(504)].forEach(function(col){var c=document.createElement('canvas');c.width=c.height=512;var cx=c.getContext('2d');cx.fillStyle=col;cx.fillRect(0,0,512,512);out.push(png(c))});
      return Promise.all(out);
    }
    var img=new Image();
    img.onload=function(){
      faces(img).then(function(F){
        var node=document.getElementById('eag-inline-assets');if(!node)return;
        var lines=node.textContent.split('\n'),parts=[];
        for(var i=0;i<lines.length;i++){var l=lines[i].trim();if(l){var s=atob(l),u=new Uint8Array(s.length);for(var k=0;k<s.length;k++)u[k]=s.charCodeAt(k);parts.push(u)}}
        var raw=cat(parts),g0=-1;
        for(var i=0;i<400;i++)if(raw[i]===0x1f&&raw[i+1]===0x8b&&raw[i+2]===8){g0=i;break}
        if(g0<0)return;
        var tail=raw.subarray(raw.length-8);if(String.fromCharCode.apply(null,tail)!==':::YEE:>')return;
        return gunzip(raw.subarray(g0,raw.length-8)).then(function(dec){
          var out=[],p=0,td=new TextDecoder(),te=new TextEncoder();
          while(p<dec.length){
            var start=p,tag=String.fromCharCode(dec[p],dec[p+1],dec[p+2],dec[p+3]);p+=4;
            if(tag==='HEAD'){p+=1+dec[p];p+=4+(((dec[p]<<24)|(dec[p+1]<<16)|(dec[p+2]<<8)|dec[p+3])>>>0)}
            else if(tag==='FILE'){
              var nl=dec[p],name=td.decode(dec.subarray(p+1,p+1+nl));p+=1+nl;
              var l=((dec[p]<<24)|(dec[p+1]<<16)|(dec[p+2]<<8)|dec[p+3])>>>0;p+=4+l;
              var m=/^assets\/minecraft\/textures\/gui\/title\/background\/panorama_([0-5])\.png$/.exec(name);
              if(p<dec.length&&dec[p]===62)p++;
              if(m){var d=F[+m[1]],nb=te.encode(name),blk=cat([u32(crc(d)),d,new Uint8Array([58])]);
                out.push(cat([new Uint8Array([70,73,76,69,nb.length]),nb,u32(blk.length),blk,new Uint8Array([62])]));continue}
              out.push(dec.subarray(start,p));continue}
            else{out.push(dec.subarray(start));p=dec.length;continue}
            if(p<dec.length&&dec[p]===62)p++;
            out.push(dec.subarray(start,p));
          }
          return gz(cat(out));
        }).then(function(ngz){
          var nr=cat([raw.subarray(0,g0),ngz,tail]),chunks=[];
          for(var o=0;o<nr.length;o+=196608){var sub=nr.subarray(o,o+196608),bin='';
            for(var q=0;q<sub.length;q+=8192)bin+=String.fromCharCode.apply(null,sub.subarray(q,q+8192));chunks.push(btoa(bin))}
          var n2=document.getElementById('eag-inline-assets');if(!n2)return;
          n2.setAttribute('data-size',String(nr.length));n2.textContent='\n'+chunks.join('\n')+'\n';
        });
      }).catch(function(){});
    };
    img.src='backgrounds/'+bgId+'.jpg';
  })();
}
}catch(e){try{console.warn('Vox Client profile/background addon failed',e)}catch(x){}}
})();
