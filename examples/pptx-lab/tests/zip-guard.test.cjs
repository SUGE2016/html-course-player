const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const context=vm.createContext({Uint8Array,DataView});
vm.runInContext(fs.readFileSync(path.join(root,'zip-guard.js'),'utf8'),context);
const inspect=context.PptxZipGuard.inspect;

// Tiny, entirely in-memory malformed fixtures; no large allocations or files.
function local(name,data,{unpacked=data.length,flags=0}={}) {
  const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50);header.writeUInt16LE(flags,6);
  header.writeUInt32LE(data.length,18);header.writeUInt32LE(unpacked,22);header.writeUInt16LE(Buffer.byteLength(name),26);
  return Buffer.concat([header,Buffer.from(name),data]);
}
function archive(records) {
  const locals=[],central=[];let offset=0;
  for(const r of records) {
    const payload=local(r.name,r.data,r),head=Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50);head.writeUInt16LE(r.flags||0,8);head.writeUInt32LE(r.data.length,20);
    head.writeUInt32LE(r.unpacked??r.data.length,24);head.writeUInt16LE(Buffer.byteLength(r.name),28);head.writeUInt32LE(r.offset??offset,42);
    central.push(head,Buffer.from(r.name));locals.push(payload);
    if(r.flags&8){const descriptor=Buffer.alloc(16);descriptor.writeUInt32LE(0x08074b50);descriptor.writeUInt32LE(r.data.length,8);descriptor.writeUInt32LE(r.unpacked??r.data.length,12);locals.push(descriptor);offset+=descriptor.length;}
    offset+=payload.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(records.length,8);end.writeUInt16LE(records.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,directory,end]);
}
test('stored lengths cannot understate allocations, before the decoder is called',()=>{
  const bad=archive([{name:'a',data:Buffer.alloc(16384),unpacked:0},{name:'b',data:Buffer.alloc(0),offset:0}]);
  assert.throws(()=>inspect(bad,{maxBytes:1024}),/长度不一致/);
  let calls=0;const messages=[];
  const worker=vm.createContext({Uint8Array,DataView,performance,URL:{},PPTXjs:{PptxPackage:{fromBytes(){calls++;}}},postMessage:m=>messages.push(m),importScripts(){}});
  worker.self=worker;vm.runInContext(fs.readFileSync(path.join(root,'zip-guard.js'),'utf8'),worker);
  vm.runInContext(fs.readFileSync(path.join(root,'worker.js'),'utf8'),worker);
  worker.onmessage({data:{bytes:bad}});assert.equal(calls,0);assert.equal(messages[0].type,'error');
});
test('rejects repeated references, duplicate names and overlapping data',()=>{
  assert.throws(()=>inspect(archive([{name:'a',data:Buffer.alloc(8)},{name:'a',data:Buffer.alloc(8),offset:0}])),/重复/);
  assert.throws(()=>inspect(archive([{name:'a',data:Buffer.alloc(8)},{name:'a',data:Buffer.alloc(8)}])),/重复/);
  const nested=local('b',Buffer.from('test'));
  const overlap=archive([{name:'a',data:nested},{name:'b',data:Buffer.from('test'),offset:31}]);
  assert.throws(()=>inspect(overlap),/重叠/);
});
test('bounds aggregate bytes, entries, input and local/central directory consistency',()=>{
  const good=archive([{name:'a',data:Buffer.alloc(8)},{name:'b',data:Buffer.alloc(8)}]);
  assert.equal(inspect(good).bytes,16);
  assert.throws(()=>inspect(good,{maxBytes:15}),/上限/);
  assert.throws(()=>inspect(good,{maxEntries:1}),/条目数/);
  assert.throws(()=>inspect(good,{maxInputBytes:10}),/长度/);
  const localMismatch=Buffer.from(good);localMismatch.writeUInt32LE(9,22);
  assert.throws(()=>inspect(localMismatch),/本地长度/);
  const outside=Buffer.from(good),central=outside.readUInt32LE(outside.length-6);
  outside.writeUInt32LE(outside.length-10,central+42);assert.throws(()=>inspect(outside),/文件头/);
  const zip64=Buffer.from(good);zip64.writeUInt32LE(0xffffffff,central+24);assert.throws(()=>inspect(zip64),/ZIP64/);
  assert.throws(()=>inspect(good.subarray(0,good.length-3)),/目录/);
});
test('accepts ordinary compressed, stored and streaming descriptor entries',async()=>{
  const {zipSync}=await import('fflate');
  for(const level of [0,6])assert.equal(inspect(zipSync({'a.txt':Buffer.from('ordinary data')},{level})).bytes,13);
  const streaming=archive([{name:'a',data:Buffer.alloc(12),flags:8}]);assert.equal(inspect(streaming).bytes,12);
  const broken=Buffer.from(streaming);broken.writeUInt32LE(99,31+12+8);assert.throws(()=>inspect(broken),/描述符/);
});
