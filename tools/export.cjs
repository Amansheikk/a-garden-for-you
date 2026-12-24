// Optional personal video export. Uses only the song already in assets/.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
process.chdir(path.resolve(__dirname,'..'));

async function exportMovie(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
  let ffmpeg;
  try{
    const page=await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
    page.on('pageerror',err=>console.error(err.message.slice(0,256)));
    // Use the same scene and coordinates as the page. Drive it one frame
    // at a time so the output is independent of browser rendering speed.
    const source=fs.readFileSync('index.html','utf8')
      .replaceAll('requestAnimationFrame(tick);','')
      .replace('init().catch',`
        window.frameAt=(t)=>{
          time=t;
          const fade=smooth(15.57,16.59,t);
          changeMode('ending');
          const text=$('#dedication');
          text.style.opacity=fade;
          text.style.transform='translateY('+((1-fade)*22)+'px)';
          draw(t);
        };
        init().catch`);
    await page.setContent(source);
    await page.addStyleTag({content:`
      *{transition:none!important; animation:none!important}
      #transport,#start{display:none!important}
      #dedication{bottom:13%}
      #shade:after{opacity:.28}
      h1{font-size:6.78vw!important}
    `});
    await page.waitForSelector('body[data-mode=ready]');
    await page.evaluate(()=>document.fonts.ready);
    ffmpeg=spawn(process.env.FFMPEG_PATH||'ffmpeg',[
      '-loglevel','error','-n','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-',
      '-i','assets/music.m4a','-map','0:v:0','-map','1:a:0',
      '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
      '-c:v','libx264','-preset','medium','-crf','21','-maxrate','15000k','-bufsize','24000k',
      '-g','60','-colorspace','bt709','-color_primaries','bt709',
      '-color_trc','bt709','-c:a','copy','-movflags','+faststart','A Garden for You.mp4'
    ],{stdio:['pipe','ignore','inherit'],windowsHide:true});
    const result=once(ffmpeg,'exit');
    ffmpeg.stdin.on('error',e=>console.error(e.message));
    for(let n=0;n<540;n++){
      if(ffmpeg.exitCode!==null) throw new Error('Encoder stopped.');
      await page.evaluate(t=>window.frameAt(t),n/30);
      const data=await page.screenshot({type:'jpeg',quality:97});
      if(!ffmpeg.stdin.write(data)) await once(ffmpeg.stdin,'drain');
      if(n%60===0) console.log(n,'/ 540 frames');
    }
    ffmpeg.stdin.end();
    const [status]=await result;
    if(status!==0) throw new Error('Encoder exited with code '+status);
    console.log('Export complete');
  } finally {
    if(ffmpeg&&ffmpeg.exitCode===null) ffmpeg.kill();
    await browser.close();
  }
}
exportMovie().catch(e=>{console.error(e);process.exitCode=1;});
