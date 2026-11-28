const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {DOMParser}=require('@xmldom/xmldom');
const {PptxPackage}=require('@meshesha/pptxjs');
const root=path.resolve(__dirname,'..');
async function readPlan(xml){const {parseAnimationPlan}=await import('../animation-plan.js');return parseAnimationPlan(xml,new DOMParser());}
function timing(xml){const body=xml.match(/<p:timing\b[\s\S]*?<\/p:timing>/)?.[0]||'';return body?'<root xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">'+body+'</root>':'';}
async function sample(){const source=fs.readFileSync(path.join(root,'sample.js'),'utf8').replace('/vendor/fflate.js',pathToFileURL(path.join(root,'node_modules/fflate/esm/browser.js')).href).replace('./sample-video.js',pathToFileURL(path.join(root,'sample-video.js')).href);const {buildSampleBytes}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));return PptxPackage.fromBytes(buildSampleBytes());}
test('paragraphs are three separate clicks, preserving zero-based ranges',async()=>{
 const plan=await readPlan(timing((await sample()).text('ppt/slides/slide3.xml')));
 assert.equal(plan.steps.length,3);assert.equal(plan.warnings.length,0);
 assert.deepEqual(plan.steps.map(s=>s.effects[0].paragraph),[{start:0,end:0},{start:1,end:1},{start:2,end:2}]);
 assert.ok(plan.steps.every(s=>s.effects[0].kind==='appear'&&s.effects[0].target==='3'));
});
test('fade direction, 500ms duration and 250ms sibling delay',async()=>{
 const plan=await readPlan(timing((await sample()).text('ppt/slides/slide4.xml')));
 assert.equal(plan.steps.length,2);
 assert.deepEqual(plan.steps[0].effects.map(e=>[e.kind,e.start,e.duration]),[['fade-in',0,500],['fade-in',250,500]]);
 assert.deepEqual(plan.steps[1].effects.map(e=>e.kind),['fade-out','fade-out']);
});
test('object triggers stay independent of the main click sequence',async()=>{
 const plan=await readPlan(timing((await sample()).text('ppt/slides/slide6.xml')));
 assert.equal(plan.steps.length,0);
 assert.deepEqual(plan.triggers.map(t=>[t.target,t.steps[0].effects[0].target]),[['3','5'],['4','6']]);
});
test('empty timing and prohibited declarations',async()=>{
 assert.equal((await readPlan('')).steps.length,0);
 assert.equal((await readPlan('<!DOCTYPE root><root/>')).warnings.length,1);
});

// A minimal DOM stand-in exercises state/timer cleanup without launching a browser.
function element(){return {style:{visibility:'',opacity:'',pointerEvents:''},attrs:new Map(),children:[],setAttribute(k,v){this.attrs.set(k,v);},getAttribute(k){return this.attrs.get(k)??null;},removeAttribute(k){this.attrs.delete(k);},addEventListener(){},removeEventListener(){},querySelectorAll(){return this.children;}};}
async function player(plan){const {AnimationPlayer}=await import('../animation-player.js');const elements=new Map();const board={querySelector(selector){const id=selector.match(/"(\d+)"/)[1];if(!elements.has(id)){const wrapper=element();wrapper.children=[element(),element(),element()];elements.set(id,wrapper);}return elements.get(id);}};return {controller:new AnimationPlayer(board,plan),elements};}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const entry=(target,kind='appear',start=0,duration=0)=>({target,kind,start,duration,paragraph:null});
const planFor=effects=>({steps:effects.map(e=>({effects:[e]})),automatic:[],triggers:[]});
test('initial concealment, next, back, show-all and replay',async()=>{
 const {controller:c,elements}=await player(planFor([entry('3'),entry('4')]));
 const first=elements.get('3').children[0],second=elements.get('4').children[0];
 assert.equal(first.style.visibility,'hidden');assert.equal(second.style.visibility,'hidden');
 c.next();assert.equal(first.style.visibility,'visible');await wait(30);
 c.next();await wait(30);assert.equal(second.style.visibility,'visible');
 c.previous();assert.equal(second.style.visibility,'hidden');assert.equal(first.style.visibility,'visible');
 c.showAll();assert.equal(second.style.visibility,'');c.reset();assert.equal(first.style.visibility,'hidden');c.destroy();
});
test('last effect consumes rapid advances; reset cancels delayed effects',async()=>{
 const {controller:c,elements}=await player(planFor([entry('3','appear',80)]));
 assert.equal(c.next(),true);assert.equal(c.next(),true);
 c.reset();await wait(120);assert.equal(elements.get('3').children[0].style.visibility,'hidden');c.destroy();
});
test('exit objects start visible; destruction stops timers',async()=>{
 const {controller:c,elements}=await player(planFor([entry('3','disappear',60)]));
 assert.equal(elements.get('3').children[0].style.visibility,'');c.next();c.destroy();await wait(90);assert.equal(elements.get('3').children[0].style.visibility,'');
});
test('trigger A cannot reveal trigger B and replay resets both',async()=>{
 const p={steps:[],automatic:[],triggers:[{target:'1',steps:[{effects:[entry('3')]}]},{target:'2',steps:[{effects:[entry('4')]}]}]};
 const {controller:c,elements}=await player(p);c.trigger(c.triggers[0]);await wait(30);
 assert.equal(elements.get('3').children[0].style.visibility,'visible');assert.equal(elements.get('4').children[0].style.visibility,'hidden');c.reset();assert.equal(elements.get('3').children[0].style.visibility,'hidden');c.destroy();
});

const privateDir=process.env.PPTX_COMPARE_DIR;
test('local original course files: paragraph builds and exit fade', {skip:!privateDir},async()=>{
 const read=(file,slide)=>timing(PptxPackage.fromBytes(fs.readFileSync(path.join(privateDir,file))).text('ppt/slides/slide'+slide+'.xml'));
 const ch3=await readPlan(read('【50】Linux 应用编程 ch3.pptx',9));
 assert.equal(ch3.steps.length,7);assert.deepEqual(ch3.steps.map(s=>s.effects[0].paragraph.start),[0,1,2,3,4,5,6]);assert.ok(ch3.steps.every(s=>s.effects[0].target==='3'));assert.equal(ch3.warnings.length,0);
 const ch2=await readPlan(read('【49】Linux 应用编程 ch2.pptx',48));assert.equal(ch2.steps.length,5);assert.equal(ch2.warnings.length,0);
 const ch6=await readPlan(read('【49】Linux 应用编程 ch6.pptx',26));assert.equal(ch6.steps.length,1);assert.equal(ch6.steps[0].effects[0].target,'50');assert.equal(ch6.steps[0].effects[0].kind,'fade-out');assert.equal(ch6.steps[0].effects[0].duration,500);assert.equal(ch6.warnings.length,0);
 const ch1=await readPlan(read('【24】Linux 应用编程 ch1.pptx',16));const flight=ch1.steps[0].effects[0];assert.equal(flight.kind,'fly-in');assert.equal(flight.target,'4098');assert.equal(flight.duration,500);assert.equal(flight.motion.x.from,'1+#ppt_w/2');assert.equal(flight.motion.x.to,'#ppt_x');assert.equal(flight.motion.y.from,'#ppt_y');assert.equal(ch1.warnings.length,0);
});

test('fly preserves source coordinates and duration; complex coordinates fall back visibly',async()=>{
 const xml=timing((await sample()).text('ppt/slides/slide9.xml'));
 const plan=await readPlan(xml),e=plan.steps[0].effects[0];
 assert.equal(e.kind,'fly-in');assert.equal(e.duration,500);assert.equal(e.motion.x.from,'1+#ppt_w/2');assert.equal(plan.warnings.length,0);
 const complex=await readPlan(xml.replace('1+#ppt_w/2','evil(#ppt_w)'));
 assert.equal(complex.steps[0].effects[0].kind,'appear');assert.equal(complex.warnings.length,1);
});
test('coordinate parser allows arithmetic only',async()=>{
 const {coordinate}=await import('../fly-motion.js');const vars={'#ppt_w':.4,'#ppt_h':.2,'#ppt_x':.5,'#ppt_y':.5};
 assert.equal(coordinate('1 + #ppt_w / 2',vars),1.2);assert.equal(coordinate('-(#ppt_h / 2)',vars),-.1);
 for(const bad of ['alert(1)','globalThis.x=1','1/0','#unknown','1;2','((1)','1e309',''])assert.throws(()=>coordinate(bad,vars));
});
test('fly from each edge and a corner ends at original position',async()=>{
 const {flyFrames}=await import('../fly-motion.js');const box={x:600,y:150,width:300,height:200,slideWidth:960,slideHeight:540};
 for(const [x,y,expected] of [['1+#ppt_w/2','#ppt_y','360px 0px'],['-#ppt_w/2','#ppt_y','-900px 0px'],['#ppt_x','-#ppt_h/2','0px -350px'],['#ppt_x','1+#ppt_h/2','0px 390px'],['1+#ppt_w/2','-#ppt_h/2','360px -350px']]){
  const frames=flyFrames({x:{from:x,to:'#ppt_x'},y:{from:y,to:'#ppt_y'}},box);
  assert.equal(frames[0].translate,expected);assert.equal(frames[1].translate,'0px 0px');
 }
});

test('fly playback preserves source transform and cancels on replay',async()=>{
 const e={...entry('3','fly-in',0,500),motion:{x:{from:'1+#ppt_w/2',to:'#ppt_x'},y:{from:'#ppt_y',to:'#ppt_y'}}};
 const {controller:c,elements}=await player(planFor([e]));
 c.board.style={width:'960px',height:'540px'};c.board.getBoundingClientRect=()=>({left:0,top:0,width:480,height:270});
 const animations=[];const before=global.matchMedia;global.matchMedia=()=>({matches:false});
 try{
  for(const el of elements.get('3').children){
   el.style.transform='rotate(20deg)';el.getBoundingClientRect=()=>({left:300,top:75,right:450,bottom:175,width:150,height:100});
   el.animate=(frames,options)=>{const a={frames,options,cancelled:false,cancel(){this.cancelled=true;}};animations.push(a);return a;};
  }
  c.next();assert.equal(animations.length,3);assert.equal(animations[0].frames[0].translate,'360px 0px');assert.equal(animations[0].options.duration,500);
  assert.equal(elements.get('3').children[0].style.transform,'rotate(20deg)');
  c.reset();assert.ok(animations.every(a=>a.cancelled));assert.equal(elements.get('3').children[0].style.visibility,'hidden');
 }finally{c.destroy();if(before===undefined)delete global.matchMedia;else global.matchMedia=before;}
});
