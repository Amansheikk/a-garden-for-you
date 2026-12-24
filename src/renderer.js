// All distances handed to the renderer are in CSS pixels. A single texture
// atlas lets even the small flowers in the portrait share one instanced draw.
const $ = s => document.querySelector(s);
const tau = Math.PI * 2, {sin,cos,sqrt,abs,min,max,floor,pow,exp} = Math;
const clamp = x => min(1,max(0,x));
const mix = (a,b,t) => a+(b-a)*t;
function smooth(a,b,t) { const q=clamp((t-a)/(b-a)); return q*q*(3-2*q); }
function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed/4294967296;
  };
}
const LEAF=28, GRASS=29, STEM=30, HAZE=31, SPARK=32, STAR=33, MOON=34, DOT=35;
const cell=256, tile=248;
function validateAtlas(atlas) {
  if(!atlas||!atlas.width||!atlas.height) return {ok:false,emptyCells:['atlas']};
  const c=atlas.getContext('2d');
  if(!c) return {ok:false,emptyCells:['context']};
  const emptyCells=[];
  // Checking pixels via getImageData also flushes queued 2D canvas raster work before WebGL upload.
  const span=244, half=span/2, step=4;
  for(let i=0;i<=DOT;i++) {
    const x=cell*(i%8+.5)-half, y=cell*(floor(i/8)+.5)-half;
    const data=c.getImageData(x,y,span,span).data;
    let visible=0;
    for(let py=0;py<span;py+=step) {
      for(let px=0;px<span;px+=step) {
        const k=(py*span+px)*4;
        if(data[k+3]>8 && (data[k]+data[k+1]+data[k+2])>8) {
          visible++;
          if(visible>=4) break;
        }
      }
      if(visible>=4) break;
    }
    if(visible<4) emptyCells.push(i);
  }
  return {ok:emptyCells.length===0,emptyCells};
}
function gardenAtlas(image) {
  if(!image||!image.naturalWidth||!image.naturalHeight) throw new Error('Garden artwork has invalid dimensions.');
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=8*cell;
  const c=atlas.getContext('2d'), rand=randomGenerator(8312);
  if(!c) throw new Error('Could not create 2D atlas context.');
  function select(i) { c.setTransform(1,0,0,1,cell*(i%8+.5),cell*(floor(i/8)+.5)); }
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='high';
  const sx=image.naturalWidth/4,sy=image.naturalHeight/4;
  for(let i=0;i<16;i++) {
    select(i);
    c.drawImage(image,sx*(i%4)+1,sy*floor(i/4)+1,sx-2,sy-2,-122,-122,244,244);
    if(i>=12) continue;
    select(i+16);
    c.filter='grayscale(100%) brightness(130%)';
    c.drawImage(image,sx*(i%4)+1,sy*floor(i/4)+1,sx-2,sy-2,-122,-122,244,244);
    c.filter='none';
  }
  function leaf(x,y,w,h,a,tint) {
    c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
    const g=c.createLinearGradient(-1,0,1,-.2);
    g.addColorStop(0,'#0c1915'); g.addColorStop(.46,tint);
    g.addColorStop(.51,'#94ae60'); g.addColorStop(.55,'#153428'); g.addColorStop(1,tint);
    c.fillStyle=g; c.beginPath(); c.moveTo(0,0);
    c.bezierCurveTo(-1.2,-.26,-.82,-.68,.07,-1);
    c.bezierCurveTo(.88,-.62,1.16,-.28,0,0); c.fill(); c.restore();
  }
  select(LEAF);
  for(let j=0;j<17;j++) leaf(0,0,13+rand()*11,121-j*4,2.4*j+rand()*.6,j%2?'#3c754a':'#2a6753');
  select(GRASS);
  for(let j=0;j<75;j++) {
    const x=(rand()-.5)*188, h=50+rand()*197, dx=(rand()-.5)*48;
    const g=c.createLinearGradient(0,124,0,124-h);
    g.addColorStop(0,'#000807'); g.addColorStop(1,j%3?'#226147':'#73965a');
    c.fillStyle=g; c.beginPath(); c.moveTo(x-5,124); c.quadraticCurveTo(x,116-h*.75,x+dx,124-h);
    c.quadraticCurveTo(x+3,120-h*.65,x+4,124); c.fill();
  }
  select(STEM);
  c.strokeStyle='#537945'; c.lineWidth=6; c.beginPath(); c.moveTo(0,124); c.bezierCurveTo(-18,25,10,-62,0,-124); c.stroke();
  leaf(0,60,27,115,-.85,'#377b43'); leaf(-4,83,21,98,.86,'#4f884a'); leaf(0,-30,17,70,.53,'#417c46');
  function radial(i,stops) {
    select(i);
    const g=c.createRadialGradient(0,0,0,0,0,123);
    for(const [pos,alpha] of stops) g.addColorStop(pos,'rgba(255,255,255,'+alpha+')');
    c.fillStyle=g; c.fillRect(-123,-123,246,246);
  }
  radial(HAZE,[[0,1],[.17,.8],[.38,.43],[.67,.105],[1,0]]);
  radial(SPARK,[[0,1],[.096,1],[.15,.76],[.21,.38],[.36,.15],[.64,.055],[1,0]]);
  radial(STAR,[[0,1],[.06,1],[.12,.53],[.23,.17],[.49,.056],[1,0]]);
  c.fillStyle='#fff';
  for(let j=0;j<4;j++){
    c.beginPath(); c.moveTo(0,0); c.lineTo(-9,-8); c.quadraticCurveTo(-2,-14,0,-121);
    c.quadraticCurveTo(3,-14,9,-8); c.fill(); c.rotate(tau/4);
  }
  radial(MOON,[[0,1],[.90,.99],[.95,.96],[1,0]]);
  radial(DOT,[[0,1],[.48,1],[.74,.6],[1,0]]);
  c.setTransform(1,0,0,1,0,0);
  c.filter='none';
  const check=validateAtlas(atlas);
  if(!check.ok) throw new Error('Atlas validation failed for cells: '+check.emptyCells.join(','));
  return atlas;
}

const vertexSource=`#version 300 es
precision highp float;
in vec4 rect;
in vec4 props;
in vec4 tint;
uniform vec2 resolution;
out vec2 uv;
out vec4 color;
flat out float light;
const vec2 corners[6]=vec2[6](vec2(0,-1),vec2(1,-1),vec2(1,1),vec2(0,-1),vec2(1,1),vec2(0,1));
void main(){
  vec2 p=corners[gl_VertexID%6];
  if(gl_VertexID>=6) p.x=-p.x;
  vec2 pos=p*rect.zw;
  // Hinged wings meet along the butterfly body.
  pos.y+=abs(p.x)*tint.w*rect.w;
  vec2 pixel=rect.xy+.5*mat2(props.x,props.y,-props.y,props.x)*pos;
  gl_Position=vec4(pixel/resolution*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  float id=props.z;
  uv=(vec2(mod(id,8.),floor(id/8.))+.5+p*.484375)/8.;
  color=vec4(tint.rgb,props.w);
  light=(id>=31. && id<34.)?1.:0.;
}`;
const fragmentSource=`#version 300 es
precision highp float;
uniform sampler2D atlas;
in vec2 uv;
in vec4 color;
flat in float light;
out vec4 result;
void main(){
  vec4 tex=texture(atlas,uv);
  result=vec4(tex.rgb*color.rgb,tex.a*(1.-light))*color.a;
}`;

class Batch {
  constructor(canvas,atlas,options={}) {
    this.canvas=canvas; this.atlas=atlas;
    this.maxCount=64000;
    this.data=new Float32Array(this.maxCount*12); this.ordered=new Float32Array(this.maxCount*12);
    this.head=new Int32Array(8192); this.next=new Int32Array(this.maxCount);
    this.w=0; this.h=0; this.dpr=1; this.count=0;
    this.gl=null; this.ctx=null; this.cache=null;
    this.program=null; this.buffer=null; this.texture=null; this.vao=null; this.resolution=null;
    if(!options.forceCanvas) {
      const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,depth:false,premultipliedAlpha:true,powerPreference:'high-performance'});
      if(gl&&!gl.isContextLost()) {
        this.gl=gl;
        this.initGL();
        return;
      }
    }
    this.initCanvas();
  }
  disposeGL() {
    const g=this.gl;
    if(!g||g.isContextLost()) {
      this.program=null; this.buffer=null; this.texture=null; this.vao=null; this.resolution=null;
      return;
    }
    if(this.vao) g.deleteVertexArray(this.vao);
    if(this.texture) g.deleteTexture(this.texture);
    if(this.buffer) g.deleteBuffer(this.buffer);
    if(this.program) g.deleteProgram(this.program);
    this.program=null; this.buffer=null; this.texture=null; this.vao=null; this.resolution=null;
  }
  dispose() {
    this.disposeGL();
    if(this.cache) this.cache.clear();
  }
  clearGLErrors(g) {
    for(let i=0;i<16&&g.getError()!==g.NO_ERROR;i++) {}
  }
  verifyGPUTexture(g) {
    const fbo=g.createFramebuffer();
    if(!fbo) return;
    const prevFbo=g.getParameter(g.FRAMEBUFFER_BINDING);
    const prevPack=g.getParameter(g.PACK_ALIGNMENT);
    try {
      g.bindFramebuffer(g.FRAMEBUFFER,fbo);
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.texture,0);
      if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE) return;
      g.pixelStorei(g.PACK_ALIGNMENT,4);
      const probe=new Uint8Array(64*64*4);
      for(const id of [0,12,16,32]) {
        const cx=(id%8)*cell+(cell-64)/2;
        const cy=floor(id/8)*cell+(cell-64)/2;
        g.readPixels(cx,cy,64,64,g.RGBA,g.UNSIGNED_BYTE,probe);
        let visible=0;
        for(let k=0;k<probe.length;k+=4) {
          if(probe[k+3]>8&&(probe[k]+probe[k+1]+probe[k+2])>8) {
            visible++;
            if(visible>=16) break;
          }
        }
        if(visible<16) throw new Error('WebGL atlas upload verification failed for cell '+id+'.');
      }
    } finally {
      g.pixelStorei(g.PACK_ALIGNMENT,prevPack);
      g.bindFramebuffer(g.FRAMEBUFFER,prevFbo);
      g.deleteFramebuffer(fbo);
      this.clearGLErrors(g);
    }
  }
  initGL() {
    const g=this.gl;
    if(!g||g.isContextLost()) throw new Error('WebGL2 context unavailable.');
    this.disposeGL();
    this.clearGLErrors(g);
    const maxTex=g.getParameter(g.MAX_TEXTURE_SIZE);
    if(maxTex&&maxTex<max(this.atlas.width,this.atlas.height)) {
      throw new Error('WebGL MAX_TEXTURE_SIZE too small for garden atlas.');
    }
    const program=g.createProgram();
    if(!program) throw new Error('Could not create WebGL program.');
    const shaders=[];
    try {
      for(const [type,source] of [[g.VERTEX_SHADER,vertexSource],[g.FRAGMENT_SHADER,fragmentSource]]) {
        const shader=g.createShader(type);
        if(!shader) throw new Error('Could not create WebGL shader.');
        shaders.push(shader);
        g.shaderSource(shader,source); g.compileShader(shader);
        if(!g.getShaderParameter(shader,g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(shader)||'Shader compile failed.');
        g.attachShader(program,shader);
      }
      g.linkProgram(program);
      if(!g.getProgramParameter(program,g.LINK_STATUS)) throw Error(g.getProgramInfoLog(program)||'Program link failed.');
    } catch(err) {
      for(const s of shaders) g.deleteShader(s);
      g.deleteProgram(program);
      throw err;
    }
    for(const s of shaders) {
      g.detachShader(program,s);
      g.deleteShader(s);
    }
    this.program=program;
    g.useProgram(program);
    this.resolution=g.getUniformLocation(program,'resolution');
    const atlasLoc=g.getUniformLocation(program,'atlas');
    if(atlasLoc!==null) g.uniform1i(atlasLoc,0);
    this.vao=g.createVertexArray();
    if(this.vao) g.bindVertexArray(this.vao);
    this.buffer=g.createBuffer();
    if(!this.buffer) throw new Error('Could not create WebGL buffer.');
    g.bindBuffer(g.ARRAY_BUFFER,this.buffer);
    g.bufferData(g.ARRAY_BUFFER,this.ordered.byteLength,g.DYNAMIC_DRAW);
    ['rect','props','tint'].forEach((name,i)=>{
      const loc=g.getAttribLocation(program,name);
      if(loc<0) throw new Error('Missing shader attribute: '+name);
      g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc,4,g.FLOAT,false,48,i*16);
      g.vertexAttribDivisor(loc,1);
    });
    this.texture=g.createTexture();
    if(!this.texture) throw new Error('Could not create WebGL texture.');
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D,this.texture);
    g.pixelStorei(g.UNPACK_ALIGNMENT,4);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    const levels=7;
    if(typeof g.texStorage2D==='function') {
      g.texStorage2D(g.TEXTURE_2D,levels,g.RGBA8,this.atlas.width,this.atlas.height);
      g.texSubImage2D(g.TEXTURE_2D,0,0,0,g.RGBA,g.UNSIGNED_BYTE,this.atlas);
    } else {
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.atlas);
    }
    const uploadErr=g.getError();
    if(uploadErr!==g.NO_ERROR) throw new Error('WebGL atlas upload failed (error '+uploadErr+').');
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_BASE_LEVEL,0);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAX_LEVEL,levels-1);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.generateMipmap(g.TEXTURE_2D);
    if(g.getError()===g.NO_ERROR) {
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    } else {
      this.clearGLErrors(g);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAX_LEVEL,0);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    }
    this.verifyGPUTexture(g);
    g.clearColor(0,0,0,0);
    g.enable(g.BLEND); g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
    if(this.canvas.width>0&&this.canvas.height>0) g.viewport(0,0,this.canvas.width,this.canvas.height);
  }
  initCanvas() {
    this.ctx=this.canvas.getContext('2d');
    if(!this.ctx) throw new Error('Canvas 2D context unavailable.');
    // Cache small tinted blossoms and light sprites for devices without WebGL.
    this.cache=new Map();
  }
  resize(w,h,dpr) {
    if(!w||!h||!Number.isFinite(w)||!Number.isFinite(h)||!Number.isFinite(dpr)||dpr<=0) return;
    this.w=w; this.h=h; this.dpr=dpr;
    const cw=max(1,Math.round(w*dpr)), ch=max(1,Math.round(h*dpr));
    if(this.canvas.width!==cw||this.canvas.height!==ch) {
      this.canvas.width=cw; this.canvas.height=ch;
    }
    if(this.gl&&!this.gl.isContextLost()) this.gl.viewport(0,0,cw,ch);
  }
  begin() { this.head.fill(-1); this.count=0; }
  add(id,x,y,w,h,angle,z,r=1,g=1,b=1,a=1,fold=0) {
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(w)||!Number.isFinite(h)||
       !Number.isFinite(angle)||!Number.isFinite(z)||!Number.isFinite(a)||
       !Number.isFinite(r)||!Number.isFinite(g)||!Number.isFinite(b)||!Number.isFinite(fold)) return;
    if(this.count>=this.maxCount) return;
    if(a<.004||max(w,h)<.45||x+w+h<0||x-w-h>this.w||y+w+h<0||y-w-h>this.h) return;
    const n=this.count++, i=n*12, d=this.data;
    d[i]=x; d[i+1]=y; d[i+2]=w; d[i+3]=h;
    d[i+4]=cos(angle); d[i+5]=sin(angle); d[i+6]=id; d[i+7]=a;
    d[i+8]=r; d[i+9]=g; d[i+10]=b; d[i+11]=fold;
    const key=max(0,min(8191,floor(z*100)));
    this.next[n]=this.head[key]; this.head[key]=n;
  }
  glow(x,y,w,z,r,g,b,a,type=HAZE) { this.add(type,x,y,w,w,0,z,r,g,b,a); }
  flush() {
    if(!this.w||!this.h) return;
    const gl=this.gl, d=this.data;
    if(gl&&gl.isContextLost()) return;
    if(!gl) {
      this.ctx.setTransform(1,0,0,1,0,0);
      this.ctx.globalCompositeOperation='source-over';
      this.ctx.globalAlpha=1;
      this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    }
    let i=0;
    for(let j=this.head.length-1;j>=0;j--) {
      for(let k=this.head[j];k>=0;k=this.next[k]) {
        if(gl) {
          for(let m=k*12;m<k*12+12;m++) this.ordered[i++]=d[m];
        } else this.blit(k*12);
      }
    }
    if(!gl) {
      this.ctx.setTransform(1,0,0,1,0,0);
      this.ctx.globalCompositeOperation='source-over';
      this.ctx.globalAlpha=1;
      return;
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    if(this.count===0) return;
    if(this.vao) gl.bindVertexArray(this.vao);
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    gl.uniform2f(this.resolution,this.w,this.h);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,this.ordered,0,i);
    gl.drawArraysInstanced(gl.TRIANGLES,0,12,this.count);
  }
  blit(i) {
    const d=this.data,c=this.ctx,p=this.dpr;
    const id=d[i+6], w=d[i+2], h=d[i+3], l=d[i+4]*p,s=d[i+5]*p;
    const tinted=(id>=16&&id<28)||id>=HAZE;
    c.setTransform(l,s,-s,l,d[i]*p,d[i+1]*p);
    c.globalCompositeOperation=id>=HAZE&&id<=STAR?'lighter':'source-over';
    c.globalAlpha=min(1,d[i+7]*(tinted?1:max(.08,d[i+8])));
    if(tinted) {
      const col=[d[i+8],d[i+9],d[i+10]].map(v=>min(255,Math.round(v*10)*26)).join(',');
      const key=(id<28?id%3:id)+'/'+col;
      let pic=this.cache.get(key);
      if(!pic) {
        if(this.cache.size>4096) this.cache.clear();
        pic=document.createElement('canvas'); pic.width=pic.height=id<28?20:64;
        const t=pic.getContext('2d');
        t.drawImage(this.atlas,id%8*cell+4,floor(id/8)*cell+4,tile,tile,0,0,pic.width,pic.height);
        t.globalCompositeOperation='source-atop';t.fillStyle='rgb('+col+')'; t.fillRect(0,0,pic.width,pic.height);
        this.cache.set(key,pic);
      }
      c.drawImage(pic,-w/2,-h/2,w,h);
    } else c.drawImage(this.atlas,id%8*cell+4,floor(id/8)*cell+4,tile,tile,-w/2,-h/2,w,h);
  }
}
