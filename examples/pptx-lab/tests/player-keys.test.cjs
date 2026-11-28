const {test}=require('node:test');
const assert=require('node:assert/strict');
const plain={closest:()=>null};
const button={closest:selector=>selector.includes('button')?{}:null};
const input={closest:selector=>selector.includes('input')?{}:null};
test('arrows keep working on playback buttons while space preserves button activation',async()=>{
  const {presentationAction:action}=await import('../player-keys.js');
  for(const target of [plain,button]){
    assert.equal(action({key:'ArrowRight',target},true),'next');
    assert.equal(action({key:'ArrowLeft',target},true),'previous');
    assert.equal(action({key:'Home',target},true),'first');
  }
  assert.equal(action({key:' ',target:button},true),null);
  assert.equal(action({key:' ',target:plain},true),'next');
  for(const extra of [{},{ctrlKey:true},{altKey:true},{metaKey:true},{defaultPrevented:true}])assert.equal(action({key:'ArrowRight',target:input,...extra},true),null);
  assert.equal(action({key:'ArrowRight',target:button},false),null);
});
test('closing navigation restores slide focus; open search and unrelated focus stay untouched',async()=>{
  const {restoreNavigationFocus:restore}=await import('../player-keys.js');
  let open=true,focus=input,calls=0;
  const doc={get activeElement(){return focus;}},root={focus(options){assert.equal(options.preventScroll,true);focus=plain;calls++;}};
  const nav={classList:{contains(){return open;}},contains(el){return el===input;}};
  restore(doc,root,nav);assert.equal(calls,0);
  open=false;restore(doc,root,nav);assert.equal(calls,1);assert.equal(focus,plain);
  restore(doc,root,nav);assert.equal(calls,1);
});
