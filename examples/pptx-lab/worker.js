importScripts('/vendor/pptxjs.umd.js');
importScripts('/zip-guard.js');
// The worker can load bundled scripts; its CSP prohibits fetch/XHR/WebSocket.
const MAX_BYTES = 256 * 1024 * 1024;
self.onmessage = event => {
 try {
  const started=performance.now();
  PptxZipGuard.inspect(event.data.bytes,{maxBytes:MAX_BYTES,maxEntries:12000});
  const media=[];
  URL.createObjectURL = blob => {const url='blob:pptx-lab-pending-'+media.length;media.push({url,blob});return url;};
  const pkg=PPTXjs.PptxPackage.fromBytes(event.data.bytes,{maxUncompressedSize:MAX_BYTES,maxEntries:12000});
  const parts=pkg.list();
  if(parts.some(p=>/vbaProject|activeX\//i.test(p))) throw new Error('该文件含宏或 ActiveX 对象，请在本机另存为普通 PPTX 后打开。');
  const slides=PPTXjs.listSlides(pkg);
  if(!slides.length) throw new Error('未找到可读取的幻灯片。');
  if(slides.length>500) throw new Error('本次验证最多支持 500 页，请拆分后打开。');
  const reports=[];
  function decodeText(raw) {
   return raw.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
  }
  const manifest=slides.map(s=>{
   const xml=pkg.text(s.file)||'';
   const rel=pkg.text(s.file.replace(/([^/]+)$/,'_rels/$1.rels'))||'';
   const flags=[];
   const timing=xml.match(/<(?:\w+:)?timing\b[\s\S]*?<\/(?:\w+:)?timing>/)?.[0];
   const rootAttributes=xml.match(/<(?:\w+:)?sld\b([^>]*)>/)?.[1]||' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
   const timingXml=timing?'<root'+rootAttributes+'>'+timing+'</root>':'';
   if(/<(?:\w+:)?transition[\s>]/.test(xml)) flags.push('含页面切换效果：当前不还原原转场。');
   if(/TargetMode\s*=\s*["']External["']/.test(rel)) flags.push('含外部链接或资源：已禁用外部加载与链接跳转。');
   if(/<(?:\w+:)?oleObj[\s>]/.test(xml)) flags.push('含嵌入对象：请对照原件检查。');
   if(s.hidden) flags.push('原文件隐藏页：目录中保留，当前也可预览。');
   const texts=Array.from(xml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g),m=>decodeText(m[1]));
   return {number:s.number,title:(texts.find(t=>t.trim())||'未命名页面').slice(0,100),flags,hidden:s.hidden,timingXml};
  });
  const externalParts=parts.filter(p=>p.endsWith('.rels')&&/TargetMode\s*=\s*["']External["']/.test(pkg.text(p)||'')).length;
  if(externalParts) reports.push('文档存在 '+externalParts+' 个含外部关系的资源清单；本页不会加载外部资源。');
  if(parts.some(p=>/\.(emf|wmf)$/i.test(p))) reports.push('含 EMF/WMF 图片，浏览器可能无法显示；请对照原件检查。');
  const result=PPTXjs.renderPresentation(pkg,{
    externalMedia:false,mediaProcess:true,themeProcess:true,skipHiddenSlides:false,
    onWarning:w=>{if(reports.length<80)reports.push(String(w.message||w));},
    onProgress:(done,total)=>self.postMessage({type:'progress',done,total})
  });
  const payload={width:result.width,height:result.height,css:result.css,baseCss:PPTXjs.BASE_CSS,
    slides:result.slides.map((s,i)=>({...manifest[i],html:s.html,error:s.error?String(s.error.message):null})),
    reports:[...new Set(reports)],elapsed:performance.now()-started,media};
  // Speaker notes and original bytes are never posted to the rendering frame.
  self.postMessage({type:'result',payload});
 }catch(e){self.postMessage({type:'error',message:e?.message||'无法解析此文件'});}
};
