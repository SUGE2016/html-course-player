import {PptxAdapter} from '/player/adapters/pptx.mjs';
import {AnimationPlayer} from './animation-player.js';
import {SlideMedia} from './media-player.js';
import {validateSettings} from './player-settings.js';
const $ = id => document.getElementById(id);
let adapter, deck, settings, mounted = false, index = 0, active = true;
const send = (type, extra = {}) => parent.postMessage({type,...extra}, location.origin);
const script = src => new Promise((resolve,reject) => {const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=reject;document.body.append(el);});
function notice(text) {$('adapter-notice').textContent=text;$('adapter-notice').hidden=false;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('adapter-notice').hidden=true,6500);}
function canAdvance() {return active && !document.documentElement.classList.contains('lecture-zoom-active') && !document.querySelector('.jump-panel.open,.classroom-window:not([hidden])') && !$('settings-dialog').open && !Reveal.isOverview();}
function next() {if(canAdvance()&&!adapter.next())Reveal.next();}
function previous() {if(canAdvance()&&!adapter.previous())Reveal.prev();}
function key(event) {
  if(event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.target.closest('input,textarea,select,button,audio,video,[role="button"]') || !canAdvance())return;
  if(['ArrowRight','PageDown',' '].includes(event.key)){event.preventDefault();event.stopImmediatePropagation();next();}
  else if(['ArrowLeft','PageUp'].includes(event.key)){event.preventDefault();event.stopImmediatePropagation();previous();}
  else if(['Home','End'].includes(event.key)){event.preventDefault();event.stopImmediatePropagation();Reveal.slide(event.key==='Home'?0:deck.slides.length-1);}
  else if(event.view!==window && event.key.toLowerCase()==='g'){event.preventDefault();CoursePlayer.openNavigation();}
}
function mount() {
  index=Reveal.getIndices().h;
  adapter.mount(Reveal.getCurrentSlide().querySelector('.pptx-mount'),index);
  send('pptx:page',{index});
}
window.addEventListener('message', async event => {
  if(event.source!==parent || event.origin!==location.origin)return;
  const data=event.data;
  if(data?.type==='pptx:navigate' && adapter){Reveal.slide(data.index);return;}
  if(data?.type!=='pptx:deck' || mounted)return;
  mounted=true;deck=data.deck;settings=data.settings;
  try {
    if(settings)settings=validateSettings(settings,deck.slides.length);
    document.title=data.title;$('deck-name').textContent=data.title;
    const slides=document.querySelector('.slides');
    for(const page of deck.slides){
      const section=document.createElement('section'),heading=document.createElement('h2'),title=document.createElement('span'),content=document.createElement('div');
      title.textContent=page.title;heading.append(title);content.className='pptx-mount';section.append(heading,content);slides.append(section);
    }
    window.COURSE_CONFIG={title:data.title,chapter:settings?.chapter,reveal:{width:deck.width,height:deck.height+48,transition:'none',keyboard:false,zoomKey:'alt'},plugins:settings?{classroom:{origin:settings.origin,points:settings.points},joinQR:{enabled:false}}:{}};
    await script('/player/player.js');
    await script('/player/plugins/zoom-controls.js');
    if(settings)await script('/player/plugins/classroom.js');
    adapter=new PptxAdapter({deck,AnimationPlayer,SlideMedia,onWarning:notice,onKey:key,onClick:next,onZoom:magnify,onState:state=>{
      $('step-status').textContent=state.all?'全部内容':`${state.completed} / ${state.total}`+(state.triggers?' · 点击对象触发':'');
      $('step-next').disabled=state.all||state.busy||state.completed>=state.total;
      $('step-back').disabled=!state.completed&&!state.all;
      $('show-all').textContent=state.all?'返回动画':'显示全部';
    }});
    window.PptxHost={dispose(){active=false;adapter.destroy();},get index(){return index;}};
    window.CoursePlayer.content={format:'pptx',adapter};
    Reveal.on('slidechanged',mount);
    // Overview retains titles without attaching every page's media/animation.
    Reveal.on('overviewshown',()=>adapter.unmount());Reveal.on('overviewhidden',mount);
    const initial=Math.max(0,Math.min(deck.slides.length-1,data.index||0));
    if(Reveal.getIndices().h!==initial)Reveal.slide(initial);else mount();
    document.addEventListener('keydown',key,true);
    $('settings-status').textContent=settings?`${settings.chapter} · ${settings.points.length} 个提问点`:'尚未关联互动题目。';
  } catch(error){notice('无法接入播放器：'+error.message);}
});
$('step-next').onclick=()=>adapter?.next();$('step-back').onclick=()=>adapter?.previous();
$('replay').onclick=()=>adapter?.replay();$('show-all').onclick=()=>adapter?.showAll();
$('return').onclick=()=>send('pptx:return');$('report').onclick=()=>send('pptx:report');
$('settings').onclick=()=>$('settings-dialog').showModal();$('settings-close').onclick=()=>$('settings-dialog').close();
$('settings-clear').onclick=()=>send('pptx:settings',{settings:null,index});
$('settings-file').onchange=async event=>{
  try{const file=event.target.files[0];if(!file)return;if(file.size>256*1024)throw Error('配置文件不能超过 256 KB。');const config=validateSettings(JSON.parse(await file.text()),deck.slides.length);send('pptx:settings',{settings:config,index});}
  catch(error){$('settings-status').textContent=error.message;}finally{event.target.value='';}
};
function magnify(x,y) {
  const root=document.querySelector('.reveal'),rect=root.getBoundingClientRect();
  root.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,altKey:true,button:0,clientX:x??rect.left+rect.width/2,clientY:y??rect.top+rect.height/2}));
}
$('magnify').onclick=()=>magnify();
window.addEventListener('pagehide',()=>adapter?.destroy());
send('pptx:ready');
