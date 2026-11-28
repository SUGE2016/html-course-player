// Limited OOXML coordinate arithmetic. Never eval file-supplied expressions.
export function coordinate(expression,variables){
 const source=String(expression).replace(/\s+/g,'');
 const tokens=source.match(/#[a-z_]+|(?:\d*\.\d+|\d+)|[()+*/-]/g)||[];
 if(!source||source.length>200||tokens.length>64||tokens.join('')!==source)throw new Error('Unsupported coordinate');
 let at=0;
 function atom(){
  const token=tokens[at++];
  if(token==='+'||token==='-')return (token==='-'?-1:1)*atom();
  if(token==='('){const value=sum();if(tokens[at++]!==')')throw new Error('Missing parenthesis');return value;}
  if(/^#ppt_[xywh]$/.test(token)&&Object.hasOwn(variables,token))return variables[token];
  if(/^(?:\d*\.\d+|\d+)$/.test(token))return Number(token);
  throw new Error('Unsupported coordinate token');
 }
 function product(){let value=atom();while(tokens[at]==='*'||tokens[at]==='/'){const op=tokens[at++],next=atom();value=op==='*'?value*next:value/next;}return value;}
 function sum(){let value=product();while(tokens[at]==='+'||tokens[at]==='-'){const op=tokens[at++],next=product();value=op==='+'?value+next:value-next;}return value;}
 const value=sum();if(at!==tokens.length||!Number.isFinite(value))throw new Error('Invalid coordinate');return value;
}

export function flyFrames(motion,box){
 const {x,y,width,height,slideWidth,slideHeight}=box;
 if(![x,y,width,height,slideWidth,slideHeight].every(Number.isFinite)||slideWidth<=0||slideHeight<=0)throw new Error('Invalid fly geometry');
 const centerX=x+width/2,centerY=y+height/2;
 const vars={'#ppt_x':centerX/slideWidth,'#ppt_y':centerY/slideHeight,'#ppt_w':width/slideWidth,'#ppt_h':height/slideHeight};
 return ['from','to'].map(key=>{
  const dx=coordinate(motion.x[key],vars)*slideWidth-centerX;
  const dy=coordinate(motion.y[key],vars)*slideHeight-centerY;
  if(Math.abs(dx)>slideWidth*10||Math.abs(dy)>slideHeight*10)throw new Error('Fly coordinate out of range');
  return {translate:`${Math.abs(dx)<1e-7?0:dx}px ${Math.abs(dy)<1e-7?0:dy}px`};
 });
}
