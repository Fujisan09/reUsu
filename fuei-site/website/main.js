'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const header = $('header');
const menu = $('#menu');
function toggleMenu(open) {
  header.classList.toggle('show', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.onclick = () => {
  toggleMenu(!header.classList.contains('show'));
  if(header.classList.contains('show')) $('nav a').focus({preventScroll:true});
};
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if(e.key==='Escape' && header.classList.contains('show')) {
    toggleMenu(false);
    menu.focus();
  }
});
header.addEventListener('focusout',e=>{
  if(!header.contains(e.relatedTarget)) toggleMenu(false);
});
const sections = all('header nav a').map(link=>[link,$(link.hash)]);
function updateHeader(){
  header.classList.toggle('solid', scrollY>32);
  for (const [link,section] of sections){
    const {top,bottom} = section.getBoundingClientRect();
    if(top<=150 && bottom>150) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
addEventListener('scroll',updateHeader,{passive:true});
updateHeader();
const photos=all('.scenes img');
let current=0;
function step(delta,automatic=false){
  if(!automatic) pauseShow();
  elapsed=0;
  current=(current+delta+photos.length)%photos.length;
  photos.forEach((img,i)=>{
    img.classList.toggle('active',current===i);
    img.setAttribute('aria-hidden',String(i!==current));
  });
  $('#current').textContent='0'+(current+1);
  updateScene();
  if(!automatic)$('#sceneName').textContent=photos[current].alt;
}
$('#prev').onclick=()=>step(-1);
$('#next').onclick=()=>step(1);
let start;
$('.hero').addEventListener('touchstart',e=>{start=e.touches[0]}, {passive:true});
$('.hero').addEventListener('touchend',e=>{
  if(!start||e.target.closest('button,a'))return;
  const end=e.changedTouches[0], dx=end.clientX-start.clientX;
  if(Math.abs(dx)>65 && Math.abs(dx)>Math.abs(end.clientY-start.clientY)*2)step(dx>0?-1:1);
  start=null;
});
function filter(group){
  const prior=rememberImages();
  all('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===group)));
  all('[data-field]').forEach(figure=>{
    figure.hidden=group!=='すべて' && group!==figure.dataset.field;
  });
  all('#projects details').forEach(d=>{
    d.hidden=group!=='すべて' && d.dataset.type!==group;
    d.open=false;
  });
  animateImages(prior);
}
all('.filters button').forEach(b=>b.onclick=()=>filter(b.textContent));
all('[data-group]').forEach(a=>a.onclick=()=>filter(a.dataset.group));
$('nav a[href="#works"]').onclick=()=>filter('すべて');
const dialog=$('dialog'), form=$('form'), result=$('#result'), message=$('#result textarea'), statusLine=$('[role=status]');
$('#open').onclick=()=>dialog.showModal();
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const box=dialog.getBoundingClientRect();
  if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dialog.close();
};
form.onsubmit=e=>{
  e.preventDefault();
  const values=new FormData(form);
  const sender=values.get('sender').trim(), callback=values.get('callback').trim();
  const body=[values.get('kind')+'について相談したく、ご連絡しました。','現場の地域：'+(values.get('area').trim()||'未定'),'希望時期・時間帯：'+(values.get('time').trim()||'応相談'),'ご相談内容：'+(values.get('request').trim()||'詳細は打ち合わせを希望します。'),'','ご対応の可否をお知らせいただけますと幸いです。よろしくお願いいたします。'].join('\n');
  const reply=[sender && '会社名・お名前：'+sender,callback && '折り返し先：'+callback].filter(Boolean);
  message.value=['藤栄工業 ご担当者様','',body,'',...reply].join('\n').trim();
  const date=new Intl.DateTimeFormat('ja-JP',{dateStyle:'long',timeZone:'Asia/Tokyo'}).format(new Date());
  $('#faxData').textContent=['作成日：'+date,'会社名・お名前：'+(sender || '_______________________________'),'折り返し先：'+(callback || '___________________________________'),'',body].join('\n');
  form.hidden=true;
  result.hidden=false;
  statusLine.textContent='';
  $('#copy').focus();
};
$('#copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(message.value);
    statusLine.textContent='相談文をコピーしました。';
  }catch{
    message.focus();message.select();
    statusLine.textContent='選択した文章を端末のコピー機能でコピーしてください。';
  }
};
$('#edit').onclick=()=>{
  form.hidden=false;result.hidden=true;
  $('select').focus();
};
all('.related').forEach(button=>button.onclick=()=>{
  result.hidden=true;
  form.hidden=false;
  $('select').selectedIndex=Number(button.dataset.kind);
  dialog.showModal();
});
const share=$('#share');
if(typeof navigator.share==='function'){
  share.hidden=false;
  share.onclick=async()=>{
    try{ await navigator.share({text:message.value}); }
    catch(error){
      if(error.name!=='AbortError')statusLine.textContent='共有メニューを開けませんでした。相談文をコピーしてご利用ください。';
    }
  };
}

$('#printFax').onclick=()=>{
  document.body.classList.add('printing');
  window.print();
};
addEventListener('afterprint',()=>document.body.classList.remove('printing'));
dialog.addEventListener('close',()=>document.body.classList.remove('printing'));

const viewer=$('#viewer');
viewer.querySelector('button').onclick=()=>viewer.close();
viewer.onclick=e=>{if(e.target===viewer)viewer.close()};

// Opening sequence. Manual interaction keeps the selected photograph in view.
const hero=$('.hero'), playback=$('#playback'), progress=$('.track');
const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
let running=!media?.matches, elapsed=0, heroVisible=true, tick=0, lastFrame=0;
const captions=[['Maintenance','ポンプの分解整備'],['Fabrication','製缶と溶接'],['Plant care','プラントの保全']];
function updateScene(){
 const [en,ja]=captions[current];
 renderTitles();
 $('.sceneInfo small').textContent=en;
 $('.sceneInfo b').textContent=ja;
 progress.style.setProperty('--elapsed',running?0:1);
}
function applyPlayState(){
 playback.setAttribute('aria-label',running?'自動再生を一時停止':'自動再生を開始');
 playback.querySelector('path').setAttribute('d',running?'M8 5v14M16 5v14':'M8 5L19 12 8 19Z');
 hero.classList.toggle('paused',!running);
 if(!running)progress.style.setProperty('--elapsed',1);
 schedule();
}
function pauseShow(){running=false;applyPlayState()}
playback.onclick=()=>{running=!running;applyPlayState()};
media?.addEventListener?.('change',e=>{if(e.matches)pauseShow()});
function loop(now){
 const delta=lastFrame?Math.min(now-lastFrame,100):0;
 if(!delta||delta>=30){
  lastFrame=now;elapsed+=delta;
  if(elapsed>=8800)step(1,true);
  progress.style.setProperty('--elapsed',elapsed/8800);

 }
 tick=requestAnimationFrame(loop);
}
function schedule(){
 if(!window.requestAnimationFrame)return;
 cancelAnimationFrame(tick);lastFrame=0;
 if(running&&heroVisible&&!document.hidden)tick=requestAnimationFrame(loop);

}
document.addEventListener('visibilitychange',schedule);
hero.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible')&&e.target!==playback)pauseShow()});


if(window.IntersectionObserver){
 const tracker=new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;schedule()});
 tracker.observe(hero);
 const reveal=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){e.target.classList.remove('waiting');reveal.unobserve(e.target)}
 },{rootMargin:'0px 0px 50px'});
 all('.title,.cards,.storyText,.exhibit .wrap,.workGallery,.specs,.panorama .wrap,#company>div,#faq>div').forEach(el=>{
  if(el.getBoundingClientRect().top>innerHeight){el.classList.add('rising','waiting');reveal.observe(el)}
 });
}
updateScene();applyPlayState();

// Pump exhibit, with a pair of prerendered images for non-WebGL clients.
const exhibit=$('.exhibit'),range=$('#explode');
const partCopy=[$('#explain').textContent,
 '左端の青いケースが水の通り道です。正面から水を取り込み、羽根車を通った水を上の吐出口へ導きます。',
 '羽根車の右にある小さな部品が軸封部です。回転する軸とケースの隙間から水が漏れるのを抑えます。',
 '右側にある青いモーターが軸を回し、その回転が羽根車に伝わります。外周のひだは熱を逃がすためのものです。'];
all('.parts button').forEach((button,index)=>button.onclick=()=>{
 all('.parts button').forEach(b=>b.setAttribute('aria-pressed',String(button===b)));
 $('#explain').textContent=partCopy[index];
 if(+range.value<100)$('[data-open="100"]').click();
});
function syncDiagram(){
 const open=+range.value;
 all('.stage img').forEach((img,i)=>img.hidden=(i===0?open<50:open>=50));
 all('[data-open]').forEach(b=>{
  const on=open===Number(b.dataset.open);
  b.classList.toggle('on',on);
  b.setAttribute('aria-pressed',String(on));
 });
 range.setAttribute('aria-valuetext',open===100?'分解図':open===0?'組立図':'分解 '+open+'%');
}
let anim;
range.addEventListener('input',e=>{if(e.isTrusted&&anim)cancelAnimationFrame(anim);syncDiagram()});
all('[data-open]').forEach(b=>b.onclick=()=>{
 const target=Number(b.dataset.open),start=+range.value;
 function set(v){range.value=v;range.dispatchEvent(new Event('input'))}
 if(!exhibit.classList.contains('live')||media?.matches){set(target);return}
 cancelAnimationFrame(anim);
 const began=performance.now();
 function tween(t){
  const f=Math.max(0,Math.min(1,(t-began)/800));
  set(start+(target-start)*(1-Math.cos(f*Math.PI))/2);
  if(f<1)anim=requestAnimationFrame(tween);
 }
 anim=requestAnimationFrame(tween);
});
syncDiagram();
function enableModel(){
 if(!window.WebGL2RenderingContext||!window.ResizeObserver)return;
 const script=document.createElement('script');
 const local=document.getElementById('modelCode');
 if(local)script.textContent=local.textContent;else script.src='engine.js';
 document.body.appendChild(script);
}
if(window.IntersectionObserver){
 const loader=new IntersectionObserver(([e])=>{if(e.isIntersecting){loader.disconnect();enableModel()}},{rootMargin:'550px'});
 loader.observe(exhibit);
}else enableModel();

// Photo index, touch and keyboard service panels
all('.contactSheet button').forEach((b,i)=>b.onclick=()=>step(i-current));
function renderTitles(){
 const headlines=[['手をかけて、','また動かす。'],['鉄をつなぎ、','形にする。'],['福山から、','現場を守る。']];
 const title=$('.hero .heroHeadline');
 title.dataset.headline=headlines[current].join('');
 const lines=headlines[current].map(text=>{
  const line=document.createElement('span'),copy=document.createElement('b');
  copy.textContent=text.slice(0,-1);
  const punctuation=document.createElement('i');punctuation.textContent=text.slice(-1);copy.appendChild(punctuation);
  line.appendChild(copy);
  return line;
 });
 title.replaceChildren(...lines);
 hero.dataset.scene=current;
 all('.contactSheet button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)));
}
const serviceCards=all('.service');
const serviceButtons=all('.svcTitle button');
function selectService(idx,focus=false){
 serviceCards.forEach((card,i)=>{
  const active=i===idx;
  card.classList.toggle('picked',active);
  serviceButtons[i].setAttribute('aria-expanded',String(active));
  card.querySelector('.svcDetails').toggleAttribute('inert',!active);
  card.querySelector('.cover').setAttribute('aria-hidden',String(!active));
 });
 if(focus)serviceButtons[idx].focus({preventScroll:true});
}
serviceCards.forEach((card,i)=>{
 card.onclick=e=>{
  if(e.target.closest('a')||card.classList.contains('picked'))return;
  selectService(i);
  if(innerWidth<=920){
    const top=card.getBoundingClientRect().top;
    if(top<0||top>innerHeight*.54)
     card.scrollIntoView({block:'center',behavior:media?.matches?'instant':'smooth'});
  }
 };
 serviceButtons[i].onkeydown=e=>{
  const direction=({ArrowLeft:-1,ArrowRight:1,ArrowDown:1,ArrowUp:-1})[e.key];
  if(!direction)return;
  e.preventDefault();
  const next=(i+direction+serviceCards.length)%serviceCards.length;
  selectService(next,true);
  if(innerWidth<=920)serviceButtons[next].scrollIntoView({block:'center'});
 };
});
selectService(0);
const cinema=$('#cinema'),clip=cinema.querySelector('video');
let resumeHero=false;
all('.movieStart').forEach(b=>b.onclick=()=>{
 resumeHero=running;
 pauseShow();
 selectFormat(false);
 cinema.showModal();
 if(clip.ended)clip.currentTime=0;
 clip.play()?.catch(()=>{ /* Native controls remain available. */ });
});
cinema.addEventListener('close',()=>{
 clip.pause();
 if(resumeHero&&!media?.matches){running=true;applyPlayState()}
 resumeHero=false;
});
cinema.querySelector('.endFilm').onclick=()=>cinema.close();
cinema.querySelector('a').onclick=()=>{showWater(portraitFilm);cinema.close()};
cinema.onclick=e=>{
 if(e.target!==cinema)return;
 const r=cinema.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cinema.close();
};

// Scroll-driven motion never overrides a manual inspection.
const path=$('.inspectPath'),crop=$('.storyPhoto'),scape=$('.panorama');
const sticky=window.matchMedia?.('(min-width:1000px) and (min-height:700px) and (prefers-reduced-motion:no-preference)');
const unit=x=>Math.min(1,Math.max(0,x)),smooth=x=>x*x*(3-2*x);
let manualModel=false,requested=0;
const relink=$('#relink');
function takeControl(){
 manualModel=true;
 relink.hidden=!!media?.matches;
}
relink.onclick=()=>{if(anim)cancelAnimationFrame(anim);manualModel=false;relink.hidden=true;scrollFrame()};
exhibit.addEventListener('pointerdown',e=>{if(e.target===range)takeControl()},true);
exhibit.addEventListener('keydown',e=>{
 if(e.target.matches('canvas,input')&&['ArrowLeft','ArrowRight','Home','End','ArrowUp','ArrowDown'].includes(e.key))takeControl();
},true);
exhibit.addEventListener('click',e=>{
 if(e.target.closest('.parts button,.adjust button,#resetAngle'))takeControl()
},true);
exhibit.addEventListener('model-drag',takeControl);
range.addEventListener('input',e=>{
 if(e.isTrusted)takeControl();
 exhibit.style.setProperty('--open',range.value/100);
});
function layoutScene(){
 relink.hidden=!manualModel||!!media?.matches;
 path.classList.toggle('scrolling',!!sticky?.matches&&exhibit.scrollHeight<=Math.max(innerHeight,exhibit.clientHeight)&&!media?.matches);
 if(exhibit.offsetHeight>innerHeight+4)path.classList.remove('scrolling');
 if(media?.matches){
  if(!manualModel){range.value=100;range.dispatchEvent(new Event('input'))}
  hero.style.removeProperty('--zoom');
 }
 queueScroll();
}
function scrollFrame(){
 requested=0;
 const h=innerHeight,root=document.documentElement;
 if(exhibit.offsetHeight>h+4)path.classList.remove('scrolling');
 header.style.setProperty('--read',unit(scrollY/Math.max(1,root.scrollHeight-h)));
 if(media?.matches)return;
 const heroBox=hero.getBoundingClientRect();
 if(heroBox.bottom>=-h*.3&&heroBox.height>0){
  const v=unit(-heroBox.top/heroBox.height);
  hero.style.setProperty('--zoom',1+v*.07);
  hero.style.setProperty('--parallax',(v*heroBox.height*.035)+'px');
  hero.style.setProperty('--copyY',(-v*heroBox.height*.06)+'px');

 }
 const measure=crop.getBoundingClientRect();
 if(measure.top<h&&measure.bottom>0){
  const pct=unit((h-measure.top)/(h+measure.height));

  crop.style.setProperty('--drift',(4-pct*8)+'%');
 }
 const vista=scape.getBoundingClientRect();
 if(vista.top<h&&vista.bottom>0){
  scape.style.setProperty('--depth',(-8+16*unit((h-vista.top)/(h+vista.height)))+'%');
 }
 const block=path.getBoundingClientRect();
 if(block.height>0&&block.top<h&&block.bottom>0&&!manualModel&&!exhibit.classList.contains("water")){
  const pinned=path.classList.contains('scrolling');
  const stage=exhibit.querySelector('.stage').getBoundingClientRect();
  const v=pinned?unit((h*.38-block.top)/(block.height-h+h*.27)):unit((h*.92-stage.top)/Math.max(h*.48,1));
  const val=Math.round(smooth(v)*100);
  if(+range.value!==val){
   range.value=val;
   range.dispatchEvent(new Event('input'));
  }
 }
}
function queueScroll(){
 if(!requested&&window.requestAnimationFrame)requested=requestAnimationFrame(scrollFrame);
}
addEventListener('scroll',queueScroll,{passive:true});
addEventListener('resize',layoutScene);
addEventListener('load',layoutScene);
media?.addEventListener?.('change',layoutScene);
layoutScene();

// Animate reflow only for the images retained by the project filter.
function rememberImages(){
 if(media?.matches||!window.Element.prototype.animate)return null;
 return all('.workGallery figure:not([hidden])').map(el=>[el,el.getBoundingClientRect()]);
}
function animateImages(items){
 if(!items)return;
 for(const [el,before] of items){
  if(el.hidden)continue;
  const after=el.getBoundingClientRect();
  if(!after.width||Math.abs(after.left-before.left)<2)continue;
  el.animate([{transform:'translateX('+(before.left-after.left)+'px)'},{transform:'none'}],{duration:470,easing:'cubic-bezier(.18,.8,.2,1)'});
 }
}

// Accessible scene seeking; media is requested only after opening.
const series=all('#cinema .chapters'), formatKeys=all('#cinema .formats button');
let portraitFilm=false,chapterKeys=[...series[0].querySelectorAll('button')];
const sourceFilm=clip.getAttribute('src'),filmPoster=clip.getAttribute('poster');
const filmTitle=$('#filmTitle'), nameFilm=filmTitle.textContent,labelFilm=clip.getAttribute('aria-label');
function selectFormat(portrait){
 if(portrait===portraitFilm)return;
 portraitFilm=portrait;
 clip.pause();
 cinema.classList.toggle('vertical',portrait);
 formatKeys.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===Number(portrait))));
 series.forEach((group,i)=>group.hidden=(i!==Number(portrait)));
 chapterKeys=[...series[Number(portrait)].querySelectorAll('button')];
 if(portrait)clip.removeAttribute('poster');else clip.setAttribute('poster',filmPoster);
 clip.setAttribute('aria-label',portrait?'遠心ポンプの分解と水の通り道を、模型と模式図で解説する字幕付きの無音映像':labelFilm);
 filmTitle.textContent=portrait?'ポンプの内側と水の流れ':nameFilm;
 cinema.querySelector('a').textContent=portrait?'水の流れを操作する':'模型を操作する';
 clip.setAttribute('src',portrait?clip.dataset.portrait:sourceFilm);
 clip.currentTime=0;
 updateChapter();
 cinema.scrollTop=0;
}
formatKeys.forEach((key,i)=>key.onclick=()=>{
 selectFormat(Boolean(i));
 clip.play()?.catch(()=>{});
});
function updateChapter(){
 let active=0;
 chapterKeys.forEach((key,i)=>{if(+key.dataset.time<=clip.currentTime+.015)active=i});
 chapterKeys.forEach((key,i)=>{
  key.setAttribute('aria-pressed',String(active===i));
  const begin=+key.dataset.time,end=+(chapterKeys[i+1]?.dataset.time||(portraitFilm?16:8));
  key.style.setProperty('--portion',unit((clip.currentTime-begin)/(end-begin)));
 });
}
all('.chapters button').forEach(key=>key.onclick=()=>{
 clip.currentTime=+key.dataset.time;
 updateChapter();
 clip.play()?.catch(()=>{});
});
clip.addEventListener('timeupdate',updateChapter);
clip.addEventListener('seeked',updateChapter);
// Allow reviewing both highlighted works without returning to the listing.
const photoList=all('.enlarge');
let whichPhoto=0,anchorTouch=null;
function showPhoto(i){
 whichPhoto=(i+photoList.length)%photoList.length;
 const button=photoList[whichPhoto], img=button.querySelector('img'),caption=button.nextElementSibling;
 const large=viewer.querySelector('img');
 large.src=img.src;large.alt=img.alt;
 $('#workName').textContent=caption.querySelector('h3').textContent;
 viewer.querySelector('small').textContent=caption.querySelector('small').textContent;
 $('.photoNav span').textContent=(whichPhoto+1)+' / '+photoList.length;
 if(!viewer.open)viewer.showModal();
 if(!media?.matches&&large.animate)large.animate([{opacity:.5,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],{duration:290});
}
photoList.forEach((btn,i)=>btn.onclick=()=>showPhoto(i));
all('.photoNav button').forEach((btn,i)=>btn.onclick=()=>showPhoto(whichPhoto+(i?1:-1)));
viewer.onkeydown=e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showPhoto(whichPhoto+(e.key==='ArrowRight'?1:-1))}
};
viewer.addEventListener('touchstart',e=>{anchorTouch=e.touches.length===1?e.touches[0]:null},{passive:true});
viewer.addEventListener('touchend',e=>{
 if(!anchorTouch||e.touches.length)return;
 const dx=e.changedTouches[0].clientX-anchorTouch.clientX,dy=e.changedTouches[0].clientY-anchorTouch.clientY;
 if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)showPhoto(whichPhoto+(dx<0?1:-1));
 anchorTouch=null;
});

// The water path is a vector section, independent of WebGL support.
const waterLayer=$('#waterLayer'), waterKeys=$('.waterKeys'), waterPause=$('#waterPause'), waterSlow=$('#waterSlow');
const waterView=$('#waterView'), modelView=$('#modelView'), waterLabels=all('.flowTag');
const waterCopy=[$('#waterDetail p').textContent,
 '金色の羽根車が回ると、羽根の間に入った水もいっしょに回り、中心から外周に向かって流れます。',
 '羽根車を出た水は渦巻き形のケースに集まります。広がる流路を通るうちに水の勢いの一部が圧力に変わり、吐出口から配管へ送られます。'];
let userPaused=!!media?.matches, waterVisible=true, slow=false;
const waterSpeed=()=>{
 const clips=waterLayer.getAnimations?.({subtree:true});
 if(clips?.length) {
  for(const a of clips){
   if(a.updatePlaybackRate)a.updatePlaybackRate(slow?.5:1);
   else a.playbackRate=slow?.5:1;
  }
 }else waterLayer.style.setProperty('--tempo',slow?2:1);
 waterSlow.setAttribute('aria-pressed',String(slow));
};
function syncWater(){
 waterLayer.classList.toggle('still',userPaused||!waterVisible||document.hidden||cinema.open);
 waterPause.textContent=userPaused?'再生':'一時停止';
 waterPause.dataset.play=String(userPaused);
}
function showWater(on){
 if(on===exhibit.classList.contains('water'))return;
 exhibit.classList.toggle('water',on);
 for(const item of [waterLayer,waterKeys,$('#waterNote'),$('#waterDetail')])item.hidden=!on;
 waterView.setAttribute('aria-pressed',String(on));
 modelView.setAttribute('aria-pressed',String(!on));
 syncWater();
 if(on)waterSpeed();
 layoutScene();
}
waterLabels.forEach((b,i)=>b.onclick=()=>{
 waterLabels.forEach(item=>item.setAttribute('aria-pressed',String(item===b)));
 $('#waterDetail strong').textContent=b.textContent;
 $('#waterDetail p').textContent=waterCopy[i];
});
waterView.onclick=()=>showWater(true);
modelView.onclick=()=>showWater(false);
waterPause.onclick=()=>{userPaused=!userPaused;syncWater()};
waterSlow.onclick=()=>{slow=!slow;waterSpeed()};
media?.addEventListener?.('change',e=>{if(e.matches){userPaused=true;syncWater()}});
if(window.IntersectionObserver){
 const watchWater=new IntersectionObserver(([entry])=>{waterVisible=entry.isIntersecting;syncWater()});
 watchWater.observe($('.stage'));
}
document.addEventListener('visibilitychange',syncWater);
cinema.addEventListener('close',syncWater);
all('.movieStart').forEach(b=>b.addEventListener('click',syncWater));
syncWater();

// Preserve a usable link to the contact section even on clients without scripts.
function openServiceInquiry(){
 const slug=location.hash.slice(1);
 if(!slug.startsWith('memo-'))return;
 const source=document.getElementById(slug);
 if(!source?.matches('.memoAnchor'))return;
 form.hidden=false;result.hidden=true;
 $('select').selectedIndex=Number(source.dataset.kind);
 if(!dialog.open)dialog.showModal();
 try{history.replaceState(history.state,'','#contact')}catch{}
}
window.addEventListener('hashchange',openServiceInquiry);
if(location.hash.startsWith('#memo-'))window.addEventListener('load',openServiceInquiry,{once:true});
