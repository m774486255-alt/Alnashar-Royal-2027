const names = ['جذور لا تموت','ذاكرة العامرة','نبض الريف','على خطى الوالدين','عهد الوفاء'];
const $ = id => document.getElementById(id);
const files = new Set(window.available);
const player = $('audio');
let album = 0, current = 0, phase = '', installPrompt;
const local = n => 'audio/'+n+'.mp3';
const parts = files.has(local(101)) && files.has(local(102));

if (files.has('diwan.pdf')) {
  document.querySelectorAll('[data-book]').forEach(a=>a.hidden=false);
  $('bookStatus').hidden=true;
}
function enter() {
  $('welcome').hidden=true;
  $('library').hidden=false;
  render();
}
function stopPlayback() {
  $('film').pause();
  $('brand').pause();
  $('embed').replaceChildren();
  $('retry').hidden=true;
  player.pause();
  player.removeAttribute('src');
  player.load();
  player.hidden=true;
  phase='';
}
function home() {
  stopPlayback();
  $('stage').textContent='المشغل الملكي';
  $('songTitle').textContent='اختر أغنية';
  $('parts').hidden=$('source').hidden=$('poem').hidden=$('hint').hidden=true;
  showPoem(null);
  current=0;
  $('library').hidden=true;
  $('welcome').hidden=false;
  window.scrollTo(0,0);
}
names.forEach((name,i)=>{
  const b=document.createElement('button');
  b.textContent='♛ '+name;
  b.onclick=()=>{album=i; $('search').value=''; render()};
  $('albums').append(b);
});
const normalize = s=>s.replace(/[\u064B-\u065Fـ]/g,'').replace(/[أإآ]/g,'ا').trim();
function render() {
  const q=normalize($('search').value);
  $('albumTitle').textContent=q?'نتائج البحث':names[album];
  [...$('albums').children].forEach((b,i)=>b.setAttribute('aria-pressed',!q && album===i));
  $('songs').replaceChildren();
  for (const t of tracks) {
    if (q ? !normalize(t.title).includes(q) : Math.floor((t.n-1)/10)!==album) continue;
    const b=document.createElement('button');
    b.className='song';
    b.textContent=String(t.n).padStart(2,'0')+'  •  '+t.title;
    b.setAttribute('aria-pressed',current===t.n);
    b.onclick=()=>select(t.n);
    $('songs').append(b);
  }
  if (!$('songs').childElementCount) $('songs').textContent='لا توجد نتائج';
}
function online(t) {
  stopPlayback();
  $('parts').hidden=true;
  $('retry').hidden=false;
  if (!navigator.onLine) {
    $('stage').textContent='اتصل بالإنترنت ثم أعد تحميل المشغّل للاستماع عبر Suno.';
    return;
  }
  $('stage').textContent='جارٍ تحميل مشغّل Suno…';
  const frame=document.createElement('iframe');
  frame.onload=()=>{
    if (frame.isConnected)
      $('stage').textContent='اضغط تشغيل للاستماع. إذا بقي العداد عند الصفر، انتظر قليلًا ثم أعد المحاولة أو افتح الأغنية على Suno.';
  };
  frame.title=t.title;
  frame.allow='encrypted-media; fullscreen';
  frame.src=t.url.replace('/song/','/embed/');
  $('embed').append(frame);
}
$('retry').onclick=()=>select(current);
$('brand').onplay=()=>{
  $('film').pause();
  if (!current) return;
  player.pause();
  if ($('embed').childElementCount) {
    $('embed').replaceChildren();
    $('stage').textContent='أعد تحميل المشغّل للعودة إلى الأغنية.';
  }
};
player.onplay=()=>{$('film').pause(); $('brand').pause()};
function playPart(n) {
  phase=n;
  $('stage').textContent=n===101?'المقدمة الرسمية':n===102?'الخاتمة الرسمية':'الأغنية';
  player.hidden=false;
  player.src=local(n);
  player.play().catch(e=>{
    if (phase!==n || e.name==='AbortError') return;
    if (e.name==='NotAllowedError') $('stage').textContent+=' • اضغط تشغيل';
    else if (n===101) playPart(current);
    else if (n===102) $('stage').textContent='انتهت الأغنية وتعذّر تشغيل الخاتمة.';
    else online(tracks[current-1]);
  });
}
function showPoem(track) {
  const {image, pdf} = track ? poemLinks(track, files) : {};
  const link = $('pdfPage');
  link.hidden = !pdf;
  link.removeAttribute('href');
  link.textContent = '';
  if (pdf) {
    link.href = pdf;
    link.textContent = 'اقرأ القصيدة في الديوان • صفحة ' + track.pdfPage;
  }
  $('poem').hidden = $('hint').hidden = !image;
  $('pageLink').removeAttribute('href');
  $('poem').removeAttribute('src');
  if (image) {
    $('poem').src = $('pageLink').href = image;
    $('poem').alt = 'صفحة قصيدة ' + track.title;
  }
  $('pageLabel').textContent = !track || pdf ? '' : image
    ? 'صفحة القصيدة من الديوان • ' + (track.n + 6)
    : files.has('diwan.pdf') ? 'لم يُحدّد رقم القصيدة في الديوان بعد.'
    : 'صفحة القصيدة الأصلية غير متاحة حاليًا.';
}
function select(n) {
  stopPlayback();
  current=n;
  const t=tracks[n-1];
  album=Math.floor((n-1)/10);
  render();
  $('songTitle').textContent=t.title;
  $('source').href=t.url;
  $('source').hidden=false;
  showPoem(t);
  if (files.has(local(n))) {
    $('parts').hidden=!parts;
    playPart(parts && $('identity').checked?101:n);
  } else online(t);
  $('player').scrollIntoView({block:'start'});
}
player.onended=()=>{
  if (phase===101) playPart(current);
  else if (phase===current && parts && $('identity').checked) playPart(102);
  else $('stage').textContent='انتهى التشغيل';
};
function step(d) {
  $('search').value='';
  select(current ? (current-1+d+tracks.length)%tracks.length+1 : d>0?1:tracks.length);
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault(); installPrompt=e});
function installed() {
  $('installHelp').hidden=false;
  $('installHelp').textContent='التطبيق مثبت على هذا الجهاز.';
  installPrompt=null;
}
window.addEventListener('appinstalled',installed);
async function installApp() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return installed();
  const h=$('installHelp');
  h.hidden=false;
  h.textContent='افتح رابط HTTPS في Chrome ثم اختر تثبيت التطبيق من القائمة. على iPhone استخدم مشاركة في Safari ثم إضافة إلى الشاشة الرئيسية.';
  if (!installPrompt) return;
  const promptEvent=installPrompt;
  installPrompt=null;
  try {
    await promptEvent.prompt();
    const choice=await promptEvent.userChoice;
    h.textContent=choice.outcome==='accepted'?'تم قبول طلب التثبيت.':'يمكنك إعادة المحاولة لاحقًا.';
  } catch (error) { console.warn(error) }
}
if ('serviceWorker' in navigator && isSecureContext && location.protocol!=='file:')
  navigator.serviceWorker.register('./sw.js').catch(console.error);

$('film').onplay=()=>{
  $('brand').pause();
  player.pause();
  if ($('embed').childElementCount) {
    $('embed').replaceChildren();
    $('stage').textContent='أعد تحميل المشغّل للعودة إلى الأغنية.';
  }
};
$('cinema').ontoggle=()=>{
  if (!$('cinema').open) $('film').pause();
};
$('install').onclick=installApp;
$('enter').onclick=enter;
$('back').onclick=home;
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>step(1);
$('search').oninput=render;

const openingTime=Date.parse(document.querySelector('time').dateTime);
const digits=new Intl.NumberFormat('ar-YE-u-nu-arab',{minimumIntegerDigits:2});
const fields=$('timer').querySelectorAll('b');
function countdown() {
  const remaining=openingTime-Date.now();
  if (remaining<=0) {
    $('timer').hidden=true;
    $('opening').textContent='مرحباً بكم في الإصدار الملكي ٣٦';
    return;
  }
  const seconds=Math.ceil(remaining/1000);
  const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
  fields.forEach((field,i)=>field.textContent=digits.format(values[i]));
  $('timer').hidden=false;
  setTimeout(countdown,remaining%1000 || 1000);
}
countdown();
