/* Offline course player. Course HTML and widgets remain in each course package. */
(() => {
  const cfg = window.COURSE_CONFIG || {};
  const items = typeof slides === 'undefined' ? null : slides;
  if (cfg.title) document.title = cfg.title;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  if (items) document.querySelector('.slides').innerHTML = items.map((slide, index) => {
    if (index === 0 && cfg.cover) return cfg.cover;
    return `<section${cfg.slideGroups ? ` data-group="${escape(slide.group)}"` : ''}><h2>${slide.title}</h2>${slide.html}</section>`;
  }).join('');
  const ui = document.createElement('div');
  ui.className = 'course-player-ui';
  ui.innerHTML = `<button id="jump-toggle" class="jump-toggle" type="button" aria-controls="jump-panel" aria-expanded="false">页面导航 <kbd>G</kbd></button>
    <aside id="jump-panel" class="jump-panel" aria-hidden="true" aria-label="页面导航"><div class="jump-head"><div><strong>快速跳转</strong><span>输入页码或标题，也可以直接选择页面</span></div><button id="jump-close" type="button" aria-label="关闭页面导航">×</button></div><input id="jump-search" type="search" placeholder="${escape(cfg.searchPlaceholder || '输入页码或标题')}" autocomplete="off"><nav id="jump-list" class="jump-list"></nav></aside><div id="jump-mask" class="jump-mask" hidden></div>
    <div id="image-lightbox" class="image-lightbox" hidden aria-hidden="true"><button type="button" aria-label="关闭大图">×</button><img alt="放大的课件图片"></div>`;
  const terminal = cfg.plugins?.terminal;
  if (terminal) ui.insertAdjacentHTML('beforeend', `<button id="terminal-toggle" class="terminal-toggle" type="button" aria-controls="terminal-overlay" aria-expanded="false">WSL终端 <kbd>Alt+T</kbd></button><div id="terminal-overlay" class="terminal-overlay" hidden aria-hidden="true"><header><div><strong>${escape(terminal.title || '本机 WSL 终端')}</strong><span>${escape(terminal.subtitle || '本地交互终端')}</span></div><button id="terminal-close" type="button">返回课件</button></header><iframe id="terminal-frame" title="本机WSL终端" data-src="${escape(terminal.url || 'http://127.0.0.1:7681/')}" allow="clipboard-read; clipboard-write"></iframe></div>`);
  document.body.append(ui);
  const sections = [...document.querySelectorAll('.slides > section')];
  const jump = ui.querySelector('#jump-panel'), search = ui.querySelector('#jump-search'), list = ui.querySelector('#jump-list'), toggle = ui.querySelector('#jump-toggle'), mask = ui.querySelector('#jump-mask');
  const titleAt = index => sections[index].querySelector('h1,h2')?.textContent.trim() || `第${index+1}页`;
  const groups = cfg.groups || [...new Set(items?.map(s => s.group || '全部页面') || ['全部页面'])].map(title => ({title, indices: sections.map((_,i) => !items || (items[i].group || '全部页面') === title ? i : -1).filter(i => i >= 0)}));
  for (const group of groups) {
    const wrapper = document.createElement('section'); wrapper.className = 'jump-group';
    const heading = document.createElement('h3'); heading.textContent = group.title; wrapper.append(heading);
    const indices = group.indices || Array.from({length:group.to-group.from+1},(_,n) => n+group.from);
    for (const index of indices.filter(i => i < sections.length)) {
      const button = document.createElement('button'); button.type='button'; button.dataset.slide=String(index); button.dataset.search=`${index+1} ${titleAt(index)} ${group.title}`.toLowerCase();
      button.innerHTML=`<span>${String(index+1).padStart(2,'0')}</span><span>${escape(titleAt(index))}</span>`;
      button.addEventListener('click',() => {Reveal.slide(index); closeNavigation();}); wrapper.append(button);
    }
    list.append(wrapper);
  }
  function filter() {
    const query=search.value.trim().toLowerCase(); let count=0;
    list.querySelectorAll('.jump-group').forEach(group => {let visible=0; group.querySelectorAll('button').forEach(button => {button.hidden=!!query&&!button.dataset.search.includes(query); if(!button.hidden)visible++;});group.hidden=!visible;count+=visible;});
    list.querySelector('.jump-empty')?.remove();
    if(!count){const empty=document.createElement('p');empty.className='jump-empty';empty.textContent='没有匹配页面';list.append(empty);}
  }
  function updateActive() {list.querySelectorAll('button[data-slide]').forEach(button => button.classList.toggle('active',Number(button.dataset.slide)===Reveal.getIndices().h));}
  function openNavigation() {jump.classList.add('open');jump.setAttribute('aria-hidden','false');toggle.setAttribute('aria-expanded','true');mask.hidden=false;search.value='';filter();updateActive();search.focus();}
  function closeNavigation() {jump.classList.remove('open');jump.setAttribute('aria-hidden','true');toggle.setAttribute('aria-expanded','false');mask.hidden=true;search.value='';filter();}
  toggle.addEventListener('click',openNavigation);ui.querySelector('#jump-close').addEventListener('click',closeNavigation);mask.addEventListener('click',closeNavigation);search.addEventListener('input',filter);
  search.addEventListener('keydown',event => {if(event.key!=='Enter')return; const n=Number(search.value.trim());if(/^\d+$/.test(search.value.trim())&&n>=1&&n<=sections.length){Reveal.slide(n-1);closeNavigation();}else list.querySelector('.jump-group:not([hidden]) button:not([hidden])')?.click();});
  const lightbox=ui.querySelector('#image-lightbox'),image=lightbox.querySelector('img');
  function closeImage(){lightbox.hidden=true;lightbox.setAttribute('aria-hidden','true');image.removeAttribute('src');}
  document.querySelectorAll('.zoomable-image').forEach(button => button.addEventListener('click',() => {image.src=button.dataset.zoomSrc;lightbox.hidden=false;lightbox.setAttribute('aria-hidden','false');}));
  lightbox.querySelector('button').addEventListener('click',closeImage);lightbox.addEventListener('click',event => {if(event.target===lightbox)closeImage();});
  window.addEventListener('keydown',event => {
    const editing=event.target.closest('input,textarea,select,[contenteditable]');
    if(event.key==='Escape'&&!lightbox.hidden){event.preventDefault();event.stopImmediatePropagation();closeImage();}
    else if(event.key==='Escape'&&jump.classList.contains('open')){event.preventDefault();event.stopImmediatePropagation();closeNavigation();}
    else if(!editing&&!event.ctrlKey&&!event.altKey&&event.key.toLowerCase()==='g'){event.preventDefault();jump.classList.contains('open')?closeNavigation():openNavigation();}
  },true);
  Reveal.initialize({width:1280,height:720,margin:0,controls:true,progress:true,history:true,center:false,hash:true,slideNumber:'c/t',transition:'fade',backgroundTransition:'fade',...cfg.reveal,plugins:[RevealHighlight]});
  Reveal.on('slidechanged',updateActive); Reveal.on('ready',updateActive);updateActive();
  if(new URLSearchParams(location.search).get('nav')==='open')openNavigation();
  window.CoursePlayer={version:'0.2.0',config:cfg,openNavigation,closeNavigation};
  // Compact QR floats in free space; expansion alone reserves a separate rail.
  const join=cfg.plugins?.joinQR ?? cfg.plugins?.classroom;
  if(join && join.enabled!==false) {
    let origin;
    try { const u=new URL(join.origin);if(!['http:','https:'].includes(u.protocol))return;origin=u.origin; } catch {return;}
    const stage=document.createElement('div');stage.className='course-stage';
    const deck=document.querySelector('.reveal');deck.before(stage);stage.append(deck);
    document.documentElement.classList.add('course-has-join');
    const rail=document.createElement('aside');rail.className='course-join';rail.setAttribute('aria-label','学生接入');
    rail.innerHTML='<button class="course-join-toggle" type="button" aria-expanded="false" aria-label="放大学生接入二维码"><strong>课堂作答</strong><img hidden alt="学生接入二维码"><span class="course-join-status" role="status">正在连接…</span><span class="course-join-hint">点击放大</span></button><p class="course-join-address" aria-label="学生接入地址"></p><p class="course-join-help">同一局域网<br>电脑输入地址 / 手机扫码</p><button class="course-join-retry" type="button" hidden>重新连接</button>';
    rail.insertAdjacentHTML('afterbegin','<button class="course-join-collapse" type="button" hidden>收起二维码</button>');
    const bridge=document.createElement('iframe');bridge.hidden=true;bridge.title='学生接入地址同步';bridge.tabIndex=-1;
    document.body.append(rail,bridge);
    const button=rail.querySelector('.course-join-toggle'),collapse=rail.querySelector('.course-join-collapse'),qr=rail.querySelector('img'),status=rail.querySelector('.course-join-status'),address=rail.querySelector('.course-join-address'),retry=rail.querySelector('.course-join-retry');
    let expanded=false,lastMessage=Date.now(),currentUrl='',pendingImage=null;
    let placementFrame=0;
    function placeCompact(){
      placementFrame=0;if(expanded)return;
      const width=rail.offsetWidth,height=rail.offsetHeight,gap=10,edge=12;
      const obstacles=[];
      const add=rect=>{if(rect.width>0&&rect.height>0&&rect.right>0&&rect.bottom>0&&rect.left<innerWidth&&rect.top<innerHeight)obstacles.push(rect);};
      const visible=element=>{const s=getComputedStyle(element);return s.display!=='none'&&s.visibility==='visible'&&s.opacity!=='0'&&!element.closest('[hidden],[aria-hidden="true"]');};
      const slide=Reveal.getCurrentSlide();
      const dialogOpen=[...document.querySelectorAll('.classroom-window,.jump-panel.open')].some(visible);
      if(slide&&!dialogOpen){
        const walker=document.createTreeWalker(slide,NodeFilter.SHOW_TEXT);
        while(walker.nextNode()){
          const node=walker.currentNode;
          if(!node.textContent.trim()||!visible(node.parentElement))continue;
          const range=document.createRange();range.selectNodeContents(node);for(const rect of range.getClientRects())add(rect);
        }
        slide.querySelectorAll('img,svg,canvas,video,iframe,button,input,select,pre,table').forEach(element=>{if(visible(element))add(element.getBoundingClientRect());});
        // Borders are painted content too, including full-width heading dividers.
        slide.querySelectorAll('*').forEach(element=>{
          if(!visible(element))return;
          const style=getComputedStyle(element),r=element.getBoundingClientRect();
          if(!r.width||!r.height)return;
          const sx=r.width/(element.offsetWidth||r.width),sy=r.height/(element.offsetHeight||r.height);
          for(const side of ['Top','Bottom','Left','Right']){
            const size=parseFloat(style['border'+side+'Width']);
            const color=style['border'+side+'Color'];
            if(!size||style['border'+side+'Style']==='none'||color==='transparent'||color==='rgba(0, 0, 0, 0)')continue;
            const horizontal=side==='Top'||side==='Bottom',thickness=size*(horizontal?sy:sx);
            const left=side==='Right'?r.right-thickness:r.left,top=side==='Bottom'?r.bottom-thickness:r.top;
            add({left,top,right:horizontal?r.right:left+thickness,bottom:horizontal?top+thickness:r.bottom,width:horizontal?r.width:thickness,height:horizontal?thickness:r.height});
          }
          if(element.tagName==='HR')add(r);
        });
      }
      document.querySelectorAll('.classroom-window,.classroom-toolbar,.viewport-controls,.jump-panel.open,.reveal .controls,.reveal .slide-number').forEach(element=>{if(visible(element))add(element.getBoundingClientRect());});
      const maxX=Math.max(edge,innerWidth-width-edge),maxY=Math.max(edge,innerHeight-height-edge);
      const candidates=[{x:maxX,y:edge}];
      for(let y=edge;y<=maxY;y+=20)for(let x=maxX;x>=edge;x-=20)candidates.push({x,y});
      candidates.sort((a,b)=>(maxX-a.x)+a.y-((maxX-b.x)+b.y));
      const fits=({x,y})=>!obstacles.some(r=>x<r.right+gap&&x+width>r.left-gap&&y<r.bottom+gap&&y+height>r.top-gap);
      const position=candidates.find(fits)||{x:maxX,y:edge};
      rail.style.left=position.x+'px';rail.style.top=position.y+'px';rail.style.right='auto';
      rail.dataset.placement=fits(position)?'clear':'crowded';
    }
    function schedulePlacement(){if(!placementFrame)placementFrame=requestAnimationFrame(placeCompact);}
    const placementObserver=new MutationObserver(records=>{if(records.some(record=>!rail.contains(record.target)))schedulePlacement();});
    placementObserver.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','hidden','style','aria-hidden']});
    new ResizeObserver(schedulePlacement).observe(rail);
    window.addEventListener('resize',schedulePlacement);
    deck.addEventListener('load',schedulePlacement,true);
    deck.addEventListener('transitionend',schedulePlacement);
    Reveal.on('slidechanged',schedulePlacement);Reveal.on('ready',schedulePlacement);
    function expand(value){
      expanded=value;document.documentElement.classList.toggle('course-join-expanded',value);
      button.setAttribute('aria-expanded',String(value));button.setAttribute('aria-label',value?'收起学生接入二维码':'放大学生接入二维码');
      collapse.hidden=!value;rail.querySelector('.course-join-hint').hidden=value;
      // This also exits viewport zoom before its coordinate system changes.
      window.dispatchEvent(new Event('resize'));Reveal.layout();schedulePlacement();
    }
    function unavailable(){
      pendingImage=null;currentUrl='';qr.hidden=true;qr.removeAttribute('src');address.textContent='';status.hidden=false;
      status.textContent='互动服务未连接';retry.hidden=false;
    }
    function connect(){lastMessage=Date.now();bridge.src=origin+'/embedded?mode=join&v='+Date.now();}
    button.addEventListener('click',()=>expand(!expanded));retry.addEventListener('click',connect);
    collapse.addEventListener('click',()=>{expand(false);button.focus({preventScroll:true});});
    window.addEventListener('message',event=>{
      if(event.source!==bridge.contentWindow||event.origin!==origin||event.data?.type!=='classroom:join')return;
      lastMessage=Date.now();const data=event.data;
      if(!data.ok){unavailable();return;}
      let url;try{url=new URL(data.url);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error();}catch{unavailable();return;}
      if(typeof data.svg!=='string'||data.svg.length>100000||!data.svg.includes('<svg')){unavailable();return;}
      if(currentUrl===url.href&&!qr.hidden)return;
      // Clear an outdated address before showing the new QR and text together.
      unavailable();status.textContent='正在更新接入地址…';retry.hidden=true;
      const image=new Image();pendingImage=image;
      image.onload=()=>{if(pendingImage!==image)return;currentUrl=url.href;qr.src=image.src;qr.hidden=false;status.hidden=true;retry.hidden=true;address.textContent=url.host;address.title=url.href;rail.querySelector('.course-join-help').textContent=['127.0.0.1','localhost','[::1]'].includes(url.hostname)?'仅本机试用 · 学生设备需使用局域网地址':'同一局域网 · 电脑输入地址 / 手机扫码';};
      image.onerror=()=>{if(pendingImage===image)unavailable();};
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(data.svg);
    });
    setInterval(()=>{if(Date.now()-lastMessage>18000){unavailable();connect();}},5000);
    window.addEventListener('online',connect);
    window.CoursePlayer.joinQR={expand:()=>expand(true),collapse:()=>expand(false),get expanded(){return expanded;}};
    connect();Reveal.layout();schedulePlacement();
  }
})();
