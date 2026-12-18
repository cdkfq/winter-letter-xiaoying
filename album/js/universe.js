import {makeRenderer} from './sprites.js?v=20261218-a1';

export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const mix=(a,b,p)=>a+(b-a)*p;
const smooth=p=>p*p*(3-2*p);
const tau=Math.PI*2;
const anchors=[
  [-.245,.16,.22], [.308,.225,-.12], [-.482,.32,-.15],
  [.465,.405,.22], [-.248,.516,.31], [.301,.62,.27],
  [-.47,.71,.04], [.5,.828,-.16], [-.075,.79,.35]
];
// A different projected arrangement in the nebula keeps all nine photos selectable.
const cloud=[[-.57,-.73],[.47,-.76],[-.89,-.1],[.83,-.16],[-.23,-.14],[.27,.24],[-.67,.61],[.69,.73],[-.08,.80]];

export function createUniverse(frames) {
  const canvas=document.querySelector('#tree');
  const crown=document.querySelector('#crown'),ground=document.querySelector('#ground'),stem=document.querySelector('#stem');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let renderer=makeRenderer(canvas,19000);
  let seed=212257;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const particles=[],snow=[];
  const budget=renderer.gpu?1:.52;
  function push(theta,y,r,kind,size,power,band=0) {
    const a=rand()*tau, radius=Math.sqrt(rand()),phase=rand()*tau;
    particles.push({x:Math.cos(theta)*r,y,z:Math.sin(theta)*r,kind,size,power,phase,band,
      u:Math.cos(a)*radius*1.25,v:Math.sin(a)*radius*.95+(rand()-.5)*.4,
      depth:rand()*2-1,spin:rand()-.5,delay:rand()*.2});
  }
  // Tiers of drooping, tapering boughs with individual needles of light.
  for(let row=0;row<13;row++){
    const base=.065+.843*(row/12)**1.13;
    const branches=9+row*2, length=.024+.308*base;
    for(let j=0;j<branches;j++){
      const a=tau*(j/branches+(row*.618)%1)+(rand()-.5)*.14;
      const reach=length*(.86+rand()*.22);
      for(let n=0;n<(19+row*1.9)*budget;n++){
        const t=Math.sqrt(rand()),d=rand()-.5;
        const y=base-(1-t)*(.038+base*.086)+d*(.023+base*.03)+Math.sin(t*4)*.009;
        const r=reach*t;
        const k=rand(),kind=k<.39?0:k<.65?1:k<.80?2:k<.94?13:14;
        push(a+(.48-.24*t)*(rand()-.5),y,r,kind,.0038+rand()**2*.0135,.49+rand()*.5);
      }
    }
  }
  // Clear glass filaments of warm white lights, threaded around the solid volume.
  for(let i=0;i<1550*budget;i++){
    const t=i/(1550*budget),a=t*tau*5.4+.9;
    const y=.014+t*.903;
    push(a,y+.0025*(rand()-.5),.02+y*.336,i%9===0?3:i%3===0?0:2,i%9===0?.023:.009,.96,1);
  }
  for(let i=0;i<300*budget;i++){
    const t=Math.sqrt(rand())*.89+.02;
    push(rand()*tau,t,(.025+t*.28)*Math.sqrt(rand()),4,.055+rand()*.145,.24+rand()*.43);
  }
  for(let i=0;i<240*budget;i++){
    const t=Math.sqrt(rand())*.92;
    push(rand()*tau,t,.024+t*(.18+.15*rand()),3,.014+rand()*.045,.97);
  }
  for(let i=0;i<620*budget;i++){
    const t=Math.sqrt(rand())*.925;
    push(rand()*tau,t,(t*.32+.02)*(1+rand()**2*.36),i%2?0:2,.003+rand()*.012,.45+rand()*.4);
  }
  for(let i=0;i<175;i++){
    const y=Math.sqrt(rand())*.89+.04;
    const kind=[5,5,5,6,6,6,7,8,9][Math.floor(rand()*9)];
    push(i*2.39996,y,(.026+.296*y)*(.88+rand()*.24),kind,(.016+rand()*.029)*(.61+y*.61),1);
  }
  for(let i=0;i<36;i++) push(rand()*tau,.874+rand()*.10,.15+rand()*.21,[5,6,6,8,9][i%5],.017+rand()*.026,1);
  for(let i=0;i<460;i++){
    snow.push([rand(),rand(),rand(),rand(),rand()*tau]);
  }
  const s={yaw:0,pitch:0,zoom:1,open:false,drag:false,paused:false};
  let width,height,dpr,top,end,span,center,mid,frameSize,narrow,baseRadius,cloudW,cloudH;
  let t=0,last=0,progress=0,zoom=1,spin=0,entry=0;
  function resize(){
    const bounds=canvas.getBoundingClientRect();
    width=bounds.width;height=bounds.height;
    narrow=width<=height;
    dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    const counter=document.querySelector('#countdown').getBoundingClientRect();
    const action=document.querySelector('#scatter').getBoundingClientRect();
    center=width*.5;
    top=Math.max(counter.bottom+clamp(height*.059,17,76),height*(narrow?.217:.182));
    end=Math.min(action.top-clamp(height*.032,12,34),height*.848);
    span=Math.max(90,Math.min(end-top,width*1.31));
    top+=(end-top-span)*.5;
    mid=top+.48*span;
    baseRadius=Math.min(.623*span,width*.485);
    frameSize=clamp(span*(narrow?.115:.125),narrow?36:32,105);
    if(narrow) frameSize=Math.min(frameSize,width*.134);
    if(height<510)frameSize=Math.min(45,span*.128);
    cloudW=width/2-Math.max(width*.058,frameSize*.83);
    cloudH=span*.538;
    const starSize=span*.107;
    crown.style.width=crown.style.height=starSize+'px';
    ground.style.width=span*.99+'px';ground.style.height=span*.17+'px';
    for(const frame of frames) frame.style.setProperty('--frame',frameSize+'px');
  }
  function draw(dt) {
    if(!s.paused) t+=dt;
    if(!s.paused && !s.drag && !motion.matches)spin+=dt;
    const reduced=motion.matches;
    const time=reduced?0:t;
    const goal=s.open?1:0;
    if(reduced) progress=goal;
    else progress=clamp(progress+(goal?1:-1)*dt/(goal?1.38:1.55));
    entry=reduced?1:clamp(entry+dt*.52);
    const spread=smooth(progress),incoming=1-smooth(entry);
    const pulse=Math.sin(progress*Math.PI);
    zoom=mix(zoom,s.zoom,reduced?1:1-Math.exp(-dt*12));
    const L=span*zoom,peak=mid-.48*L;
    const yaw=s.yaw+spin*.142+incoming*1.65+spread*.86;
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    const pitch=.088+s.pitch;
    const wobble=spin*.077;
    const dot=renderer.dot;
    const scale=Math.max(.70,Math.sqrt(520/span));
    const snowCount=Math.round(clamp(width*height/3300,120,460));
    for(let i=0;i<snowCount;i++) {
      const [u,v,f,k,a]=snow[i];
      const x=(u*width+Math.sin(time*(.36+f*.4)+a)*(9+f*14)+time*(4+10*k))%(width+32)-16;
      const y=(v*(height+34)+time*(8+f*27))%(height+34)-17;
      const depth=f*f;
      dot(x,y,2.2+depth*8+(k>.955?9:0),k>.978?12:10,(.42+.29*Math.sin(a+time*1.5)+depth*.24)*(k>.955?.48:1));
    }
    // Contact light and the short wooden stem stay anchored to the snow.
    const base=peak+L*.975;
    ground.style.transform='translate3d('+center+'px,'+base+'px,0) translate(-50%,-50%)';
    ground.style.opacity=.92-.5*spread;
    stem.style.top=base+'px';stem.style.width=L*.059+'px';stem.style.height=L*.136+'px';
    stem.style.opacity=(.88-.18*spread)*smooth(entry);
    const cloudRotation=spread*(time*.033+s.yaw*.35);
    const phi=Math.sin(cloudRotation),chi=Math.cos(cloudRotation);
    for(const p of particles) {
      const side=p.x*cs+p.z*sn, depth=p.z*cs-p.x*sn;
      const gather=entry<1?smooth(clamp((entry*1.42-p.delay-(1-p.y)*.21))):1;
      const diffuse=1-gather;
      const shift=spread*(p.band?.032:1);
      const z=mix(depth,p.depth*.48,shift);
      const perspective=1/(1-z*.39);
      const x0=side*L*perspective;
      const y0=(p.y-.48+depth*pitch)*L*perspective;
      const turn=pulse*p.spin*.85+cloudRotation;
      const sinT=pulse>.001?Math.sin(turn):phi,cosT=pulse>.001?Math.cos(turn):chi;
      const swirlX=p.u*cosT-p.v*sinT;
      const swirlY=p.v*cosT+p.u*sinT;
      const x=center+mix(x0,swirlX*width*.54*zoom,shift)+diffuse*p.u*width*.43;
      const y=mid+mix(y0,swirlY*span*.59*zoom,shift)+diffuse*(p.v-.08)*span*.79;
      let size=p.size*L*perspective*(1+shift*(.6+.51*p.depth));
      const lit=.7+.27*Math.sin(p.phase+time*(1.78+p.spin));
      const shiny=p.kind===3;
      const ornament=p.kind>=5&&p.kind<=9;
      let light=p.power*(.25+.75*gather);
      if(ornament) {
        size*=1-shift*.28;
        light*=clamp(.78+z*3.4+shift*.64,.16,1);
      } else {
        if(p.kind!==4)size*=scale;
        light*=clamp(.85+depth*1.95+spread*.22,.24,1);
        if(shiny){size*=(.5+lit*.86)*(1-.24*spread);light*=lit*lit;}
        else light*=lit;
        if(p.band) light*=clamp(.75+depth*2.9,.18,1);
        if(p.kind===4)light*=1-.56*spread;
      }
      if(spread>.01)light*=mix(1,clamp((.65-Math.abs(y-mid)/span)*5,.06,1),spread);
      if(x+size<0||x-size>width||y+size<0||y-size>height)continue;
      dot(x,y,size,p.kind,light);
    }
    const starScale=zoom*(.85+.15*smooth(entry))*(1-.55*spread);
    crown.style.transform='translate3d('+center+'px,'+peak+'px,0) translate(-50%,-50%) scale('+starScale+')';
    crown.style.opacity=clamp(entry*2.4)*(1-.8*spread);
    renderer.paint(width,height,dpr);
    layoutFrames(time,spread,pulse,wobble,L);
  }

  function layoutFrames(time,spread,pulse,wobble,L){
    const angle=s.yaw+wobble;
    const cs=Math.cos(angle),sn=Math.sin(angle);
    for(let i=0;i<frames.length;i++){
      const [x0,y0,z0]=anchors[i],f=frames[i];
      const z=z0*cs-x0*sn;
      const x1=x0*cs+z0*sn;
      const size=(.84+.5*z)*zoom;
      const sway=Math.sin(time*.74+i*2.4);
      const x=center+mix(x1*baseRadius/.61*zoom,(cloud[i][0]+.067*Math.sin(s.yaw*2+time*.24+i))*cloudW,spread)+sway*3;
      const y=mid+mix((y0-.48+s.pitch*z)*L,cloud[i][1]*cloudH,spread)+Math.cos(time*.86+i)*4;
      const grow=mix(size,narrow?1.13:1.19,spread)*smooth(clamp(entry*2.2-.18-i*.05));
      f.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%) rotate('+(sway*4+(i%2?-4:4)+pulse*14*z)+'deg) scale('+grow+')';
      f.style.zIndex=String(Math.round(30+z*30));
      f.style.opacity=clamp(.93+z*.55+spread*.27,.48,1);
      f.firstElementChild.style.transform='rotateY('+(-x1*(45-33*spread))+'deg)';
    }
  }

  function frame(now){
    const elapsed=now-last;
    if(elapsed>=8.05 && !document.hidden && !s.paused){
      const dt=last?Math.min(.08,elapsed/1000):.016;
      last=now;
      draw(dt);
    }
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{renderer=makeRenderer(canvas,19000);resize();});
  new ResizeObserver(resize).observe(canvas);
  document.fonts.ready.then(resize);
  resize();requestAnimationFrame(frame);
  return s;
}
