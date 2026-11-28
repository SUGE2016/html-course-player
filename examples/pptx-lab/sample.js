import { zipSync, strToU8 } from '/vendor/fflate.js';
import { SAMPLE_VIDEO_BASE64 } from './sample-video.js';
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const E=12700;
function text(id,x,y,w,h,value,size=24,color='153149',fill){
 const p=value.split('\n').map(line=>'<a:p><a:pPr/><a:r><a:rPr lang="zh-CN" sz="'+size*100+'"><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:latin typeface="Microsoft YaHei"/><a:ea typeface="Microsoft YaHei"/></a:rPr><a:t>'+esc(line)+'</a:t></a:r><a:endParaRPr lang="zh-CN"/></a:p>').join('');
 return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Object '+id+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x*E+'" y="'+y*E+'"/><a:ext cx="'+w*E+'" cy="'+h*E+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'+(fill?'<a:solidFill><a:srgbClr val="'+fill+'"/></a:solidFill>':'<a:noFill/>')+'<a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="12700" tIns="12700" rIns="12700" bIns="12700"/><a:lstStyle/>'+p+'</p:txBody></p:sp>';
}
function timing(page){
 let id=1;
 const effect=(target,{fade=false,fly=false,out=false,paragraph=null,delay=0,type='clickEffect'}={})=>{
  const tgt='<p:tgtEl><p:spTgt spid="'+target+'">'+(paragraph===null?'':'<p:txEl><p:pRg st="'+paragraph+'" end="'+paragraph+'"/></p:txEl>')+'</p:spTgt></p:tgtEl>';
  const behavior='<p:cBhvr><p:cTn id="'+id+++'" dur="'+(fade?500:1)+'" fill="hold"/>'+tgt+'</p:cBhvr>';
  const movement=fly?['x','y'].map(axis=>'<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="'+id+++'" dur="500" fill="hold"/>'+tgt+'<p:attrNameLst><p:attrName>ppt_'+axis+'</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val><p:strVal val="'+(axis==='x'?'1+#ppt_w/2':'#ppt_y')+'"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_'+axis+'"/></p:val></p:tav></p:tavLst></p:anim>').join(''):'';
  return '<p:par><p:cTn id="'+id+++'" presetID="'+(fly?2:fade?10:1)+'" presetClass="'+(out?'exit':'entr')+'" nodeType="'+type+'" fill="hold"><p:stCondLst><p:cond delay="'+delay+'"/></p:stCondLst><p:childTnLst>'+(fade?'<p:animEffect transition="'+(out?'out':'in')+'" filter="fade">'+behavior+'</p:animEffect>':'<p:set>'+behavior+'<p:to><p:strVal val="'+(out?'hidden':'visible')+'"/></p:to></p:set>')+movement+'</p:childTnLst></p:cTn></p:par>';
 };
 const group=(effects,interactive)=>'<p:par><p:cTn id="'+id+++'" fill="hold"><p:stCondLst><p:cond delay="'+(interactive?'0':'indefinite')+'"/></p:stCondLst><p:childTnLst>'+effects+'</p:childTnLst></p:cTn></p:par>';
 const sequence=(groups,trigger)=>'<p:seq concurrent="1" nextAc="seek"><p:cTn id="'+id+++'" nodeType="'+(trigger?'interactiveSeq':'mainSeq')+'" dur="indefinite">'+(trigger?'<p:stCondLst><p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="'+trigger+'"/></p:tgtEl></p:cond></p:stCondLst>':'')+'<p:childTnLst>'+groups+'</p:childTnLst></p:cTn></p:seq>';
 let body='';
 if(page===2)body=sequence([0,1,2].map(paragraph=>group(effect(3,{paragraph}))).join(''));
 if(page===3)body=sequence(group(effect(3,{fade:true})+effect(4,{fade:true,delay:250,type:'withEffect'}))+group(effect(3,{fade:true,out:true})+effect(4,{fade:true,out:true,delay:250,type:'withEffect'})));
 if(page===4)body=sequence(group(effect(4,{fade:true}),true),3);
 if(page===5)body=sequence(group(effect(5,{fade:true}),true),3)+sequence(group(effect(6,{fade:true}),true),4);
 if(page===8)body=sequence(group(effect(3,{fly:true})));
 return '<p:timing><p:tnLst><p:par><p:cTn id="'+id+++'" dur="indefinite" nodeType="tmRoot"><p:childTnLst>'+body+'</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';
}
const NS='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const rels=entries=>'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+entries.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
function wave(){
 const rate=8000,length=rate*20,out=new Uint8Array(44+length*2),v=new DataView(out.buffer);
 function ascii(at,s){for(let i=0;i<s.length;i++)out[at+i]=s.charCodeAt(i);}
 ascii(0,'RIFF');v.setUint32(4,out.length-8,true);ascii(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ascii(36,'data');v.setUint32(40,length*2,true);
 for(let i=0;i<length;i++)v.setInt16(44+i*2,Math.sin(i/rate*2*Math.PI*440)*2500*Math.min(i/200,(length-i)/200,1),true);
 return out;
}
export function buildSampleBytes(){
 const files={},put=(name,s)=>files[name]=typeof s==='string'?strToU8(s):s;
 const titles=['本地 PPTX，直接打开','图形与位置','逐条出现的内容','淡入、淡出与延迟','点击对象显示答案','多个点击目标','内嵌声音','返回与重播','从右侧飞入','内嵌视频'];
 put('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="wav" ContentType="audio/wav"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>'+titles.map((_,i)=>'<Override PartName="/ppt/slides/slide'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>').join('')+'</Types>');
 put('_rels/.rels',rels([['rId1','officeDocument','ppt/presentation.xml']]));
 put('ppt/presentation.xml','<?xml version="1.0" encoding="UTF-8"?><p:presentation '+NS+'><p:sldIdLst>'+titles.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+1)+'"/>').join('')+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>');
 put('ppt/_rels/presentation.xml.rels',rels(titles.map((_,i)=>['rId'+(i+1),'slide','slides/slide'+(i+1)+'.xml'])));
 titles.forEach((title,i)=>{
  let content=text(2,52,44,850,70,title,34);
  if(i===0)content+=text(3,55,165,850,90,'文件留在自己的电脑\n用浏览器查看课件',30,'007F85')+text(4,55,360,820,90,'拖入 PPTX → 本地解析 → 页面预览',24)+text(5,55,460,800,40,'公共示例 · 不含真实课程资料',14,'708694');
  if(i===1)content+=text(3,55,175,245,140,'01\n读取文件',28,'007F85','E8F5F2')+text(4,350,175,245,140,'02\n解析页面',28,'007F85','E8F5F2')+text(5,645,175,245,140,'03\n显示课件',28,'007F85','E8F5F2')+text(6,55,375,800,60,'文字、图形、位置与颜色',23);
  if(i===2)content+=text(3,55,155,800,240,'第一步：提出问题\n第二步：观察现象\n第三步：解释原因',28);
  if(i===3)content+=text(3,55,165,380,120,'对象 A\n淡入 / 淡出',26,'007F85','E8F5F2')+text(4,500,165,380,120,'对象 B\n延迟 0.25 秒',26,'315A84','EDF2F8')+text(5,55,360,800,70,'第一下：淡入；第二下：淡出。',20);
  if(i===4)content+=text(3,55,175,370,100,'点击这里',28,'FFFFFF','007F85')+text(4,500,175,370,100,'答案：42',28,'007F85','E8F5F2');
  if(i===5)content+=text(3,55,165,375,100,'目标 A',28,'FFFFFF','007F85')+text(4,510,165,375,100,'目标 B',28,'FFFFFF','315A84')+text(5,55,330,375,70,'A：先观察现象',26)+text(6,510,330,375,70,'B：再解释原因',26);
  if(i===6){
   content+=text(3,55,155,800,80,'20 秒提示音：播放、暂停、从头播放。',25);
   content+='<p:pic><p:nvPicPr><p:cNvPr id="4" name="Audio"/><p:cNvPicPr/><p:nvPr><a:audioFile r:link="audio1"/></p:nvPr></p:nvPicPr><p:blipFill><a:blip r:embed="image1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="'+55*E+'" y="'+280*E+'"/><a:ext cx="'+800*E+'" cy="'+90*E+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
   put('ppt/slides/_rels/slide7.xml.rels',rels([['audio1','audio','../media/test.wav'],['image1','image','../media/poster.png']]));
  }
  if(i===7)content+=text(3,55,160,800,70,'试试方向键、页码跳转和全屏。',28)+text(4,55,275,800,100,'关闭课件会释放本次预览。\n原文件不会被修改。',25,'007F85');
  if(i===8)content+=text(3,520,180,330,130,'从右侧飞入\n0.5 秒后到达这里',28,'FFFFFF','007F85')+text(4,55,405,800,70,'点击下一步；重播后可再次观察。',22);
  if(i===9){
   content+='<p:pic><p:nvPicPr><p:cNvPr id="3" name="Video"/><p:cNvPicPr/><p:nvPr><a:videoFile r:link="video1"/></p:nvPr></p:nvPicPr><p:blipFill><a:blip r:embed="image1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="'+190*E+'" y="'+125*E+'"/><a:ext cx="'+580*E+'" cy="'+326.25*E+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
   content+=text(4,55,475,850,40,'20 秒动态图与提示音 · 切页停止，返回后从头播放',18,'708694');
   put('ppt/slides/_rels/slide10.xml.rels',rels([['video1','video','../media/test.mp4'],['image1','image','../media/poster.png']]));
  }
  const t=(i>=2&&i<=5)||i===8?timing(i):'';
  put('ppt/slides/slide'+(i+1)+'.xml','<?xml version="1.0" encoding="UTF-8"?><p:sld '+NS+'><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'+content+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'+t+'</p:sld>');
 });
 put('ppt/media/test.wav',wave());
 put('ppt/media/test.mp4',Uint8Array.from(atob(SAMPLE_VIDEO_BASE64),c=>c.charCodeAt(0)));
 put('ppt/media/poster.png',Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='),c=>c.charCodeAt(0)));
 put('[Content_Types].xml',new TextDecoder().decode(files['[Content_Types].xml']).replace('</Types>','<Default Extension="png" ContentType="image/png"/><Default Extension="mp4" ContentType="video/mp4"/></Types>'));
 return zipSync(files,{level:6});
}
export function buildSample(){return new File([buildSampleBytes()],'本地播放示例.pptx',{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});}
