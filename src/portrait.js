// Trace the region to sample, in the original photo's 493 by 484 coordinates.
// The picture itself is never displayed as a flat layer behind the flowers.
const silhouette = `M55 305 Q56 283 85 271 Q96 241 153 245
 C124 205 142 157 155 118 L148 88 Q160 76 193 71 L199 73
 Q226 55 255 56 L267 86 C316 114 322 141 319 200
 Q320 245 366 264 L382 297 L372 318 Q394 330 403 357
 Q357 382 328 399 Q265 424 207 400 C171 397 127 400 81 371
 L67 349 L83 316 Q78 306 79 296 Q64 299 55 312 Z`;
const faceShape = `M157 148 Q157 114 190 94 Q236 93 272 119
 Q284 134 289 176 L293 221 Q278 260 264 288
 L235 341 L202 355 L149 289 L199 266 L200 245
 Q170 221 161 188 Z`;
function makePortrait(photo,low) {
  if(!photo||!photo.naturalWidth||!photo.naturalHeight) throw new Error('Portrait photo has invalid dimensions.');
  const canvas=document.createElement('canvas'), w=canvas.width=493, h=canvas.height=484;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  if(!c) throw new Error('Could not create portrait sampling context.');
  c.drawImage(photo,0,0,w,h);
  const px=c.getImageData(0,0,w,h).data;
  c.clearRect(0,0,w,h); c.fillStyle='#f00'; c.fill(new Path2D(silhouette));
  c.globalCompositeOperation='source-atop'; c.fillStyle='#0f0'; c.fill(new Path2D(faceShape));
  const mask=c.getImageData(0,0,w,h).data, rand=randomGenerator(155);
  c.globalCompositeOperation='source-over';
  const blooms=[];
  function sample(x,y,step,detail) {
    const k=4*(Math.round(x)+w*Math.round(y));
    const inFace=mask[k+1]>110;
    if(!mask[k+3]||detail!==(inFace&&y<248)) return;
    // Let the shoulder line dissolve into unconnected flowers at the bottom.
    const base=386-0.00095*(x-225)**2+5*sin(x/21);
    if(y>base-rand()*27+rand()*17) return;
    const red=px[k],green=px[k+1],blue=px[k+2];
    const lum=(red*.33+green*.53+blue*.14)/255;
    const seed=rand(), phase=tau*rand(), a=rand(), b=rand();
    const cloud=sin(x*.04+y*.024)+sin(x*.068-y*.064)*.57+cos(x*.022-y*.045);
    const skin=inFace && red>blue+6;
    let r,g,bl,id;
    const lipDist=abs(y-204+.28*(x-222));
    const lip=lipDist<9 && abs(x-222)<25 && red>green*1.24 && y>178 && blue>green*.91;
    if(skin||detail) {
      // Local contrast for very small features, without crushing the highlights.
      const v=clamp((lum-.13)*1.41);
      const warmth=(red-blue)/255;
      r=.092+v*1.21+warmth*.26;
      g=.024+v*.81;
      bl=.068+v*.54+seed*.072;
      if(lip) { r*=1.22; g*=.45; bl*=.78; }
      if(a>.88 && !detail) {r*=1.2; g*=.54; bl*=1.32;}
      if(lum>.78) {g+=.14; bl+=.16;}
      id=16+[1,10,11,0,10][floor(5*b)];
    } else {
      // Dark hair in the photo becomes trails of garnet, indigo and violet.
      const violet=clamp(.44+.27*cloud+.48*(seed-.5));
      const level=clamp(.1+lum*1.56);
      const dust=rand();
      r=(.68+1.45*(1-violet))*level;
      g=(.08+.25*violet)*level;
      bl=(.3+1.65*violet)*level;
      id=16+[8,2,6,7,10,9][floor(6*a)];
      if(dust<.17+lum*.58) {
        id=violet>.72?(a<.5?4:6):(a<.57?2:7);
        if(dust<.043) id=3;
        r=g=bl=.42+lum*.91+rand()*.37;
      }
      if(lum>.61 && y>256) {
        id=[0,1,2,2,3,5,6,8,9,10,11][floor(11*b)];
        r=g=bl=.73+seed*.44;
      }
    }
    let eye=0,dy=0;
    if(detail&&y>129&&y<180) {
      const left=x<211;
      const u=(x-(left?183:237))/(left?14:16);
      const v=y-(left?165:146)+u*(left?4:5);
      if(abs(u)<1.05 && abs(v)<10) {
        const lid=4.4*(1-u*u);
        eye=(1-smooth(.85,1.08,abs(u)))*(1-smooth(6,10,abs(v)));
        dy=v-lid;
        const iris=x-(left?184:235);
        if(abs(v)<4.4*(1-u*u) && abs(iris)>5 && lum>.39) {
          r+=.225; g+=.235; bl+=.31;
        }
        if((iris+1.3)**2+(v+1.48)**2<1.1) {r=1.29;g=1.23;bl=1.13;}
      }
    }
    const variation=detail?.92+seed*.19:.77+seed*.53;
    r*=variation;g*=variation;bl*=variation;
    const dist=sqrt((x-221)**2+(y-222)**2);
    blooms.push({
      x:(x-224)/350,y:(y-222)/350,z:rand()-.5,
      r,g,b:bl,id,eye,dy,phase,seed,dist:dist/175,
      width:step*(detail?2.37:1.55+rand()*.87)/350,
      az:rand()*tau, radius:.10+pow(rand(),.7)*.82, delay:rand(),
      kind:[2,2,2,3,4,5,6,7,7,8,8,9,10][floor(rand()*13)]
    });
  }
  for(const detail of [false,true]) {
    const step=(detail?1.10:2.42)*(low?1.5:1);
    for(let y=54;y<414;y+=step) for(let x=48;x<409;x+=step) {
      sample(x+rand()*step,y+rand()*step,step,detail);
    }
  }
  if(!blooms.length) throw new Error('Portrait flower sampling produced no blooms.');
  return blooms;
}

function drawPortrait(batch,blooms,t,time,w,h,px,py,beat) {
  if(t<7.08) return;
  const unit=min(w*.923,h*(h<540?.655:.717));
  const ease=smooth(8.3,12.9,t);
  const size=unit*(.81+.19*ease);
  const yCenter=h*mix(.51,.389+.047*(1-smooth(.54,.76,w/h)),smooth(9.1,12.7,t));
  const eyes=smooth(14.24,14.74,t);
  const turn=.034*sin(time*1.23)+px*.091;
  const nod=.017*cos(time*.83)+py*.062;
  const float=sin(time*1.84)*.007;
  const out=smooth(7.2,8.6,t);
  const radius=max(w,h)*.76;
  const shine=.46*exp(-(((t-11.28)*2.18)**2));
  const aura=smooth(8.02,9.8,t)*(1-smooth(11.16,12.47,t));
  batch.glow(w/2,yCenter,size*1.87,6.6,1,.24,.12,.43*aura);
  batch.glow(w/2,yCenter,size*.97,1.92,1,.47,.15,.37*aura);
  const live=t>11.94;
  for(let j=0;j<blooms.length;j++) {
    const p=blooms[j];
    const flight=live?1:smooth(7.14+p.delay*.95,8.83+p.delay*.62,t);
    if(!flight) continue;
    const settle=live?1:smooth(8.6+p.delay*.95,11.02+p.delay*.88,t);
    const wave=sin(7*p.x+time*2.32-3*p.y);
    const z=.10*(1-p.dist)+.012*wave+p.z*.015;
    let x=w*.5+(p.x*(1+.009*wave)+turn*z*2)*size;
    let y=yCenter+(p.y+float+.005*wave+nod*z*2)*size;
    let a=p.phase+sin(time*1.5+p.phase)*.23;
    let width=p.width*size;
    let id=p.id,depth=3.3-z,alpha=1;
    let r=p.r,g=p.g,b=p.b;
    if(settle<1) {
      // A helical flight with depth spread. Each particle keeps its own
      // target point and settles into its final blossom at a different time.
      const phi=p.az+flight*2.82+(t-7.3)*(.65+p.seed*.63)+settle*2.14;
      const rad=radius*p.radius*(.94+.17*sin(phi*3+p.delay))*(1-.3*smooth(8.25,9.92,t));
      const arcX=w*.5+rad*cos(phi);
      const arcY=h*.5+rad*sin(phi)*.87;
      x=mix(arcX,x,settle);
      y=mix(h*(1.15+p.seed*.19),mix(arcY,y,settle),flight);
      a+=(1-settle)*(2*phi+p.seed*11);
      depth=mix(4.3+3.6*p.z,depth,settle);
      const nearby=pow(p.seed,11);
      width=mix(unit*(.011+nearby*.06)*(.68+out*.46),width,settle);
      alpha=flight*(.5+p.seed*.58);
      alpha=mix(alpha,1,settle);
      const change=smooth(.42,.98,settle);
      if(change<p.seed) id=p.kind;
      const k=.76+.49*p.seed;
      r=mix(k,r,change); g=mix(.84*k,g,change); b=mix(.91*k,b,change);
      if(j%19===0) batch.glow(x,y,width*3.4,depth-.01,1,.36,.26,(1-settle)*alpha*.25);
    }
    if(p.eye && eyes<1) {
      const m=p.eye*(1-eyes);
      const lash=1-smooth(.7,1.88,abs(p.dy));
      const skin=.71+clamp(p.dy/9)*.2+p.seed*.13;
      r=mix(r,skin-.72*lash,m); g=mix(g,skin*.54-.39*lash,m); b=mix(b,skin*.45-.28*lash,m);
    }
    const sh=1+shine+.052*sin(p.phase+time*2.6)+.06*beat;
    batch.add(id,x,y,width,width,a,depth,r*sh,g*sh,b*sh,alpha);
    if(!p.eye && j%81===1 && settle>.8) {
      const blink=pow(max(0,sin(time*2.8+p.az)),17);
      batch.glow(x,y,width*4,2.8,1,.83,.58,blink*.84,STAR);
    }
  }
}
