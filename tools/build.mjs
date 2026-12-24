// Bundle into one file so the garden also runs from file:// with no network.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = name => readFileSync(name, 'utf8');
const external = {
  'garden.png': 'image/png',
  'portrait.jpg': 'image/jpeg',
  'lettering.woff2': 'font/woff2',
  'music.m4a': 'audio/mp4',
  'music.mp3': 'audio/mpeg'
};
const lenisCss = read('node_modules/lenis/dist/lenis.css').trim();
const lenisJs = read('node_modules/lenis/dist/lenis.min.js')
  .replace(/\r?\n?\/\/# sourceMappingURL=.*$/m, '')
  .trim();
const scripts = ['renderer','portrait','scene','signature','player'].map(s => read('src/'+s+'.js'));
let html = read('src/page.html')
  .replace('/* CSS */', () => lenisCss + '\n' + read('src/style.css'))
  .replace('/* LENIS */', () => lenisJs)
  .replace('/* JS */', () => scripts.join('\n'))
  .replace('<!-- OFL -->', () => '<!--\n'+read('assets/FONT-LICENSE.txt')+'\n-->');
for (const [name, mime] of Object.entries(external)) {
  const base64 = readFileSync('assets/'+name).toString('base64');
  html = html.replaceAll('@'+name, 'data:'+mime+';base64,'+base64);
}
writeFileSync('index.html', html);
console.log('Built index.html (' + (Buffer.byteLength(html)/1024/1024).toFixed(2) + ' MiB)');
