import {mkdirSync, copyFileSync, existsSync, writeFileSync, readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const tracks = runInNewContext(readFileSync('data.js','utf8') + '\ntracks');
if (tracks.length !== 50 || new Set(tracks.map(t=>t.url)).size !== 50 ||
    tracks.some((t,i)=>t.n !== i+1 || !t.title || !/^https:\/\/suno\.com\/song\/[a-f0-9-]{36}$/.test(t.url)))
  throw Error('Invalid song catalog');

for (const track of tracks) {
  if ('pdfPage' in track && (!Number.isSafeInteger(track.pdfPage) || track.pdfPage < 1))
    throw Error('Invalid PDF page for track ' + track.n);
}

mkdirSync('dist/audio',{recursive:true});
mkdirSync('dist/pages',{recursive:true});
const files = ['_headers','royal.css','index.html','poem.js','app.js','data.js','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','audio.mp3','Alnashar_Books_Updated_Audio.mp4'];
const optional = ['diwan.pdf','audio/101.mp3','audio/102.mp3',
  ...tracks.flatMap(t=>['audio/'+t.n+'.mp3','pages/'+(t.n+6)+'.jpg'])];
const available = optional.filter(path=>existsSync(path));
for (const path of [...files,...available]) copyFileSync(path,'dist/'+path);
writeFileSync('dist/assets.js','window.available = '+JSON.stringify(available)+';\n');
console.log('50 songs verified. Missing local originals:',optional.filter(p=>!available.includes(p)).join(' '));
