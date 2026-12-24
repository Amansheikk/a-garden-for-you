// The corner watermark is drawn once and fades in on the audio clock.
const watermark=$('#watermark');
const lettering=[
  [1.15,`M100 26 C88 32 69 84 47 119 C39 132 30 135 30 128`],
  [1.02,`M23 78 C-3 56 61 18 112 16
    C178 13 153 64 79 73 C66 75 71 67 83 72
    C107 83 99 139 157 120`],
  [1,`M102 97 C116 90 128 72 133 70
    C128 79 108 114 126 109 C139 106 160 75 165 67
    C155 82 141 117 164 101
    C189 84 243 12 221 19 C208 23 190 68 175 105
    C187 84 207 58 220 65 C228 71 210 84 194 84
    C215 81 200 110 223 99
    C237 92 253 66 264 56
    C250 65 272 86 251 98 C234 107 222 94 239 92
    C256 91 262 109 290 73
    C307 53 326 57 318 68
    C310 46 269 100 290 97 C300 96 318 70 324 58
    C314 75 302 107 325 88
    C338 77 347 59 353 56
    L334 94 C345 76 369 48 380 56
    C392 65 355 101 385 86
    C397 79 399 63 417 55 C430 49 438 55 433 63
    C425 40 385 93 405 91 C418 89 434 62 440 51
    C428 72 414 125 504 44`],
  [.79,`M74 145 C171 113 359 99 447 114 C460 116 453 121 430 121`],
  [.81,`M467 126 C465 115 448 103 456 96
    C461 91 469 96 470 105 C484 74 505 94 481 111
    C475 115 469 121 467 126`]
];

function paintWatermark(){
  const c=watermark.getContext('2d');
  const ink=c.createLinearGradient(0,20,12,146);
  ink.addColorStop(0,'#ffd493'); ink.addColorStop(.40,'#fff5ce');
  ink.addColorStop(.74,'#ffc090'); ink.addColorStop(1,'#ff90a1');
  c.lineCap='round';
  c.strokeStyle=ink;
  for(const [weight,path] of lettering){
    // Sample once at even distances. Wider downstrokes keep the small script legible.
    const curve=document.createElementNS('http://www.w3.org/2000/svg','path');
    curve.setAttribute('d',path);
    const length=curve.getTotalLength(), count=Math.ceil(length/1.25);
    const points=[];
    for(let n=0;n<=count;n++){
      const distance=length*n/count;
      const {x,y}=curve.getPointAtLength(distance);
      const from=curve.getPointAtLength(max(0,distance-3));
      const to=curve.getPointAtLength(min(length,distance+3));
      const pressure=clamp((to.y-from.y)/6);
      const taper=.35+.65*smooth(0,10,min(distance,length-distance));
      points.push({x,y,ink:(3.15+4.75*pressure)*weight*taper});
    }
    for(let k=1;k<points.length;k++){
      const p=points[k-1], q=points[k];
      c.lineWidth=q.ink+2;
      c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(q.x,q.y); c.stroke();
    }
  }
}
paintWatermark();
let lastOpacity=0;
function updateWatermark(t){
  if(!watermark||!Number.isFinite(t)) return;
  const opacity=.4*smooth(15.53,16.53,t);
  if(opacity===lastOpacity) return;
  watermark.hidden=!opacity;
  watermark.style.opacity=opacity;
  lastOpacity=opacity;
}
