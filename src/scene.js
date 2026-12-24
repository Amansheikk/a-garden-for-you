// The camera looks down onto an XZ meadow. Projecting in world space keeps the
// pointed heart legible overhead and gives the ground pass real parallax.
const beats=[1.51,1.85,6.88,7.18,7.41,7.73,8.41,9.3,9.99,10.6,12.07,14.93,15.24,16.06,16.92,17.11];
function pulse(t) {
  let v=0;
  for(const b of beats) if(t>=b-.09&&t<b+.66) v=max(v,smooth(b-.09,b,t)*exp(-max(0,t-b)*5.8));
  return v;
}

function cameraTrack(t,high) {
  // Seconds, orbit, radius, elevation and downward angle.
  const track=[
    [0,0,0,high,Math.PI/2],
    [.58,-.12,.5,high*.78,1.525],
    [1.57,-.84,2.8,5.12,1.07],
    [2.5,-1.95,6.76,2.65,.66],
    [3.48,-2.97,6.67,1.21,.24],
    [4.4,-4.09,4.13,.98,.132],
    [5.3,-5.10,2.48,1.02,.134],
    [6.2,-5.98,4.82,1.22,.064],
    [6.94,-6.25,6.8,1.38,-.13],
    [7.54,-tau,8.72,1.78,-.37],
    [8.6,-tau,9.7,2.96,-.422],
    [11.65,-tau,10.39,3.8,-.32],
    [14.4,-tau,10.5,4.1,-.31],
    [18,-tau,10.5,4.1,-.31]
  ];
  let i=0;
  while(i<track.length-2&&track[i+1][0]<t) i++;
  const a=track[i],b=track[i+1], span=b[0]-a[0], k=clamp((t-a[0])/span);
  function slope(n,j) {
    if(n<=0||n>=track.length-1) return 0;
    const l=track[n-1],p=track[n],r=track[n+1];
    const left=(p[j]-l[j])/(p[0]-l[0]),right=(r[j]-p[j])/(r[0]-p[0]);
    return left*right<=0?0:2*left*right/(left+right);
  }
  return [1,2,3,4].map(j=>mix(a[j],b[j],k*k*(3-2*k))+span*k*(1-k)*((1-k)*slope(i,j)-k*slope(i+1,j)));
}

function makeCamera(t,w,h,time,px,py,reduced) {
  const f=min(h*.98,w*1.31);
  const width=min(w*.824,h*(h<540?.655:.713));
  const [angle,r,Y,pitch]=cameraTrack(t,.7+f*10/width);
  const a=angle+.009*sin(time*.74)*(reduced?0:1);
  const sa=sin(a),ca=cos(a),sp=sin(pitch),cp=cos(pitch);
  const horizon=mix(.381+.043*(1-smooth(.54,.76,w/h)),.5,smooth(0,1.48,t))*h;
  const ox=w*.5+px*min(w,h)*.013,oy=horizon+py*min(w,h)*.009;
  return {f,ox,oy,sa,ca,r,Y,cp,sp,angle, pitch,width,
    horizon:cp<.01?2*h:oy-f*sp/cp,
    point(x,y,z) {
      const q=sa*x+ca*z-r, depth=(Y-y)*sp-q*cp;
      if(depth<.29) return null;
      const s=f/depth;
      return {x:ox+(x*ca-z*sa)*s,y:oy+((Y-y)*cp+q*sp)*s,z:depth,s};
    }
  };
}

function outline() {
  const half=[];
  // Two cubic arcs. Equal spacing along the contour keeps the daisies from
  // piling up at the dip or at the very tip.
  function curve(a,b,c,d) {
    for(let j=0;j<300;j++) {
      const t=j/300,v=1-t;
      half.push([0,1].map(i=>v*v*v*a[i]+3*t*v*v*b[i]+3*t*t*v*c[i]+t*t*t*d[i]));
    }
  }
  curve([0,-2.58],[2.02,-5.9],[5.13,-4.27],[5,-1.46]);
  curve([5,-1.46],[4.92,.80],[1.54,2.22],[0,4.54]);
  const path=half.concat([[0,4.54]],half.slice().reverse().map(p=>[-p[0],p[1]]));
  let total=0;
  for(let i=0;i<path.length;i++) {
    const [x,z]=path[i];
    if(i) total+=Math.hypot(x-path[i-1][0],z-path[i-1][1]);
    path[i][2]=total;
  }
  let i=0;
  const rim=[];
  for(let n=0;n<124;n++) {
    while(path[i][2]<total*n/124) i++;
    rim.push(path[i]);
  }
  return rim;
}

function makeMeadow() {
  const rand=randomGenerator(373095),flowers=[],rim=outline();
  const varieties=[2,2,2,3,4,4,5,6,6,7,7,8,8,9,10,11];
  function add(x,z,kind,size,band,high) {
    flowers.push({x,z,kind,width:size,band,high,seed:rand(),phi:rand()*tau,tilt:(rand()-.5)*.67,spin:rand()*tau});
  }
  function isInside(x,z) {
    let inside=false;
    for(let i=0,j=rim.length-1;i<rim.length;j=i++){
      const a=rim[j],b=rim[i];
      if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
    }
    return inside;
  }
  for(let n=0;n<rim.length;n++) {
    const [x,z]=rim[n];
    add(x,z,n%7===0?1:0,.44+rand()*.18,1,.69+rand()*.1);
    for(let j=0;j<5;j++) {
      const a=rand()*tau,r=.14+rand()*.193;
      add(x+cos(a)*r,z+sin(a)*r,j===0?11:rand()<.65?0:1,.117+rand()*.211,1,.58+rand()*.16);
    }
  }
  for(let z=-4.5;z<4.6;z+=.257) for(let x=-5;x<5;x+=.257) {
    const X=x+rand()*.232,Z=z+rand()*.232;
    if(!isInside(X,Z)||rand()<.12) continue;
    const kind=varieties[floor(rand()*varieties.length)];
    add(X,Z,kind,.222+rand()**1.36*.314,0,.35+rand()*.285);
  }
  for(let j=0;j<4980;j++) {
    const a=rand()*tau,rad=4+pow(rand(),1.53)*23;
    const x=cos(a)*rad,z=sin(a)*rad;
    if(rad<5.7 && isInside(x,z)) continue;
    if(rad<6.15 && rim.some(p=>(x-p[0])**2+(z-p[1])**2<.49)) continue;
    const kind=varieties[floor(rand()*varieties.length)];
    const width=.157+rand()**1.38*.318;
    add(x,z,kind,width,-1,.29+rand()*.28);
    if(rand()<.32) add(x+rand()*.46,z+rand()*.39,kind,.16+rand()*.20,-1,.26+rand()*.18);
  }
  return flowers;
}

function drawMeadow(batch,flowers,cam,t,time,w,h,beat) {
  const {sp,cp,sa,ca,f,ox,oy,Y,r}=cam;
  const lift=smooth(7.1,9.13,t);
  const day=1-smooth(7.3,9.35,t);
  const skim=smooth(1.3,3.72,t)*(1-smooth(6.5,8,t));
  const far=smooth(8.45,11.4,t);
  for(let n=0;n<flowers.length;n++) {
    const p=flowers[n],{x,z,seed,phi,band}=p;
    const horiz=sa*x+ca*z-r;
    const height=p.high+.03*sin(time*1.95+phi)+.036*beat;
    const depth=(Y-height)*sp-horiz*cp;
    if(depth<.48) continue;
    const s=f/depth, sw=p.width*s;
    const sx=ox+(ca*x-sa*z)*s;
    if(sx> w+sw*1.9 || sx< -sw*1.9) continue;
    const sy=oy+((Y-height)*cp+horiz*sp)*s;
    if(sy>h+sw||sy< -sw*2) continue;
    const depthKey=13+depth;
    const near=smooth(.48,.94,depth);
    const distance=(1-smooth(7.5,30,depth)*skim*.76);
    const alpha=near*distance*(1-far*.57)*(1-lift*(band>=0?.86:.23));
    if(alpha<.015) continue;
    const spark=sin(phi*37+time*(2.18+1.96*seed)+1.3*sin(time*2+phi));
    const twinkle=.43+.57*smooth(-.52,.88,spark);
    const shimmer=.1*sin(2.2*x+1.4*z-time*4)+.12*beat;
    const value=band===1?.92+.155*twinkle+shimmer*.45:
      (band===0?.26+twinkle*.84+shimmer:.106+twinkle*(.45+.35*skim)+shimmer*.63);
    const y=sy, xx=sx+sin(phi+time*1.6)*min(10,.014*s);
    const az=p.kind===5||p.kind===7||p.kind===3?p.tilt:p.spin;
    const projectH=sw*(.91+.09*sp+.07*sin(phi));
    if(seed<.58&&sw>4&&day>.02&&(band<=0||skim>.1)) {
      const leaf=sw*2.87;
      const ground=oy+((Y-.15)*cp+horiz*sp)*f/(depth+(height-.15)*sp);
      if(sp>.44) batch.add(LEAF,sx,ground,leaf,leaf*sp,phi,depthKey+.74,.32,.41,.44,alpha*day*.8);
      if(skim>.01) {
        const grass=height*s*1.04;
        batch.add(GRASS,sx,ground-grass*.17,grass*1.74,grass,0,depthKey+.12,.31,.59,.46,alpha*skim);
      }
    }
    if(skim>.03 && sw>8 && (band!==1 || sw>42)) {
      const base=oy+(Y*cp+horiz*sp)*f/(depth+height*sp);
      batch.add(STEM,xx,(base+y)/2,s*.39,base-y,0,depthKey+.009,.48,.58,.54,alpha*skim);
    }
    const bloom=band===1?.98:1;
    batch.add(p.kind,xx,y,sw,projectH,az+.05*sin(time+phi),depthKey,
      value*1.035,value*bloom,value*(band===1?.91:1.065),alpha);
    if((band===1&&sw>5)||(band<1&&spark>.36&&sw>6)) {
      const hot=band===1, blue=p.kind===4||p.kind===6;
      const strength=hot?.081+skim*.006:(spark-.36)*.34;
      batch.glow(xx,y,sw*(hot?2.3:2.04),depthKey-.26,
        blue?.41:1,hot?.75:blue?.41:.24,hot?.52:blue?1:.32,alpha*strength);
    }
    if(sw>6&&seed>.82&&spark>.6) {
      batch.glow(xx+sw*.19,y-sw*.19,min(86,sw*1.2),depthKey-.34,1,.84,.60,alpha*(spark-.6)*2.7,STAR);
    }
  }
}

function makeLife() {
  const rand=randomGenerator(9128);
  return Array.from({length:1600},(_,i)=>({
    x:rand(),y:rand(),z:rand(),p:rand()*tau,a:rand()*tau,s:rand(),v:rand(),kind:12+floor(rand()*4)
  }));
}

function surroundings(batch,life,cam,t,time,w,h) {
  const horizon=cam.horizon, night=smooth(2.4,3.44,t), clear=smooth(8.6,11.6,t);
  const sky=$('#sky');
  if(night>0) {
    const line=100*clamp(horizon/h)+clear*49;
    sky.style.background='linear-gradient(180deg,#030418 0%,#090a29 '+line*.74+'%,#322042 '+(line-.2)+'%,#060f12 '+(line+1)+'%,#030814 100%)';
  } else sky.style.background='';
  const unit=min(w,h);
  if(night>0) {
    for(let i=0;i<life.length;i++){
      const p=life[i];
      const x=(p.x*w+cam.angle*cam.f+8*w)%w;
      const y=horizon+clear*h*.26-p.y*h*1.4;
      if(y<0||y>h) continue;
      const dim=.5+sin(time*p.v*2.8+p.p)*.34;
      const size=(.85+p.z**5*2.42)*max(1,unit/700);
      batch.glow(x,y,size,76,1,.92,.86,dim*night,DOT);
      if(p.z>.95) batch.glow(x,y,size*5,75,1,.82,.61,dim*.83*night,STAR);
    }
    const moon=night*(1-smooth(8.25,10.5,t));
    const mx=.795*w+cam.f*(cam.angle+tau)*.54,my=horizon-cam.f*.522;
    const diameter=unit*.106;
    batch.glow(mx,my,diameter*7.2,73,.6,.58,1,moon*.35);
    batch.glow(mx,my,diameter*2.8,72,.87,.9,1,moon*.58);
    batch.add(MOON,mx,my,diameter,diameter,0,71,1,.97,.93,moon);
    batch.glow(mx,my,diameter*1.94,70,1,.89,.8,moon*.42);
    batch.add(HAZE,w/2,horizon,w*1.9,h*.41,0,68,.95,.23,.45,night*.16*(1-clear));
    batch.add(HAZE,w/2,h*.42,w*1.12,h*1.06,0,67,.29,.127,.56,clear*.19);
  }
  // Two depths of drifting fireflies, with a few bright four-point sparks.
  for(let j=0;j<310;j++) {
    const p=life[j], z=p.z, scale=min(w,h)*.0016;
    const x=p.x*w+sin(time*.51+p.p)*unit*.019;
    const y=((p.y+2-time*.006*(1+p.z))%1)*h+sin(time*.72+p.a)*unit*.014;
    const light=(.23+.77*(.5+.5*sin(time*(1.21+p.s)+p.p))**3);
    const strength=light*(1-clear*.56);
    const size=(3+14*z*z)*max(.82,scale);
    const key=j<180?1.36:11;
    batch.glow(x,y,size,key,1,.78,.38,strength,j%8===0?STAR:SPARK);
    if(z>.68) batch.glow(x,y,size*2.8,key,1,.46,.09,strength*.18);
  }
}

function drawWings(batch,life,cam,t,time,w,h,beat) {
  const rise=smooth(6.85,8.57,t), end=smooth(9.0,11.9,t), unit=min(w,h);
  const swarm=smooth(6.96,7.8,t)*(1-smooth(8.27,10.49,t));
  const num=swarm>0?(batch.gl?life.length:690):102;
  for(let j=0;j<num;j++) {
    const p=life[j],a=p.a+time*(.15+.27*p.s);
    let x,y,size,key,angle,alpha=1,id=p.kind;
    if(j>=102) {
      const theta=p.p+time*(.66+.57*p.s),rad=p.z**.53;
      x=.50*w+w*.79*rad*cos(theta);
      y=mix(1.15*h,h*.5+rad*h*.68*sin(theta),smooth(6.85+p.v*.4,7.77+p.v*.46,t));
      key=4+p.s*6; size=unit*(.012+.041*p.v**5);
      angle=theta+1.14; alpha=swarm*.88; id=p.z<.86?12:id;
    } else {
      const radius=1.1+p.z*6.4;
      const p3=cam.point(cos(a)*radius,1.36+.74*p.y+.24*sin(time*1.87+p.p),sin(a)*radius);
      const theta=p.a+time*(.18+p.v*.16),perimeter=min(.42*w,.354*h);
      const targetX=w/2+cos(theta)*(perimeter*(1.08+p.s*.61));
      const targetY=h*.404+sin(theta)*perimeter*(.94+p.z*.38);
      const near=p3&&p3.z>.47;
      const lift=smooth(6.87+p.y*.9,8.37+p.y*.87,t);
      if(!near&&lift===0) continue;
      const opening=1-smooth(.12,1.64,t);
      const hero=j<9;
      const startSize=hero?cam.width*(.084+.05*p.x):(.255+p.v*.195)*(p3?.s||15);
      const startAngle=j*tau/9+.32*sin(time*.39+j);
      const startX=hero?w/2+cam.width*(w/h<.75?.486:.68)*cos(startAngle):p3?.x;
      const startY=hero?cam.oy+cam.width*(w/h<.75?.563:.407)*sin(startAngle):p3?.y;
      x=mix(mix(p3?.x??targetX,startX??targetX,opening),targetX,lift);
      y=mix(mix(p3?.y??h,startY??h,opening),targetY,lift)+sin(time*2+p.p)*6;
      size=mix(mix((p3?.s||15)*(.26+p.v*.235),startSize,opening),unit*(.022+.055*p.y**2),lift);
      angle=sin(a*3.6)*.82+.25*sin(time*2.37+p.p);
      key=mix(hero&&opening>.55?3:13+(p3?.z||1),j%2?1.21:5.2,lift);
      alpha=mix(near?smooth(.49,1.77,p3.z):0,j<49?1:0,lift);
      if(!hero&&j>42) alpha*=1-opening*.78;
      if(j%9!==0&&rise>p.s) id=12;
      if(j%9===0&&end>.2) id=15;
      if(lift>.4) alpha*=1-swarm*.4;
      // Keep the closing line legible as butterflies pass below the portrait.
      const beneath=1-smooth(.135,.255,abs(x-w/2)/min(w*1.85,h));
      alpha*=1-end*beneath*smooth(.60,.70,y/h);
    }
    if(alpha<.01||x<-size||x>w+size||y<-size||y>h+size) continue;
    const phase=time*(9.3+5*p.v)+p.p;
    const flap=.5+.5*sin(phase);
    const width=size*(.32+.69*flap), fold=-(1-flap)*.41;
    const intensity=1.19+.17*beat+.12*sin(p.a+time*4);
    batch.glow(x,y,size*1.68,key+.03,id===13?.24:1,id===15?.77:.31,id===12?.47:1,alpha*.36);
    batch.add(id,x,y,width,size,angle,key,intensity,intensity,intensity,alpha,fold);
    batch.glow(x,y,size*.72,key-.03,1,.75,.48,alpha*.55,SPARK);
    if(j<32) batch.glow(x+cos(angle)*width*.31,y+sin(angle)*width*.31-size*.26,size*.72,key-.03,1,.85,.66,alpha*flap,STAR);
  }
}
