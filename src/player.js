const canvas=$('#garden'), song=$('#song'), start=$('#start'), pause=$('#pauseBtn');
const sound=$('#sound'), full=$('#full'), headline=$('h1 span');
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let mode='loading', batch, meadow, blooms, life, w, h, lenis;
let px=0,py=0,tx=0,ty=0, time=0, previous=0, timeout, silentClock=false, silentStart=0, held=0;
let pixelLimit=2600000, ticks=0, slow=0, inRaf=false, scrollDirty=false;
let lastSyncY=0, syncEchoUntil=0;
const duration=17.97;
function syncScroll(t) {
  if(!lenis||lenis.limit<=0) return;
  const y=clamp(t/duration)*lenis.limit;
  if(abs(y-lenis.targetScroll)<.5&&abs(y-lenis.scroll)<.5) return;
  lastSyncY=y;
  syncEchoUntil=performance.now()+250;
  lenis.scrollTo(y,{immediate:true,force:true,userData:{sync:true}});
}
function yieldToScroll() {
  if(mode!=='playing'&&mode!=='ending') return;
  held=playhead();
  const closing=held>=15.61;
  song.pause();
  changeMode('scrolling');
  document.body.classList.toggle('closing',closing);
  if(closing) headline.textContent='every flower led me to you';
}
function enterScroll(t) {
  if(mode==='playing'||mode==='ending') song.pause();
  held=clamp(t/duration)*duration;
  const closing=held>=15.61;
  if(held<=.015) {
    if(mode!=='ready') changeMode('ready');
    document.body.classList.remove('closing');
  } else if(held>=duration-.02) {
    if(mode!=='ended') changeMode('ended');
    document.body.classList.remove('closing');
  } else {
    if(mode!=='scrolling') changeMode('scrolling');
    document.body.classList.toggle('closing',closing);
    headline.textContent=closing?'every flower led me to you':'A garden for you';
  }
  if(!inRaf||mode==='paused') draw(playhead());
  else scrollDirty=true;
}
function setupLenis() {
  try { if('scrollRestoration' in history) history.scrollRestoration='manual'; } catch {}
  window.scrollTo(0,0);
  lenis=new Lenis({
    autoRaf:false,
    smoothWheel:true,
    lerp:.085,
    wheelMultiplier:.9
  });
  lenis.on('virtual-scroll',({deltaX,deltaY})=>{
    if(mode!=='playing'&&mode!=='ending') return;
    if(deltaY===0&&deltaX===0) return;
    if((deltaY<0&&lenis.scroll<=0)||(deltaY>0&&lenis.scroll>=lenis.limit)) return;
    yieldToScroll();
  });
  lenis.on('scroll',l=>{
    if(mode==='loading'||!batch||l.userData?.sync) return;
    if((mode==='playing'||mode==='ending')&&performance.now()<syncEchoUntil&&abs(l.scroll-lastSyncY)<60) return;
    const progress=l.limit>0?clamp(l.scroll/l.limit):0;
    enterScroll(progress*duration);
  });
}
function readImage(src) {
  return new Promise((resolve,reject)=>{
    const image=new Image(); image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('Could not load the garden artwork.')); image.src=src;
  });
}
function resize() {
  w=canvas.clientWidth; h=canvas.clientHeight;
  if(!w||!h||!batch) return;
  if(lenis) lenis.resize();
  const ratio=min(devicePixelRatio||1,2.5,sqrt(pixelLimit/(w*h)));
  batch.resize(w,h,ratio);
  draw(playhead());
}
function playhead() {
  if(mode==='ready'||mode==='loading') return 0;
  if(mode==='ended') return duration;
  if(mode==='paused'||mode==='scrolling') return held;
  return silentClock?(performance.now()-silentStart)*.001:song.currentTime;
}
function draw(t) {
  const ambient=(lowMotion&&mode==='ready')?0:time;
  batch.begin();
  const cam=makeCamera(t,w,h,ambient,px,py,lowMotion), beat=pulse(t);
  surroundings(batch,life,cam,t,ambient,w,h);
  drawMeadow(batch,meadow,cam,t,ambient,w,h,beat);
  drawPortrait(batch,blooms,t,ambient,w,h,px,py,beat);
  drawWings(batch,life,cam,t,ambient,w,h,beat);
  batch.flush();
  updateWatermark(t);
}
function tick(now) {
  requestAnimationFrame(tick);
  if(document.hidden||!batch) return;
  if(lenis) { inRaf=true; lenis.raf(now); inRaf=false; }
  if(mode==='paused') return;
  const delta=now-previous;
  const gliding=scrollDirty||(lenis&&lenis.isScrolling);
  scrollDirty=false;
  if((mode==='ready'||mode==='ended')&&!gliding&&(lowMotion||delta<32)) return;
  time+=min(60,delta)*.001; previous=now;
  px=mix(px,tx,.065); py=mix(py,ty,.065);
  let t=playhead();
  if(mode==='playing'&&t>=15.61) changeMode('ending');
  if(mode==='ending'&&silentClock&&t>=duration) changeMode('ended');
  if(mode==='playing'||mode==='ending') syncScroll(t);
  if(mode==='playing'&&t>.33&&delta<160&&batch.dpr>1.05) {
    ticks++; if(delta>41) slow++;
    if(ticks===36) {
      if(slow>18) { pixelLimit=Math.round(w*h*batch.dpr*batch.dpr*.64);resize(); }
      ticks=slow=0;
    }
  }
  draw(t);
}
function setIcon(button,icon,label) {
  button.querySelector('use').setAttribute('href','#'+icon);
  button.title=label; button.setAttribute('aria-label',label);
}
function changeMode(next) {
  mode=document.body.dataset.mode=next;
  const again=next==='ended', resume=next==='paused', active=next==='playing'||next==='ending';
  pause.hidden=!active;
  start.disabled=active;
  headline.textContent=next==='ending'||again?'every flower led me to you':'A garden for you';
  const label=again?'Play again':resume?'Resume':song.muted||silentClock?'Play':'Play with sound';
  setIcon(start,again?'repeat':'play',label);
  start.querySelector('span').textContent=label;
  if(next!=='scrolling') document.body.classList.remove('closing');
  if(!active) document.body.classList.remove('idle');
  else if(next==='playing') wake();
}
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(timeout);
  timeout=setTimeout(()=>{
    if(mode==='playing'||mode==='ending') document.body.classList.add('idle');
  },1800);
}
function toggleSound() {
  song.muted=!song.muted;
  setIcon(sound,song.muted?'silent':'volume',song.muted?'Unmute':'Mute');
  if(mode==='ready') changeMode(mode);
  wake();
}
function play() {
  if(mode==='loading'||mode==='playing'||mode==='ending') return;
  const resume=mode==='paused'||mode==='scrolling';
  const from=resume?held:0;
  if(!resume) {held=0; ticks=slow=0;}
  syncScroll(from);
  silentStart=performance.now()-1000*from;
  if(!silentClock) {
    song.currentTime=from;
    song.play().catch(err=>{
      if(err.name==='AbortError'||mode==='paused') return;
      silentClock=true;
      silentStart=performance.now()-1000*from;
      sound.hidden=true;
      const message=$('#message');
      message.hidden=false;
      message.textContent='Audio unavailable in this browser. Playing silently.';
      setTimeout(()=>message.hidden=true,4200);
    });
  }
  changeMode(from>=15.61?'ending':'playing');
  previous=performance.now();
}
function freeze() {
  if(mode!=='playing'&&mode!=='ending') return;
  held=playhead(); song.pause(); changeMode('paused');
}
function toggle() {
  if(mode==='playing'||mode==='ending') freeze();
  else play();
}
function fullscreenChange() {
  const expanded=!!document.fullscreenElement;
  setIcon(full,expanded?'shrink':'expand',expanded?'Exit full screen':'Full screen');
}
start.addEventListener('click',play);
pause.addEventListener('click',freeze);
sound.addEventListener('click',toggleSound);
song.addEventListener('ended',()=>{changeMode('ended'); syncScroll(duration); draw(duration);});
if(document.fullscreenEnabled) {
  full.hidden=false;
  full.addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { full.hidden=true; }
  });
  document.addEventListener('fullscreenchange',fullscreenChange);
}
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden) freeze();});
document.addEventListener('pointermove',e=>{
  wake();
  if(e.pointerType==='touch'||lowMotion) return;
  tx=e.clientX/w-.5; ty=e.clientY/h-.5;
});
document.addEventListener('pointerdown',wake);
document.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey) return;
  if(e.code==='Space'||e.key==='k') {
    if(e.target.tagName==='BUTTON' && e.target.matches(':focus-visible')&&e.code==='Space') return;
    e.preventDefault(); toggle();
  }
  if(e.key==='m') toggleSound();
  if(e.key==='f'&&!full.hidden) full.click();
  if((mode==='playing'||mode==='ending')&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)) {
    yieldToScroll();
  }
});
canvas.addEventListener('click',()=>{
  if(mode==='ready'||mode==='paused'||mode==='scrolling') play(); else wake();
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();freeze();});
canvas.addEventListener('webglcontextrestored',()=>{batch.initGL();resize();});

async function init() {
  const [atlas,photo]=await Promise.all([readImage('@garden.png'),readImage('@portrait.jpg')]);
  setupLenis();
  batch=new Batch(canvas,gardenAtlas(atlas));
  life=makeLife(); meadow=makeMeadow(); blooms=makePortrait(photo,!batch.gl);
  if(!batch.gl) pixelLimit=1100000;
  resize(); changeMode('ready'); requestAnimationFrame(tick);
}
init().catch(err=>{
  console.error(err);
  $('#loader').textContent='The garden couldn’t load. Please reopen the page in Chrome, Safari or Edge.';
});
