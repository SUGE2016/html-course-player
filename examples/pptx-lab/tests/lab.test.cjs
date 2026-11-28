const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const {createServer}=require('../server.cjs');
const root=path.resolve(__dirname,'..');

async function fixture(){
 const file=path.join(root,'sample.js');
 const source=fs.readFileSync(file,'utf8').replace('/vendor/fflate.js',pathToFileURL(path.join(root,'node_modules/fflate/esm/browser.js')).href).replace('./sample-video.js',pathToFileURL(path.join(root,'sample-video.js')).href);
 const sample=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 return sample.buildSampleBytes();
}
function parse(bytes){
 const messages=[];
 const context=vm.createContext({Uint8Array,Uint16Array,Uint32Array,Int32Array,ArrayBuffer,DataView,TextDecoder,TextEncoder,Blob,URL:class extends URL {},performance,atob,btoa,console,setTimeout,clearTimeout});
 context.self=context;
 context.postMessage=m=>messages.push(m);
 context.importScripts=src=>vm.runInContext(fs.readFileSync(path.join(root,src==='/zip-guard.js'?'zip-guard.js':'node_modules/@meshesha/pptxjs/dist/pptxjs.umd.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(root,'worker.js'),'utf8'),context);
 context.onmessage({data:{bytes}});
 return messages.at(-1);
}
test('sample: ten ordered slides, animations and embedded audio/video blobs',async()=>{
 const result=parse(await fixture());
 assert.equal(result.type,'result',result.message);
 assert.equal(result.payload.slides.length,10);
 assert.ok(result.payload.width>0 && result.payload.height>0);
 assert.equal(result.payload.slides.filter(s=>s.timingXml).length,5);
 assert.ok(result.payload.slides.every(s=>!s.error));
 assert.match(result.payload.slides[6].html,/<audio/);
 assert.ok(result.payload.media.some(m=>m.blob.type.startsWith('audio/')));
 assert.match(result.payload.slides[9].html,/<video/);
 assert.ok(result.payload.media.some(m=>m.blob.type==='video/mp4'));
});
test('invalid ZIP is rejected',()=>assert.equal(parse(new Uint8Array([1,2,3,4])).type,'error'));
test('macro parts are rejected before rendering',async()=>{
 const {unzipSync,zipSync}=await import('fflate');
 const parts=unzipSync(await fixture());parts['ppt/vbaProject.bin']=new Uint8Array([0]);
 const result=parse(zipSync(parts));assert.equal(result.type,'error');assert.match(result.message,/宏/);
});
test('server serves only static assets and rejects writes or foreign hosts',async()=>{
 const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  const page=await fetch(base);assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/connect-src 'none'/);
  assert.equal((await fetch(base+'/worker.js')).status,200);
  assert.equal((await fetch(base+'/package.json')).status,404);
  assert.equal((await fetch(base+'/upload',{method:'POST',body:'test'})).status,405);
  const status=await new Promise((resolve,reject)=>require('node:http').get(base,{headers:{Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject));
  assert.equal(status,403);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
