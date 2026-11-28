const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(require('node:path').resolve(__dirname,'../classroom/static/app.js'),'utf8');
async function fixture(){
  let url='http://192.168.1.20:4192/',offline=false,race=false,requests=[],messages=[],interval;
  const context={URLSearchParams,AbortController,setTimeout,clearTimeout,
    location:{search:'?mode=join'},document:{body:{dataset:{view:'embedded'}}},
    window:{parent:{postMessage:m=>messages.push(m)},addEventListener(){}},
    setInterval:f=>{interval=f;},fetch:async path=>{
      requests.push(path);if(offline)throw Error('offline');
      if(path==='/api/config')return {ok:true,json:async()=>({student_url:url})};
      assert.equal(path,'/api/join-qr.svg');
      if(race){race=false;url='http://192.168.1.30:4192/';}
      return {ok:true,text:async()=>'<svg xmlns="http://www.w3.org/2000/svg"></svg>'};
    }};
  vm.runInNewContext(app,context);
  for(let i=0;i<10&&!interval;i++)await new Promise(setImmediate);
  assert.equal(messages.at(-1).url,url);assert(messages.at(-1).ok);
  url='http://192.168.1.21:4192/';await interval();assert.equal(messages.at(-1).url,url);
  offline=true;await interval();assert.equal(messages.at(-1).ok,false);
  offline=false;await interval();assert.equal(messages.at(-1).ok,true);
  race=true;await interval();assert.equal(messages.at(-1).ok,false);
  await interval();assert.equal(messages.at(-1).url,url);
  assert(requests.every(p=>['/api/config','/api/join-qr.svg'].includes(p)));
  console.log('PASS join bridge: startup, address change, outage, recovery, mid-read address race, read-only API scope.');
}
fixture().catch(error=>{console.error(error);process.exitCode=1;});
