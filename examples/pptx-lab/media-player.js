// Own each slide's media lifetime, including pending play() promises.
export class SlideMedia {
 constructor(elements,onChange=()=>{},onError=()=>{}){
  this.elements=[...elements];this.onChange=onChange;this.onError=onError;this.disposed=false;this.epoch=0;this.handlers=[];
  for(const media of this.elements){
   media.autoplay=false;media.controls=true;media.preload='metadata';media.playsInline=true;
   for(const name of ['play','pause','ended','timeupdate','loadedmetadata','seeked']){
    const listener=()=>{if(!this.disposed)this.onChange(media);};
    media.addEventListener(name,listener);this.handlers.push(()=>media.removeEventListener(name,listener));
   }
   const error=()=>{if(!this.disposed){this.onChange(media);this.onError('本页媒体无法解码，请检查文件编码。');}};
   media.addEventListener('error',error);this.handlers.push(()=>media.removeEventListener('error',error));
  }
 }
 async play(media,fromStart=false){
  if(this.disposed||!this.elements.includes(media))return;
  const epoch=this.epoch;
  if(fromStart){media.pause();try{media.currentTime=0;}catch{}}
  try{await media.play();if(this.disposed||epoch!==this.epoch){media.pause();try{media.currentTime=0;}catch{}}}
  catch(error){if(!this.disposed&&epoch===this.epoch&&error.name!=='AbortError')this.onError('播放未能开始，请使用媒体控件重试或检查编码。');}
  if(!this.disposed)this.onChange(media);
 }
 toggle(media){if(media.paused||media.ended)return this.play(media);media.pause();this.onChange(media);}
 reset(){this.epoch++;for(const media of this.elements){media.pause();try{media.currentTime=0;}catch{}if(!this.disposed)this.onChange(media);}}
 destroy(){
  if(this.disposed)return;this.disposed=true;this.reset();this.handlers.forEach(remove=>remove());this.handlers=[];
  for(const media of this.elements){media.removeAttribute('src');for(const source of media.querySelectorAll('source'))source.removeAttribute('src');media.load();}
 }
}
