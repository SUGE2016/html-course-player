export function createSharedPlayer({onReturn,onReport,onPage,onSettings}) {
  let frame=null, deck, title, settings=null, index=0;
  function close() {
    // Explicit teardown before detachment; pagehide alone is not reliable for iframes.
    frame?.contentWindow?.PptxHost?.dispose();
    frame?.remove();frame=null;
    document.querySelector('main').inert=false;document.querySelector('.topbar').inert=false;
  }
  function open(value,name,config=null,page=0) {
    close();deck=value;title=name;settings=config;index=page;
    frame=document.createElement('iframe');frame.id='shared-player';frame.title='公共课件播放器';
    frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:#f4f7fa;z-index:80';
    frame.src='/player-host.html';document.body.append(frame);
    document.querySelector('main').inert=true;document.querySelector('.topbar').inert=true;
  }
  window.addEventListener('message',event=>{
    if(!frame || event.source!==frame.contentWindow || event.origin!==location.origin)return;
    const data=event.data;
    if(data?.type==='pptx:ready')frame.contentWindow.postMessage({type:'pptx:deck',deck,title,settings,index},location.origin);
    if(data?.type==='pptx:return'){close();onReturn();}
    if(data?.type==='pptx:report')onReport();
    if(data?.type==='pptx:page'){index=data.index;onPage(index);}
    if(data?.type==='pptx:settings'){settings=data.settings;onSettings(settings);open(deck,title,settings,data.index);}
  });
  return {open,close,navigate(page){frame?.contentWindow.postMessage({type:'pptx:navigate',index:page},location.origin);},get active(){return !!frame;}};
}
