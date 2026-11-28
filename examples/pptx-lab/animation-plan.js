// OOXML timing -> a small, explicit playback model. No file-provided code runs.
const children=n=>Array.from(n?.childNodes||[]).filter(x=>x.nodeType===1);
const named=(n,name)=>children(n).filter(x=>x.localName===name);
const child=(n,name)=>named(n,name)[0];
const descendants=(n,name)=>{const out=[];for(const c of children(n)){if(c.localName===name)out.push(c);out.push(...descendants(c,name));}return out;};
const attr=(n,k)=>n?.getAttribute(k)||'';
const clock=value=>/^\d+(\.\d+)?$/.test(value)?Math.min(60000,Number(value)):0;
const timeNode=n=>n?.localName==='cTn'?n:child(n,'cTn');
const conditions=n=>named(child(n,'stCondLst'),'cond');
const delay=n=>Math.max(0,...conditions(n).map(c=>clock(attr(c,'delay'))));

export function parseAnimationPlan(xml,parser=new DOMParser()){
 const plan={steps:[],automatic:[],triggers:[],warnings:[]};
 if(!xml)return plan;
 const warn=text=>{if(!plan.warnings.includes(text))plan.warnings.push(text);};
 if(/<!DOCTYPE|<!ENTITY/i.test(xml)){warn('动画 XML 含不支持的文档声明，保留静态画面。');return plan;}
 let doc;
 try{doc=parser.parseFromString(xml,'application/xml');}catch{warn('动画 XML 无法解析，保留静态画面。');return plan;}
 if(descendants(doc,'parsererror').length){warn('动画 XML 无法解析，保留静态画面。');return plan;}
 const seqs=descendants(doc,'cTn').filter(n=>['mainSeq','interactiveSeq'].includes(attr(n,'nodeType')));
 function effect(n,start){
  const cls=attr(n,'presetClass'),preset=attr(n,'presetID');
  const fades=descendants(n,'animEffect').filter(x=>attr(x,'filter')==='fade');
  let kind=cls==='exit'?'disappear':'appear';
  if(fades.length)kind=attr(fades[0],'transition')==='out'?'fade-out':'fade-in';
  else if(preset==='10'&&['entr','exit'].includes(cls))kind=cls==='exit'?'fade-out':'fade-in';
  else if(!['entr','exit',''].includes(cls)){warn('含尚未支持的强调或路径效果，保留该对象的静态状态。');return [];}
  else if(preset&&preset!=='1')warn('含尚未支持的动画（'+cls+' / '+preset+'），按原顺序以出现或消失替代。');
  const targets=new Map();
  for(const bhvr of descendants(n,'cBhvr')){
   const target=child(child(bhvr,'tgtEl'),'spTgt');if(!target)continue;
   const id=attr(target,'spid');if(!/^\d+$/.test(id))continue;
   if(descendants(target,'charRg').length){warn('含按字符动画，当前保留对应文本。');continue;}
   const range=descendants(target,'pRg')[0];
   const paragraph=range?{start:Number(attr(range,'st')),end:Number(attr(range,'end'))}:null;
   if(paragraph&&(!Number.isInteger(paragraph.start)||paragraph.start<0||!Number.isInteger(paragraph.end)||paragraph.end<paragraph.start)){warn('段落动画范围异常，保留对应文本。');continue;}
   const key=id+':'+(paragraph?paragraph.start+'-'+paragraph.end:'all');
   targets.set(key,{target:id,paragraph,kind,start,duration:kind.startsWith('fade')?500:0});
  }
  if(fades.length){const duration=attr(child(child(fades[0],'cBhvr'),'cTn'),'dur');if(duration&&duration!=='indefinite')for(const t of targets.values())t.duration=clock(duration);}
  if(!targets.size)warn('有动画对象未能识别，保留静态画面。');
  return [...targets.values()];
 }
 // Parallel timing containers preserve explicit offsets; afterEffect and
 // withEffect use the preceding sibling's end/start when no offset is stored.
 function walk(node,base=0){
  const tn=timeNode(node);if(!tn)return [];
  const start=base+delay(tn);
  if(attr(tn,'repeatCount')||attr(tn,'repeatDur')||attr(tn,'autoRev')==='1')warn('含重复或往返动画，当前每次触发播放一遍。');
  if(attr(tn,'presetClass')||['clickEffect','withEffect','afterEffect'].includes(attr(tn,'nodeType')))return effect(tn,start);
  const items=children(child(tn,'childTnLst'));let output=[],previousStart=start,previousEnd=start;
  for(const item of items){
   const ct=timeNode(item),type=attr(ct,'nodeType');
   let at=node.localName==='seq'?previousEnd:start;
   if(type==='afterEffect'&&delay(ct)===0)at=previousEnd;
   else if(type==='withEffect'&&delay(ct)===0)at=previousStart;
   const batch=walk(item,at);output.push(...batch);
   if(batch.length){previousStart=Math.min(...batch.map(e=>e.start));previousEnd=Math.max(...batch.map(e=>e.start+e.duration));}
  }
  return output;
 }
 for(const sequence of seqs){
  const interactive=attr(sequence,'nodeType')==='interactiveSeq';
  const allConditions=[...conditions(sequence),...descendants(child(sequence,'childTnLst'),'cond')];
  const trigger=allConditions.find(c=>attr(c,'evt')==='onClick'&&descendants(c,'spTgt').length);
  const triggerId=trigger?attr(descendants(trigger,'spTgt')[0],'spid'):'';
  if(interactive&&!/^\d+$/.test(triggerId)){warn('有对象触发条件尚未支持，保留相关对象的静态状态。');continue;}
  const groups=[];
  for(const root of children(child(sequence,'childTnLst'))){
   const effects=walk(root);if(!effects.length)continue;
   if(interactive){groups.push({effects});continue;}
   const tn=timeNode(root);
   const wait=conditions(tn).some(c=>attr(c,'delay')==='indefinite'||attr(c,'evt')==='onClick')||descendants(root,'cTn').some(c=>attr(c,'nodeType')==='clickEffect');
   if(wait)plan.steps.push({effects});
   else if(plan.steps.length){const last=plan.steps.at(-1);const end=Math.max(0,...last.effects.map(e=>e.start+e.duration));last.effects.push(...effects.map(e=>({...e,start:e.start+end})));}
   else plan.automatic.push(...effects);
  }
  if(interactive&&groups.length)plan.triggers.push({target:triggerId,steps:groups});
 }
 if(!seqs.length)warn('未识别到常见动画序列，当前保留静态画面。');
 return plan;
}
