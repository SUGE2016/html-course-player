const {test}=require('node:test');
const assert=require('node:assert/strict');
function media(){return {paused:true,ended:false,currentTime:0,src:'blob:example',loaded:0,listeners:new Map(),pause(){this.paused=true;},async play(){this.paused=false;},load(){this.loaded++;},addEventListener(n,f){this.listeners.set(n,f);},removeEventListener(n){this.listeners.delete(n);},removeAttribute(n){if(n==='src')this.src='';},querySelectorAll(){return [];}};}
async function mount(elements,onChange,onError){const {SlideMedia}=await import('../media-player.js');return new SlideMedia(elements,onChange,onError);}
test('play, pause, resume and replay from zero',async()=>{
 const m=media(),s=await mount([m]);assert.equal(m.autoplay,false);assert.equal(m.controls,true);
 await s.toggle(m);assert.equal(m.paused,false);m.currentTime=4;s.toggle(m);assert.equal(m.paused,true);assert.equal(m.currentTime,4);
 await s.toggle(m);assert.equal(m.currentTime,4);await s.play(m,true);assert.equal(m.currentTime,0);assert.equal(m.paused,false);s.destroy();
});
test('slide disposal pauses, resets, releases sources and removes listeners',async()=>{
 const a=media(),v=media(),s=await mount([a,v]);await s.play(a);await s.play(v);a.currentTime=3;v.currentTime=7;
 s.destroy();for(const m of [a,v]){assert.equal(m.paused,true);assert.equal(m.currentTime,0);assert.equal(m.src,'');assert.equal(m.loaded,1);assert.equal(m.listeners.size,0);}
 s.destroy();assert.equal(v.loaded,1);
});
test('reset pauses without releasing sources so the same page can replay',async()=>{
 const m=media(),s=await mount([m]);await s.play(m);m.currentTime=5;s.reset();assert.equal(m.paused,true);assert.equal(m.currentTime,0);assert.equal(m.src,'blob:example');await s.play(m,true);assert.equal(m.paused,false);s.destroy();
});
test('a late play promise cannot restart disposed slide media',async()=>{
 const m=media();let complete;m.play=()=>new Promise(resolve=>{complete=()=>{m.paused=false;resolve();};});
 const s=await mount([m]);const pending=s.play(m);s.destroy();complete();await pending;assert.equal(m.paused,true);assert.equal(m.currentTime,0);
});
test('playback failures are reported without unhandled rejections',async()=>{
 const m=media(),errors=[];m.play=async()=>{throw new Error('decode failed');};const s=await mount([m],()=>{},message=>errors.push(message));await s.play(m);assert.equal(errors.length,1);s.destroy();
});
