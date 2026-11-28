const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createServer}=require('../server.cjs');

test('shared host serves only declared player assets; source deck cannot leave its frame',async()=>{
  const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  try{
    for(const url of ['/player.html','/player-host.html','/player-host.js','/shared-player.js','/player/adapters/pptx.mjs','/player/plugins/classroom.js','/player/plugins/zoom-controls.js','/player/player.js'])assert.equal((await fetch(origin+url)).status,200,url);
    const host=await fetch(origin+'/player-host.html');assert.match(host.headers.get('content-security-policy'),/frame-src 'self' blob: http:\/\/127.0.0.1:\*/);
    assert.match(host.headers.get('content-security-policy'),/connect-src 'none'/);
    assert.match((await fetch(origin+'/player/adapters/pptx.mjs')).headers.get('content-type'),/javascript/);
    for(const url of ['/player/serve.cjs','/questions.example.json','/classroom/data/classroom.sqlite3','/player/../package.json'])assert.equal((await fetch(origin+url)).status,404,url);
    assert.equal((await fetch(origin+'/player.html',{method:'POST',body:'PPTX'})).status,405);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('question settings are explicit page mappings to a local teacher service',async()=>{
  const {validateSettings}=await import('../player-settings.js');
  const value=JSON.parse(fs.readFileSync(path.join(__dirname,'../interaction.example.json'),'utf8'));
  assert.deepEqual(validateSettings(value,10),value);
  for(const origin of ['https://example.com','http://127.0.0.1.evil.test','http://user@localhost:4291','http://localhost:4291/path'])assert.throws(()=>validateSettings({...value,origin},10));
  for(const point of [[0,'x','Q'],[11,'x','Q'],[3,'x"]','Q'],[3,'x','']])assert.throws(()=>validateSettings({...value,points:[point]},10));
});

test('adapter destroys old media before removing a page and ignores detached load callbacks',async()=>{
  const {PptxAdapter}=await import('../../../player/adapters/pptx.mjs');
  const oldDocument=global.document,events=[];
  global.document={createElement(){return {style:{},setAttribute(){},remove(){events.push('remove');}};}};
  try{
    const adapter=new PptxAdapter({deck:{width:1280,height:720,slides:[{title:'one',animation:{steps:[],triggers:[]}}]}});
    adapter.mount({append(){}},0);const stale=adapter.frame.onload;
    assert.equal(adapter.next(),true); // Wait for render rather than skipping an unseen animation.
    adapter.media={destroy(){events.push('media');}};adapter.animation={destroy(){events.push('animation');}};
    adapter.unmount();assert.deepEqual(events,['media','animation','remove']);
    assert.doesNotThrow(()=>stale());assert.equal(adapter.frame,null);
    adapter.destroy();adapter.destroy();
  }finally{global.document=oldDocument;}
});
