// Runs in the trusted parent. The slide iframe keeps script-src 'none'.
import { flyFrames } from './fly-motion.js';
export class AnimationPlayer{
 constructor(board,plan,onChange=()=>{},onWarning=()=>{}){
  this.board=board;this.plan=plan;this.onChange=onChange;this.onWarning=onWarning;
  this.timers=new Set();this.animations=new Set();this.original=new Map();this.bindings=[];this.epoch=0;this.dead=false;
  this.resolveEffect=e=>{
   const shape=board.querySelector('[data-shape-id="'+e.target+'"]');
   if(!shape)return [];
   const paragraphs=[...shape.querySelectorAll('.slide-prgrph')];
   if(e.paragraph)return e.paragraph.end<paragraphs.length?paragraphs.slice(e.paragraph.start,e.paragraph.end+1):[];
   return [...shape.children];
  };
  const bind=e=>{
   const elements=this.resolveEffect(e);
   if(!elements.length)this.onWarning('动画目标 '+e.target+(e.paragraph?' 的段落':'')+' 未匹配，保留静态画面。');
   for(const el of elements)if(!this.original.has(el))this.original.set(el,{visibility:el.style.visibility,opacity:el.style.opacity,pointerEvents:el.style.pointerEvents,hidden:el.getAttribute('aria-hidden')});
   return {...e,elements};
  };
  this.steps=plan.steps.map(g=>g.effects.map(bind));this.automatic=plan.automatic.map(bind);
  this.triggers=plan.triggers.map(g=>({...g,steps:g.steps.map(s=>s.effects.map(bind)),index:0,busy:false}));
  for(const group of this.triggers){
   const el=board.querySelector('[data-shape-id="'+group.target+'"]');
   if(!el){this.onWarning('点击触发对象 '+group.target+' 未匹配。');continue;}
   el.setAttribute('role','button');el.setAttribute('tabindex','0');el.setAttribute('title','点击播放对象动画');
   const click=e=>{e.preventDefault();e.stopPropagation();this.trigger(group);};
   const key=e=>{if(e.key==='Enter'||e.key===' '){click(e);}};
   el.addEventListener('click',click);el.addEventListener('keydown',key);
   this.bindings.push(()=>{el.removeEventListener('click',click);el.removeEventListener('keydown',key);});
   for(const c of el.children)c.style.cursor='pointer';
  }
  this.reset();
 }
 later(fn,delay){const epoch=this.epoch;const id=setTimeout(()=>{this.timers.delete(id);if(!this.dead&&epoch===this.epoch)fn();},delay);this.timers.add(id);}
 cancel(){this.epoch++;for(const t of this.timers)clearTimeout(t);this.timers.clear();for(const a of this.animations)a.cancel();this.animations.clear();this.busy=false;}
 restore(){for(const [el,old] of this.original){el.style.visibility=old.visibility;el.style.opacity=old.opacity;el.style.pointerEvents=old.pointerEvents;old.hidden===null?el.removeAttribute('aria-hidden'):el.setAttribute('aria-hidden',old.hidden);}}
 visible(el,show){const old=this.original.get(el);el.style.visibility=show?(old.visibility||'visible'):'hidden';el.style.opacity=show?old.opacity:'0';el.style.pointerEvents=show?old.pointerEvents:'none';el.setAttribute('aria-hidden',show?'false':'true');}
 initial(){
  this.restore();const seen=new Set();
  for(const e of [...this.automatic,...this.steps.flat(),...this.triggers.flatMap(g=>g.steps.flat())]){
   for(const el of e.elements){if(!seen.has(el)){seen.add(el);if(['appear','fade-in','fly-in'].includes(e.kind))this.visible(el,false);}}
  }
 }
 apply(effect,instant=false){
  const show=['appear','fade-in','fly-in'].includes(effect.kind);
  let flight=null;
  if(effect.kind==='fly-in'&&!instant){
   try{
    const stage=this.board.getBoundingClientRect();
    const slideWidth=parseFloat(this.board.style.width),slideHeight=parseFloat(this.board.style.height);
    const rects=effect.elements.flatMap(el=>{const r=el.getBoundingClientRect();return r.width&&r.height?[r]:[...el.querySelectorAll('*')].map(c=>c.getBoundingClientRect()).filter(r=>r.width&&r.height);});
    if(!rects.length||!stage.width||!stage.height)throw new Error('Missing geometry');
    const left=Math.min(...rects.map(r=>r.left)),right=Math.max(...rects.map(r=>r.right)),top=Math.min(...rects.map(r=>r.top)),bottom=Math.max(...rects.map(r=>r.bottom));
    flight=flyFrames(effect.motion,{x:(left-stage.left)*slideWidth/stage.width,y:(top-stage.top)*slideHeight/stage.height,width:(right-left)*slideWidth/stage.width,height:(bottom-top)*slideHeight/stage.height,slideWidth,slideHeight});
   }catch{this.onWarning('飞入目标 '+effect.target+' 的位置无法计算，当前直接出现。');}
  }
  for(const el of effect.elements){
   if(instant||(!effect.kind.startsWith('fade')&&!flight)||effect.duration===0||typeof el.animate!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches){this.visible(el,show);continue;}
   // Opacity on display:contents has no paint effect; targets are its rendered children.
   this.visible(el,true);const old=this.original.get(el);const opacity=old.opacity||'1';
   // The separate translate property preserves the source rotation/scale transform.
   const anim=el.animate(flight||[{opacity:show?0:opacity},{opacity:show?opacity:0}],{duration:effect.duration,easing:'linear',fill:'forwards'});
   this.animations.add(anim);const epoch=this.epoch;
   anim.onfinish=()=>{if(epoch!==this.epoch||this.dead)return;this.visible(el,show);this.animations.delete(anim);anim.cancel();};
  }
 }
 run(effects,done){
  for(const e of effects){if(e.start===0)this.apply(e);else this.later(()=>this.apply(e),e.start);}
  const end=Math.max(0,...effects.map(e=>e.start+e.duration));
  this.later(()=>{
   // Set final state explicitly: background tabs may throttle animation callbacks.
   for(const e of [...effects].sort((a,b)=>(a.start+a.duration)-(b.start+b.duration)))this.apply(e,true);
   done?.();this.emit();
  },end+20);
 }
 reset(){this.cancel();this.completed=0;this.all=false;for(const t of this.triggers){t.index=0;t.busy=false;}this.initial();if(this.automatic.length){this.busy=true;this.run(this.automatic,()=>this.busy=false);}this.emit();}
 next(){if(this.dead||this.all)return false;if(this.busy)return true;if(this.completed>=this.steps.length)return false;this.busy=true;const step=this.steps[this.completed++];this.run(step,()=>this.busy=false);this.emit();return true;}
 previous(){if(this.dead||(!this.completed&&!this.all))return false;const at=this.all?this.steps.length:Math.max(0,this.completed-1);this.cancel();this.all=false;this.completed=at;for(const t of this.triggers){t.index=0;t.busy=false;}this.initial();for(const e of this.automatic)this.apply(e,true);for(const g of this.steps.slice(0,at))for(const e of [...g].sort((a,b)=>(a.start+a.duration)-(b.start+b.duration)))this.apply(e,true);this.emit();return true;}
 trigger(group){if(this.dead||this.all||group.busy||group.index>=group.steps.length)return;group.busy=true;this.run(group.steps[group.index++],()=>group.busy=false);this.emit();}
 showAll(){this.cancel();this.restore();for(const g of this.triggers)g.busy=false;this.all=true;this.emit();}
 emit(){this.onChange({completed:this.completed,total:this.steps.length,triggers:this.triggers.length,busy:this.busy,all:this.all});}
 destroy(){this.cancel();this.dead=true;this.bindings.forEach(f=>f());this.restore();}
}
