// Read the actual ink strokes once. The glints then use the scene's existing clock.
const unit=32, w=12.8*unit, h=3.6*unit, pad=unit, stride=1.08*unit;
const limit=v=>Math.min(1,Math.max(0,v));
export function makeDedication(){
  const label=document.getElementById('dedication');
  const canvas=label.querySelector('canvas'),text=label.querySelector('span').textContent;
  const ctx=canvas.getContext('2d');
  const ink=document.createElement('canvas'),mask=ink.getContext('2d',{willReadFrequently:true});
  ink.width=Math.ceil(w);ink.height=Math.ceil(h);
  const points=[],dust=[];
  let seed=179,started=0,painted=-1;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<80;i++)dust.push({x:rand(),phase:rand()*6.28,drift:rand(),size:rand()});
  function sample(){
    mask.font=unit+'px Ink,Letter,serif';
    mask.textBaseline='middle';
    for(let i=0;i<text.length;i++)mask.fillText(text[i],pad+i*stride,unit*1.67);
    const alpha=mask.getImageData(0,0,ink.width,ink.height).data;
    for(let y=1;y<ink.height;y+=2)for(let x=1;x<ink.width;x+=2){
      if(alpha[4*(y*ink.width+x)+3]<65)continue;
      points.push({x,y,delay:(x-pad)*.0022+rand()*.16,dx:rand()*63-30,dy:rand()*96-41,seed:rand()});
    }
  }
  document.fonts.load('32px Ink',text).then(sample).catch(()=>{});
  function place(size,top){
    label.style.fontSize=size+'px';
    label.style.top=top+'px';
    const scale=Math.min(2.5,devicePixelRatio||1)*size/unit;
    canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    painted=-1;
  }
  function show(visible,time){
    label.hidden=!visible;
    started=time;painted=-1;
  }
  function glint(x,y,r){
    ctx.beginPath();ctx.moveTo(x,y-r);
    ctx.lineTo(x+.13*r,y-.14*r);ctx.lineTo(x+.76*r,y);
    ctx.lineTo(x+.13*r,y+.14*r);ctx.lineTo(x,y+r);
    ctx.lineTo(x-.13*r,y+.14*r);ctx.lineTo(x-.76*r,y);
    ctx.lineTo(x-.13*r,y-.14*r);ctx.fill();
  }
  function draw(time,reduced){
    if(label.hidden||(!reduced&&time-painted<1/30))return;
    painted=time;
    const age=reduced?2.45:time-started;
    const wave=((age-1.6)%5.2)*.44;
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#ffedb5';
    for(const p of points){
      const pull=1-limit((age-p.delay)*1.58);
      if(pull>=1)continue;
      const flash=limit(1-Math.abs((p.x-pad)/(10*stride)-wave)*11);
      if(pull<=0&&flash===0&&p.seed<.89)continue;
      const x=p.x+p.dx*pull*pull,y=p.y+p.dy*pull*pull;
      const r=.7+p.seed*.95+flash*.72;
      ctx.globalAlpha=limit((1-pull)*(.19+pull+flash*.78));
      ctx.fillRect(x-r/2,y-r/2,r,r);
      if(p.seed>.975&&flash>.42)glint(x,y,r*3.4);
    }
    const progress=limit(age*1.12);
    for(const d of dust){
      const pulse=.5+.5*Math.sin(d.phase+age*(1.4+d.size));
      const x=pad-13+d.x*(w-pad*2+15)+5*Math.sin(d.phase+age*.82);
      const y=unit*(1.85+Math.sin(d.x*6.28+.5)*.49)+(d.drift-.5)*53-6*pulse;
      ctx.globalAlpha=progress*pulse*(.35+.64*d.size);
      ctx.fillStyle=d.drift>.46?'#ffcd72':'#fff5cf';
      if(d.size>.92)glint(x,y,3+pulse*5.7);
      else{const r=.65+d.size*1.7;ctx.fillRect(x,y,r,r);}
    }
    // A thin comet tail traces a soft underline below the calligraphy.
    ctx.save();ctx.globalAlpha=limit((age-.36)*.8)*.77;
    const line=ctx.createLinearGradient(23,0,w-16,0);
    for(const [x,c] of [[0,'#ffb35c00'],[.33,'#ffcc7c'],[.7,'#fff6bd'],[1,'#ffbb4500']])line.addColorStop(x,c);
    ctx.strokeStyle=line;ctx.lineWidth=1.35;
    ctx.beginPath();ctx.moveTo(20,87);ctx.bezierCurveTo(104,72,232,92,392,73);ctx.stroke();
    ctx.fillStyle='#fff9cd';glint(282,81,7+2.7*Math.sin(age*2));ctx.restore();
    ctx.globalAlpha=1;
  }
  return {place,show,draw};
}
