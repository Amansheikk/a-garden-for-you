let canvas=$('#garden');
const song=$('#song'), start=$('#start'), pause=$('#pauseBtn');
const sound=$('#sound'), full=$('#full'), headline=$('h1 span');
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const gardenSrc='@garden.png', portraitSrc='@portrait.jpg';
let mode='loading', batch, atlasCanvas, photoImage, meadow, blooms, life, lenis, resizeObserver;
let w=0, h=0;
let px=0,py=0,tx=0,ty=0, time=0, previous=0, timeout, silentClock=false, silentStart=0, held=0;
let pixelLimit=2600000, ticks=0, slow=0, inRaf=false, scrollDirty=false;
let lastSyncY=0, syncEchoUntil=0;
let rafId=null, contextLost=false, awaitingLayout=false, playToken=0, seekGuardUntil=0, seekTarget=0, messageTimeout;
let restoring=false;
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
  playToken++;
  seekGuardUntil=0;
  const closing=held>=15.61;
  song.pause();
  changeMode('scrolling');
  document.body.classList.toggle('closing',closing);
  if(closing) headline.textContent='every flower led me to you';
}
function enterScroll(t) {
  if(mode==='playing'||mode==='ending') {
    playToken++;
    seekGuardUntil=0;
    song.pause();
  }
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
  if(lenis) { lenis.resize(); return; }
  try { if('scrollRestoration' in history) history.scrollRestoration='manual'; } catch {}
  window.scrollTo(0,0);
  if(typeof Lenis!=='function') return;
  lenis=new Lenis({
    autoRaf:false,
    smoothWheel:true,
    lerp:.085,
    wheelMultiplier:.9
  });
  lenis.scrollTo(0,{immediate:true,force:true,userData:{sync:true}});
  lenis.on('virtual-scroll',({deltaX,deltaY})=>{
    if(mode!=='playing'&&mode!=='ending') return;
    if(deltaY===0&&deltaX===0) return;
    if((deltaY<0&&lenis.scroll<=0)||(deltaY>0&&lenis.scroll>=lenis.limit)) return;
    yieldToScroll();
  });
  lenis.on('scroll',l=>{
    if(mode==='loading'||!batch||!w||!h||l.userData?.sync) return;
    if((mode==='playing'||mode==='ending')&&performance.now()<syncEchoUntil&&abs(l.scroll-lastSyncY)<60) return;
    const progress=l.limit>0?clamp(l.scroll/l.limit):0;
    enterScroll(progress*duration);
  });
}
function nextFrame() {
  return new Promise(resolve=>requestAnimationFrame(()=>resolve()));
}
function readImage(src) {
  return new Promise((resolve,reject)=>{
    const image=new Image();
    let settled=false, finishing=false;
    const fail=err=>{
      if(settled) return;
      settled=true;
      image.onload=null; image.onerror=null;
      reject(err instanceof Error?err:new Error('Could not load the garden artwork.'));
    };
    const finish=async()=>{
      if(settled||finishing) return;
      finishing=true;
      try {
        if(typeof image.decode==='function') await image.decode();
      } catch(err) {
        if(!image.complete||image.naturalWidth<=0||image.naturalHeight<=0) { fail(err); return; }
      }
      if(!image.complete||image.naturalWidth<=0||image.naturalHeight<=0) {
        fail(new Error('Garden artwork loaded with invalid dimensions.'));
        return;
      }
      if(settled) return;
      settled=true;
      image.onload=null; image.onerror=null;
      resolve(image);
    };
    image.onload=finish;
    image.onerror=()=>fail(new Error('Could not load the garden artwork.'));
    image.src=src;
    if(image.complete&&image.naturalWidth>0) finish();
  });
}
async function loadDecodedImage(src,attempts=3) {
  let lastError;
  for(let i=0;i<attempts;i++) {
    try { return await readImage(src); }
    catch(err) {
      lastError=err;
      if(i<attempts-1) await nextFrame();
    }
  }
  throw lastError;
}
async function buildVerifiedAtlas(initialImage) {
  let image=initialImage, lastError;
  for(let i=0;i<2;i++) {
    try { return gardenAtlas(image); }
    catch(err) {
      lastError=err;
      if(i===0) {
        await nextFrame();
        image=await loadDecodedImage(gardenSrc,2);
      }
    }
  }
  throw lastError;
}
function replaceCanvasElement(oldCanvas) {
  oldCanvas.removeEventListener('click',onCanvasClick);
  oldCanvas.removeEventListener('webglcontextlost',onContextLost);
  oldCanvas.removeEventListener('webglcontextrestored',onContextRestored);
  const fresh=oldCanvas.cloneNode(false);
  oldCanvas.replaceWith(fresh);
  if(resizeObserver) {
    resizeObserver.unobserve(oldCanvas);
    resizeObserver.observe(fresh);
  }
  canvas=fresh;
  bindCanvasEvents(fresh);
  return fresh;
}
function createBatchWithFallback(atlas) {
  let lastError;
  for(let attempt=0;attempt<2;attempt++) {
    try {
      const candidate=new Batch(canvas,atlas);
      if(!candidate.gl||!candidate.gl.isContextLost()) return candidate;
      candidate.dispose();
      if(attempt===0) replaceCanvasElement(canvas);
    } catch(err) {
      lastError=err;
      if(attempt===0) replaceCanvasElement(canvas);
    }
  }
  if(lastError) console.warn('Falling back to Canvas 2D renderer:',lastError);
  // A canvas that already acquired a WebGL2 context cannot return a 2D context.
  if(canvas.getContext('webgl2')) replaceCanvasElement(canvas);
  return new Batch(canvas,atlas,{forceCanvas:true});
}
async function fallbackToCanvas() {
  if(batch&&!batch.gl) return;
  if(batch) batch.dispose();
  contextLost=false;
  pixelLimit=1100000;
  if(!atlasCanvas||!validateAtlas(atlasCanvas).ok) {
    const img=await loadDecodedImage(gardenSrc,3);
    atlasCanvas=await buildVerifiedAtlas(img);
  }
  if(!photoImage||!photoImage.naturalWidth||!photoImage.naturalHeight) {
    photoImage=await loadDecodedImage(portraitSrc,3);
  }
  replaceCanvasElement(canvas);
  batch=new Batch(canvas,atlasCanvas,{forceCanvas:true});
  blooms=makePortrait(photoImage,true);
  resize();
  startLoop();
}
function startLoop() {
  if(rafId!==null) return;
  previous=performance.now();
  rafId=requestAnimationFrame(tick);
}
function stopLoop() {
  if(rafId===null) return;
  cancelAnimationFrame(rafId);
  rafId=null;
}
function finishReady() {
  if(!batch||!w||!h) return;
  awaitingLayout=false;
  syncScroll(0);
  changeMode('ready');
  draw(0);
  startLoop();
}
function resize() {
  const cw=canvas.clientWidth, ch=canvas.clientHeight;
  if(!cw||!ch||!batch) return;
  w=cw; h=ch;
  if(lenis) lenis.resize();
  const ratio=min(devicePixelRatio||1,2.5,sqrt(pixelLimit/(w*h)));
  batch.resize(w,h,ratio);
  if(awaitingLayout) { finishReady(); return; }
  if(!contextLost) draw(playhead());
}
function playhead() {
  if(mode==='ready'||mode==='loading') return 0;
  if(mode==='ended') return duration;
  if(mode==='paused'||mode==='scrolling') return held;
  const clock=max(0,(performance.now()-silentStart)*.001);
  if(silentClock) return min(duration,clock);
  const audioTime=song.currentTime;
  if(seekGuardUntil>performance.now()) {
    if(Number.isFinite(audioTime)&&abs(audioTime-seekTarget)<.45) {
      seekGuardUntil=0;
      return clamp(audioTime/duration)*duration;
    }
    return min(duration,max(seekTarget,min(seekTarget+.85,clock)));
  }
  if(!Number.isFinite(audioTime)) return min(duration,clock);
  return clamp(audioTime/duration)*duration;
}
function draw(t) {
  if(!batch||!w||!h||contextLost||!Number.isFinite(t)) return;
  if(!Number.isFinite(time)) time=0;
  if(!Number.isFinite(px)) px=0;
  if(!Number.isFinite(py)) py=0;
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
  rafId=requestAnimationFrame(tick);
  if(document.hidden||!batch||!w||!h) return;
  if(batch.gl&&batch.gl.isContextLost()) {
    if(!contextLost) { contextLost=true; freeze(); }
    return;
  }
  if(contextLost) return;
  if(lenis) { inRaf=true; lenis.raf(now); inRaf=false; }
  if(mode==='paused') return;
  const delta=max(0,now-previous);
  const gliding=scrollDirty||(lenis&&lenis.isScrolling);
  scrollDirty=false;
  if((mode==='ready'||mode==='ended')&&!gliding&&(lowMotion||delta<32)) return;
  time+=min(60,delta)*.001; previous=now;
  if(!Number.isFinite(tx)) tx=0;
  if(!Number.isFinite(ty)) ty=0;
  if(!Number.isFinite(px)) px=0;
  if(!Number.isFinite(py)) py=0;
  px=mix(px,tx,.065); py=mix(py,ty,.065);
  let t=playhead();
  if(mode==='playing'&&t>=15.61) changeMode('ending');
  if(mode==='ending'&&silentClock&&t>=duration) {
    changeMode('ended');
    syncScroll(duration);
    t=duration;
  }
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
  const from=resume?clamp(held/duration)*duration:0;
  const token=++playToken;
  if(!resume) {
    held=0; ticks=slow=0; scrollDirty=false; time=0;
    if(!Number.isFinite(px)) px=0;
    if(!Number.isFinite(py)) py=0;
    if(!Number.isFinite(tx)) tx=0;
    if(!Number.isFinite(ty)) ty=0;
  }
  seekTarget=from;
  seekGuardUntil=silentClock?0:performance.now()+800;
  syncScroll(from);
  silentStart=performance.now()-1000*from;
  if(!silentClock) {
    try { song.currentTime=from; } catch {}
    const attempt=song.play();
    if(attempt&&typeof attempt.catch==='function') {
      attempt.catch(err=>{
        if(token!==playToken||err?.name==='AbortError'||mode==='paused'||mode==='scrolling'||mode==='ended') return;
        silentClock=true;
        seekGuardUntil=0;
        silentStart=performance.now()-1000*playhead();
        sound.hidden=true;
        const message=$('#message');
        message.hidden=false;
        message.textContent='Audio unavailable in this browser. Playing silently.';
        clearTimeout(messageTimeout);
        messageTimeout=setTimeout(()=>{message.hidden=true;},4200);
      });
    }
  }
  changeMode(from>=15.61?'ending':'playing');
  previous=performance.now();
  draw(from);
  startLoop();
}
function freeze() {
  if(mode!=='playing'&&mode!=='ending') return;
  held=playhead();
  playToken++;
  seekGuardUntil=0;
  song.pause();
  changeMode('paused');
}
function toggle() {
  if(mode==='playing'||mode==='ending') freeze();
  else play();
}
function fullscreenChange() {
  const expanded=!!document.fullscreenElement;
  setIcon(full,expanded?'shrink':'expand',expanded?'Exit full screen':'Full screen');
  resize();
}
function onCanvasClick() {
  if(mode==='ready'||mode==='paused'||mode==='scrolling') play(); else wake();
}
function onContextLost(e) {
  e.preventDefault();
  contextLost=true;
  freeze();
}
async function onContextRestored() {
  if(!batch||!batch.gl||restoring) return;
  restoring=true;
  try {
    if(!atlasCanvas||!validateAtlas(atlasCanvas).ok) {
      const img=await loadDecodedImage(gardenSrc,3);
      atlasCanvas=await buildVerifiedAtlas(img);
    }
    batch.atlas=atlasCanvas;
    batch.initGL();
    contextLost=false;
    resize();
    startLoop();
  } catch(err) {
    console.warn('WebGL context restore failed, switching to Canvas 2D:',err);
    try { await fallbackToCanvas(); }
    catch(fallbackErr) { console.error(fallbackErr); }
  } finally {
    restoring=false;
  }
}
function bindCanvasEvents(el) {
  el.addEventListener('click',onCanvasClick);
  el.addEventListener('webglcontextlost',onContextLost);
  el.addEventListener('webglcontextrestored',onContextRestored);
}
start.addEventListener('click',play);
pause.addEventListener('click',freeze);
sound.addEventListener('click',toggleSound);
song.addEventListener('seeked',()=>{
  if(seekGuardUntil&&Number.isFinite(song.currentTime)&&abs(song.currentTime-seekTarget)<.45) {
    seekGuardUntil=0;
  }
});
song.addEventListener('ended',()=>{
  if(mode!=='playing'&&mode!=='ending') return;
  if(seekGuardUntil>performance.now()&&seekTarget<duration-1) return;
  if(!song.ended&&song.currentTime<duration-.5) return;
  playToken++;
  seekGuardUntil=0;
  held=duration;
  changeMode('ended');
  syncScroll(duration);
  draw(duration);
});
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
window.addEventListener('orientationchange',resize);
if(window.visualViewport) window.visualViewport.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {
    freeze();
  } else {
    previous=performance.now();
    if(batch&&!contextLost) {
      if(batch.gl&&batch.gl.isContextLost()) { contextLost=true; freeze(); return; }
      resize();
      startLoop();
    }
  }
});
window.addEventListener('pagehide',()=>{
  freeze();
  stopLoop();
});
window.addEventListener('pageshow',e=>{
  if(!batch) return;
  if(e.persisted) {
    previous=performance.now();
    if(batch.gl&&batch.gl.isContextLost()) {
      contextLost=true;
      freeze();
      return;
    }
    if(lenis) lenis.resize();
    resize();
    startLoop();
  }
});
document.addEventListener('pointermove',e=>{
  wake();
  if(e.pointerType==='touch'||lowMotion) return;
  if(!w||!h||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)) return;
  tx=max(-.5,min(.5,e.clientX/w-.5));
  ty=max(-.5,min(.5,e.clientY/h-.5));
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
bindCanvasEvents(canvas);
if(typeof ResizeObserver==='function') {
  resizeObserver=new ResizeObserver(()=>resize());
  resizeObserver.observe(canvas);
}

async function init() {
  const [gardenImg,portraitImg]=await Promise.all([
    loadDecodedImage(gardenSrc,3),
    loadDecodedImage(portraitSrc,3)
  ]);
  photoImage=portraitImg;
  setupLenis();
  atlasCanvas=await buildVerifiedAtlas(gardenImg);
  batch=createBatchWithFallback(atlasCanvas);
  life=makeLife(); meadow=makeMeadow(); blooms=makePortrait(photoImage,!batch.gl);
  if(!batch.gl) pixelLimit=1100000;
  awaitingLayout=true;
  resize();
}
init().catch(err=>{
  console.error(err);
  $('#loader').textContent='The garden couldn’t load. Please reopen the page in Chrome, Safari or Edge.';
});
