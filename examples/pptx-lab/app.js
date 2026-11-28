import { buildSample } from './sample.js';
import { parseAnimationPlan } from './animation-plan.js';
import { AnimationPlayer } from './animation-player.js';
import { SlideMedia } from './media-player.js';
const $=id=>document.getElementById(id);
let deck=null,index=0,zoom=1,worker=null,timeout=null,job=0,objectUrls=[],activeFile=null,frameSerial=0;
let animation=null;
let slideMedia=null;
function stopSlideMedia(){slideMedia?.destroy();slideMedia=null;$('media-bar').replaceChildren();$('media-bar').hidden=true;}
const MAX_FILE=64*1024*1024;
function toast(text){$('message').textContent=text;$('message').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('message').hidden=true,9000);}
function stopJob(){job++;worker?.terminate();worker=null;clearTimeout(timeout);if($('loading').open)$('loading').close();}
function freeMedia(){objectUrls.forEach(url=>URL.revokeObjectURL(url));objectUrls=[];}
function showEmpty(){stopSlideMedia();animation?.destroy();animation=null;stopJob();freeMedia();deck=null;activeFile=null;frameSerial++;$('slide-frame').srcdoc='';$('workspace').hidden=true;$('empty').hidden=false;document.body.classList.remove('loaded');$('file').value='';}
function showLoading(){if(!$('loading').open)$('loading').showModal();$('loading-label').textContent='正在读取本地文件';$('progress-text').textContent='文件不会上传';$('progress').removeAttribute('value');}
async function openFile(file){
 if(!file)return;
 if(!/\.pptx$/i.test(file.name)){toast(/\.ppt$/i.test(file.name)?'旧版 .ppt 请先在本机另存为 .pptx。':'请选择 .pptx 文件。');return;}
 if(file.size>MAX_FILE){toast('本次预览最多支持 64 MB，请拆分文件后打开。');return;}
 if(file.size<4){toast('文件为空或不完整。');return;}
 stopJob();showLoading();$('message').hidden=true;
 const current=job;
 try{
  const bytes=await file.arrayBuffer();if(current!==job)return;
  worker=new Worker('/worker.js');
  timeout=setTimeout(()=>{if(current===job){stopJob();toast('解析超过 60 秒，已停止。请尝试较小的文件。');}},60000);
  worker.onmessage=e=>{
   if(current!==job)return;
   const data=e.data;
   if(data.type==='progress'){
    $('loading-label').textContent='正在生成页面';
    $('progress-text').textContent=data.done+' / '+data.total+' 页 · 本机处理';
    $('progress').value=data.total?data.done/data.total*100:0;
   }else if(data.type==='error'){stopJob();toast('打开失败：'+data.message);}
   else if(data.type==='result'){
    stopSlideMedia();freeMedia();deck=data.payload;activeFile={name:file.name,size:file.size};
    for(const media of deck.media){
      const url=URL.createObjectURL(media.blob);objectUrls.push(url);
      for(const slide of deck.slides)slide.html=slide.html.split(media.url).join(url);
    }
    delete deck.media;
    for(const slide of deck.slides){slide.animation=parseAnimationPlan(slide.timingXml);delete slide.timingXml;slide.flags.push(...slide.animation.warnings);}
    if(!Number.isFinite(deck.width)||!Number.isFinite(deck.height)||deck.width<=0||deck.height<=0){stopJob();showEmpty();toast('课件尺寸异常。');return;}
    stopJob();index=0;zoom=1;$('search').value='';
    $('filename').textContent=file.name;
    $('file-meta').textContent=deck.slides.length+' 页 · '+(file.size/1024/1024).toFixed(1)+' MB · 解析 '+(deck.elapsed/1000).toFixed(2)+' 秒 · 仅当前会话';
    $('total-label').textContent=deck.slides.length+' 页';$('page-total').textContent='/ '+deck.slides.length;
    $('page-number').max=deck.slides.length;
    $('workspace').hidden=false;$('empty').hidden=true;document.body.classList.add('loaded');
    makePageList();makeReport();showSlide(0);
   }
  };
  worker.onerror=()=>{if(current===job){stopJob();toast('解析线程未能完成，请重试或查看较小文件。');}};
  worker.postMessage({bytes},[bytes]);
 }catch(e){if(current===job){stopJob();toast('无法读取文件：'+e.message);}}
}
function makePageList(){
 $('page-list').replaceChildren();
 const query=$('search').value.trim().toLowerCase();
 deck.slides.forEach((s,i)=>{
  if(query&&!String(i+1).includes(query)&&!s.title.toLowerCase().includes(query))return;
  const b=document.createElement('button');b.type='button';b.className='page-item'+(i===index?' active':'');b.dataset.index=i;
  b.setAttribute('aria-label','第 '+(i+1)+' 页 '+s.title);if(i===index)b.setAttribute('aria-current','page');
  const num=document.createElement('span');num.className='num';num.textContent=String(i+1).padStart(2,'0');
  const title=document.createElement('span');title.className='label';title.textContent=s.title+(s.hidden?' · 隐藏页':'');
  b.append(num,title);
  if(s.animation.steps.length||s.animation.triggers.length||s.animation.automatic.length){const icon=document.createElement('span');icon.textContent='▶';icon.className='animation-dot';icon.title='含逐步或点击动画';b.append(icon);}
  if(s.flags.length||s.error){const dot=document.createElement('span');dot.className='warning-dot';dot.title='有兼容性提示';b.append(dot);}
  b.onclick=()=>showSlide(i);$('page-list').append(b);
 });
}
function makeReport(){
 const count=deck.slides.filter(s=>s.flags.length||s.error).length;
 $('report-summary').textContent=deck.slides.length+' 页 · '+count+' 页有已识别提示 · 原文件未修改';
 $('report-list').replaceChildren();
 deck.slides.forEach((s,i)=>{
  if(!s.flags.length&&!s.error)return;
  const row=document.createElement('div');row.className='report-row';
  const go=document.createElement('button');go.textContent='第 '+(i+1)+' 页';go.onclick=()=>{$('report').close();showSlide(i);};
  const title=document.createElement('strong');title.textContent=s.title;row.append(go,title);
  [...s.flags,...(s.error?['页面渲染失败：'+s.error]:[])].forEach(t=>{const p=document.createElement('p');p.textContent=t;row.append(p);});
  $('report-list').append(row);
 });
 for(const text of deck.reports){const p=document.createElement('p');p.className='report-row';p.textContent=text;$('report-list').append(p);}
 if(!count&&!deck.reports.length){const p=document.createElement('p');p.textContent='未发现已知的不支持效果或外部资源。';$('report-list').append(p);}
}
function sanitize(doc,html){
 const template=doc.createElement('template');template.innerHTML=html;
 template.content.querySelectorAll('script,iframe,object,embed,link,meta,base,form,style,foreignObject,animate,set,animateTransform').forEach(n=>n.remove());
 const allowedResource=v=>/^(data:(image|audio|video)\/|blob:)/i.test(v);
 template.content.querySelectorAll('*').forEach(el=>{
  for(const a of [...el.attributes]){
   const name=a.name.toLowerCase(),value=a.value.trim();
   if(name.startsWith('on')||['srcdoc','srcset','action','formaction','ping','target','download'].includes(name))el.removeAttribute(a.name);
   if(['src','poster','background'].includes(name)&&!allowedResource(value))el.removeAttribute(a.name);
   if(['href','xlink:href'].includes(name)&&(el.localName==='a'||(!value.startsWith('#')&&!allowedResource(value))))el.removeAttribute(a.name);
  }
  if(['audio','video'].includes(el.localName)){el.removeAttribute('autoplay');el.controls=true;el.preload='metadata';}
 });
 return template.content;
}
function showSlide(next){
 if(!deck)return;stopSlideMedia();animation?.destroy();animation=null;index=Math.max(0,Math.min(deck.slides.length-1,next));frameSerial++;
 $('animation-bar').hidden=true;
 const serial=frameSerial,s=deck.slides[index];
 $('page-number').value=index+1;$('prev').disabled=index===0;$('next').disabled=index===deck.slides.length-1;
 $('slide-title').textContent=s.title;
 $('slide-notice').hidden=!s.flags.length&&!s.error;
 $('slide-notice').textContent=s.error?'本页渲染不完整，请查看兼容性检查。':s.flags[0]||'';
 makePageList();
 const frame=$('slide-frame');
 frame.onload=()=>{
  if(serial!==frameSerial||!deck)return;
  const doc=frame.contentDocument;if(!doc)return;
  const style=doc.createElement('style');
  style.textContent=deck.baseCss+'\n'+deck.css+'\nhtml,body{margin:0;padding:0;overflow:hidden;background:#fff}#board{position:absolute;left:0;top:0;transform-origin:0 0}.pptxjs .slide{margin:0!important}';
  doc.head.append(style);
  const board=doc.createElement('div');board.id='board';board.className='pptxjs';board.append(sanitize(doc,s.html));doc.body.append(board);
  animation=new AnimationPlayer(board,s.animation,state=>{
   $('animation-bar').hidden=!(state.total||state.triggers||s.animation.automatic.length);
   $('animation-status').textContent=state.all?'全部内容':[state.total?'逐步 '+state.completed+' / '+state.total:'',state.triggers?'点击对象触发':'',!state.total&&!state.triggers?'自动播放':''].filter(Boolean).join(' · ');
   $('animation-next').disabled=state.all||state.busy||state.completed>=state.total;
   $('animation-prev').disabled=(!state.completed&&!state.all);
   $('animation-all').textContent=state.all?'返回动画':'显示全部';
  },warning=>{if(!s.flags.includes(warning)){s.flags.push(warning);$('slide-notice').hidden=false;$('slide-notice').textContent=warning;makeReport();}});
  doc.addEventListener('keydown',onKey);
  doc.addEventListener('click',e=>{
   if(e.target.closest('a')){e.preventDefault();toast('预览模式已禁用外部链接跳转。');return;}
   if(e.target.closest('audio,video,input,button,[role="button"]')||doc.getSelection()?.toString())return;
   advance();
  });
  mountMedia(doc);
  fit();
 };
 frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src \'none\'; frame-src \'none\'; object-src \'none\'; form-action \'none\'; base-uri \'none\'"></head><body></body></html>';
 fit();
}
function mountMedia(doc){
 const media=[...doc.querySelectorAll('audio,video')],rows=new Map();
 const time=value=>Number.isFinite(value)?Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0'):'--:--';
 const update=el=>{const row=rows.get(el);if(!row)return;row.toggle.textContent=el.paused||el.ended?'播放':'暂停';row.status.textContent=(el.error?'无法解码':el.ended?'已结束':el.paused?'已暂停':'播放中')+' · '+time(el.currentTime)+' / '+time(el.duration);};
 slideMedia=new SlideMedia(media,update,toast);
 media.forEach((el,i)=>{
  const row=document.createElement('div'),label=document.createElement('strong'),toggle=document.createElement('button'),replay=document.createElement('button'),status=document.createElement('span');
  row.className='media-row';label.textContent=(el.localName==='video'?'视频':'音频')+' '+(i+1);
  toggle.type=replay.type='button';toggle.setAttribute('aria-label',label.textContent+' 播放或暂停');
  replay.textContent='从头播放';replay.setAttribute('aria-label',label.textContent+' 从头播放');
  toggle.onclick=()=>slideMedia?.toggle(el);replay.onclick=()=>slideMedia?.play(el,true);
  rows.set(el,{toggle,status});row.append(label,toggle,replay,status);$('media-bar').append(row);update(el);
 });
 $('media-bar').hidden=!media.length;
}
function fit(){
 if(!deck)return;
 const canvas=$('canvas'),frame=$('slide-frame'),padding=innerWidth<=600?16:innerWidth<=900?24:48;
 const scale=Math.max(.05,Math.min((canvas.clientWidth-padding)/deck.width,(canvas.clientHeight-padding)/deck.height))*zoom;
 frame.style.width=Math.round(deck.width*scale)+'px';frame.style.height=Math.round(deck.height*scale)+'px';
 const board=frame.contentDocument?.getElementById('board');
 if(board){board.style.width=deck.width+'px';board.style.height=deck.height+'px';board.style.transform='scale('+scale+')';}
 $('zoom-reset').textContent=zoom===1?'适应':Math.round(zoom*100)+'%';
}
function onKey(e){
 if(e.defaultPrevented||!deck||$('loading').open||$('report').open||e.ctrlKey||e.altKey||e.metaKey||/INPUT|TEXTAREA|SELECT|VIDEO|AUDIO/.test(e.target.tagName))return;
 if(e.key===' '&&e.target.closest('button,[role="button"]'))return;
 if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();advance();}
 if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();if(!animation?.previous())showSlide(index-1);}
 if(e.key==='Home'){e.preventDefault();showSlide(0);}
 if(e.key==='End'){e.preventDefault();showSlide(deck.slides.length-1);}
}
$('open').onclick=$('drop-open').onclick=()=>$('file').click();
$('file').onchange=e=>{const file=e.target.files[0];e.target.value='';openFile(file);};
$('sample').onclick=()=>openFile(buildSample());
$('cancel').onclick=()=>{stopJob();toast('已取消打开，原文件未修改。');};
$('loading').addEventListener('cancel',()=>stopJob());
$('close').onclick=showEmpty;
$('prev').onclick=()=>showSlide(index-1);$('next').onclick=()=>showSlide(index+1);
function advance(){if(!animation?.next()&&index<deck.slides.length-1)showSlide(index+1);}
$('animation-next').onclick=()=>animation?.next();$('animation-prev').onclick=()=>animation?.previous();
$('animation-replay').onclick=()=>{slideMedia?.reset();animation?.reset();};
$('animation-all').onclick=()=>{if(animation?.all)animation.reset();else animation?.showAll();};
const jumpToPage=()=>{const v=Number($('page-number').value);if(Number.isFinite(v))showSlide(Math.round(v)-1);};
$('page-number').onchange=jumpToPage;
$('page-number').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jumpToPage();}};
$('search').oninput=()=>deck&&makePageList();
$('zoom-in').onclick=()=>{zoom=Math.min(3,Math.round((zoom+.1)*10)/10);fit();};
$('zoom-out').onclick=()=>{zoom=Math.max(.5,Math.round((zoom-.1)*10)/10);fit();};
$('zoom-reset').onclick=()=>{zoom=1;fit();};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('presentation').requestFullscreen();}catch{toast('当前浏览器未允许网页全屏，可使用浏览器全屏。');}};
$('report-open').onclick=()=>$('report').showModal();$('report-close').onclick=()=>$('report').close();
document.addEventListener('keydown',onKey);document.addEventListener('fullscreenchange',()=>setTimeout(fit,50));
new ResizeObserver(fit).observe($('canvas'));
let depth=0;
document.addEventListener('dragenter',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();depth++;$('drag-layer').hidden=false;}});
document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault();});
document.addEventListener('dragleave',()=>{depth=Math.max(0,depth-1);if(!depth)$('drag-layer').hidden=true;});
document.addEventListener('drop',e=>{e.preventDefault();depth=0;$('drag-layer').hidden=true;openFile(e.dataTransfer?.files[0]);});
window.addEventListener('pagehide',()=>{stopSlideMedia();animation?.destroy();stopJob();freeMedia();});
