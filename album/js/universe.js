import {makeRenderer} from './sprites.js?v=20261219-lantern1';
import {makeDedication} from './dedication.js?v=20261219-keepsake2';

export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const mix=(a,b,p)=>a+(b-a)*p;
const smooth=p=>p*p*(3-2*p);
const tau=Math.PI*2;
const anchors=[
  [-.245,.16,.22], [.308,.225,-.12], [-.368,.32,-.15],
  [.38,.405,.22], [-.248,.516,.31], [.301,.62,.27],
  [-.42,.71,.04], [.43,.828,-.16], [-.075,.79,.35]
];
// A different projected arrangement in the nebula keeps all nine photos selectable.
const cloud=[[-.57,-.73],[.47,-.76],[-.89,-.1],[.83,-.16],[-.23,-.14],[.27,.24],[-.67,.61],[.69,.73],[-.08,.80]];

export function createUniverse(frames) {
  const canvas=document.querySelector('#tree'),envelope=document.querySelector('#envelope');
  const crown=document.querySelector('#crown'),ground=document.querySelector('#ground'),stem=document.querySelector('#stem');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const dedication=makeDedication();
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
  // One continuous tapered trunk, with tiers hanging out over their own shadows.
  const sprays=[];
  for(let row=0;row<11;row++){
    const y=.059+.827*(row/10)**1.11;
    const count=10+row*2;
    const radius=.022+y*.318;
    for(let i=0;i<count;i++){
      const angle=tau*(i/count+row*.38197)+(rand()-.5)*.11;
      const reach=radius*(.88+rand()*.16);
      const dip=(rand()-.5)*.035;
      for(let j=0;j<5;j++){
        const f=.17+j*.19;
        const a=angle+(rand()-.5)*.19;
        const h=y+dip-(1-f)*(.043+y*.085)+.006*Math.sin(f*4);
        const size=(.061+y*.115)*(.82+rand()*.29)*(1.08-f*.20);
        sprays.push({x:Math.cos(a)*reach*f,z:Math.sin(a)*reach*f,y:h,
          size,phase:rand(),shade:j<2?0:j===4&&rand()<.52?2:1,dir:Math.cos(a),normal:Math.sin(a)});
      }
      for(let n=0;n<(12+row*1.65)*budget;n++){
        const f=Math.sqrt(rand()),r=reach*f;
        const h=y+dip-(1-f)*(.038+y*.095)+(rand()-.5)*(.022+y*.048);
        const kind=rand();
        push(angle+(rand()-.5)*.39,h,r,kind<.46?0:kind<.69?1:kind<.89?2:13,
          .004+rand()**3*.010,.56+rand()*.43);
      }
    }
  }
  // Alternate a fine gold wire, larger pearls and a few bright crystal drops.
  const pearls=Math.floor(1430*budget);
  for(let i=0;i<pearls;i++){
    const t=i/pearls,a=t*tau*5.25+1.82,y=.027+t*.859;
    const r=.023+y*.354;
    const h=y+.018*Math.sin(a+.75)*(.32+y);
    push(a,h,r,i%11===0?2:0,i%11===0?.020:.0092,i%11===0?1:.95,1);
    if(i%33===0)push(a,h,r,3,.04+rand()*.02,1,1);
    if(i%51===0)push(a,h+.011,r,4,.095,.85,1);
  }
  for(let i=0;i<165*budget;i++){
    const t=Math.sqrt(rand())*.86+.036;
    push(rand()*tau,t,(.025+t*.29)*Math.sqrt(rand()),4,.05+rand()*.138,.23+rand()*.39);
  }
  for(let i=0;i<160*budget;i++){
    const t=Math.sqrt(rand())*.893;
    push(rand()*tau,t,.021+t*(.24+.093*rand()),3,.012+rand()*.042,.92);
  }
  for(let i=0;i<660*budget;i++){
    const t=Math.sqrt(rand())*.89;
    push(rand()*tau,t,(t*.315+.023)*(1+rand()**2*.42),i%2?0:2,.003+rand()*.011,.35+rand()*.5);
  }
  // Stagger the ornaments to keep the silhouette light and the faces uncluttered.
  for(let row=0;row<9;row++){
    const y=.119+row*.091;
    const count=4+row*2;
    for(let j=0;j<count;j++){
      const a=tau*(j/count+row*.38197)+(rand()-.5)*.10;
      const h=y+(rand()-.5)*.033;
      const kind=[5,6,6,45,5,43,6,44,5,45,6,43,7][(j+row*5)%13];
      push(a,h,(.022+h*.315)*(.92+rand()*.12),kind,(kind===44?.047:kind===43?.037:.021+rand()*.022)*(.68+y*.55),1);
    }
  }
  for(let i=0;i<460;i++){
    snow.push([rand(),rand(),rand(),rand(),rand()*tau]);
  }
  const s={centers:frames.map(()=>({x:0,y:0})),attract:null,yaw:0,pitch:0,zoom:1,open:false,drag:false,reading:false};
  let width,height,dpr,top,end,span,center,mid,frameSize,narrow,baseRadius,cloudW,cloudH,cloudMid;
  let orbitWidth,orbitHeight,lowerLeft;
  let t=0,last=0,progress=0,zoom=1,spin=0,entry=0;
  function resize(){
    const bounds=canvas.getBoundingClientRect();
    s.lastView=null;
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
    baseRadius=Math.min(.53*span,width*.453);
    frameSize=clamp(span*(narrow?.117:.116),narrow?36:32,105);
    if(narrow) frameSize=Math.min(frameSize,width*.134);
    if(height<510)frameSize=Math.min(45,span*.128);
    cloudW=width/2-Math.max(width*.058,frameSize*.83);
    cloudH=span*.538;
    const nav=document.getElementById('theme-switch').getBoundingClientRect();
    const labelSize=narrow?clamp(Math.min(width*.052,height*.027),15,27):
      clamp(Math.min(width*.022,height*.036),14,33);
    const labelTop=narrow?action.top-labelSize*1.95-6:nav.top-labelSize*2-9;
    dedication.place(labelSize,labelTop);

    // Keep the lower photographs clear of the inscription, even in a short viewport.
    const cloudTop=mid-.76*cloudH;
    const floor=labelTop-frameSize*.72-10;
    if(narrow)cloudH=Math.min(cloudH,(floor-cloudTop)/1.56);
    cloudMid=cloudTop+.76*cloudH;
    // Landscape puts only the lower-left portrait above the dedication.
    lowerLeft=Math.min(cloud[6][1]*cloudH, floor-cloudMid-9);
    const note=clamp(span*.079,29,53);
    envelope.style.setProperty('--note',note+'px');
    // Orbit through the strip between the top portraits and the middle row.
    // The projected orbit flattens on smaller screens to protect nearby targets.
    orbitWidth=Math.min(.57*cloudW,.59*span);
    orbitHeight=clamp(.29*cloudH-Math.max(44,frameSize)*.59-note*.41-5,3,.13*cloudH);
    const starSize=span*.107;
    crown.style.width=crown.style.height=starSize+'px';
    ground.style.width=span*.99+'px';ground.style.height=span*.17+'px';
    for(const frame of frames) frame.style.setProperty('--frame',frameSize+'px');
  }
  function draw(dt,transitionDt) {
    t+=dt;
    if(!s.drag && !motion.matches)spin+=dt;
    const reduced=motion.matches;
    const time=reduced?0:t;
    const goal=s.open?1:0;
    if(reduced) progress=goal;
    else progress=clamp(progress+(goal?1:-1)*transitionDt/(goal?.94:1.08));
    entry=reduced?1:clamp(entry+transitionDt*.68);
    const scene=entry<1?'arriving':progress===0?'tree':progress===1?'stars':'moving';
    if(canvas.dataset.scene!==scene){
      canvas.dataset.scene=scene;
      envelope.hidden=scene!=='stars';
      dedication.show(scene==='stars',time);
    }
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
    stem.style.opacity=(.93-.93*spread)*smooth(entry);
    const cloudRotation=spread*(time*.033+s.yaw*.35);
    const phi=Math.sin(cloudRotation),chi=Math.cos(cloudRotation);
    // Draw the far side first, then the front boughs and their reflected edge light.
    if(spread<.91 && entry>.025){
      const cover=smooth(clamp(entry*1.52))*(1-smooth(clamp(spread*1.16)));
      for(let layer=0;layer<2;layer++){
        for(const sprig of sprays){
          const depth=sprig.z*cs-sprig.x*sn;
          if((depth>0?1:0)!==layer)continue;
          const side=sprig.x*cs+sprig.z*sn;
          const nx=sprig.dir*cs+sprig.normal*sn;
          const z=1/(1-depth*.24);
          const fold=smooth(clamp(entry*1.6-.42*(1-sprig.y)-sprig.phase*.14));
          const size=L*sprig.size*z*(.6+.4*fold)*(1-spread*.48);
          const x=center+side*L*z*(.65+.35*fold+spread*.42);
          const y=mid+(sprig.y-.48+depth*pitch)*L*z+spread*L*(sprig.phase-.5)*.24;
          const dir=4+Math.round(clamp(nx*5,-4,4));
          const shade=layer?sprig.shade:0;
          dot(x,y,size,16+shade*9+dir,cover*fold*(layer?.97:.82));
        }
      }
    }
    const shimmer=(time*.174)%1.3;
    for(const p of particles) {
      const side=p.x*cs+p.z*sn, depth=p.z*cs-p.x*sn;
      const gather=entry<1?smooth(clamp((entry*1.42-p.delay-(1-p.y)*.21))):1;
      const diffuse=1-gather;
      const shift=spread;
      const z=mix(depth,p.depth*.48,shift);
      const perspective=1/(1-z*.26);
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
      const ornament=(p.kind>=5&&p.kind<=9)||p.kind>=43;
      let light=p.power*(.25+.75*gather);
      if(ornament) {
        size*=1-shift*.28;
        light*=mix(clamp(.51+depth*7,.04,1),.78,spread);
        if(p.kind===43)light*=.65+.45*lit;
      } else {
        if(p.kind!==4)size*=scale;
        light*=mix(clamp(.72+depth*4.8,.11,1),.92,spread);
        if(shiny){size*=(.5+lit*.86)*(1-.24*spread);light*=lit*lit;}
        else light*=lit;
        if(p.band){
          light=mix(light,p.power*(.78+.22*lit)*clamp(.65+depth*12,.045,1)*gather,1-spread);
          const flash=clamp(1-Math.abs(1-p.y-shimmer)*13);
          light*=mix(clamp(.93+depth*8,.14,1)*(1+flash*.9),.77,spread);
          size*=1+flash*.72;
        }
        if(p.kind===4)light*=1-.56*spread;
      }
      if(spread>.01)light*=mix(1,clamp((.63-Math.abs(y-mid)/span)*5,.04,1)*(ornament?.84:.74),spread);
      if(x+size<0||x-size>width||y+size<0||y-size>height)continue;
      dot(x,y,size,p.kind,light);
    }
    if(s.attract&&!reduced){
      for(let k=0;k<32;k++){
        const a=k*2.4+time*(1.9+k%4*.31);
        const r=(.5+.5*Math.sin(time*2.4+k*3.14/31))*38+8;
        dot(s.attract.x+Math.cos(a)*r,s.attract.y+Math.sin(a)*r*.77,k%6===0?13:5,k%6===0?3:2,1-r/58);
      }
    }
    const starScale=zoom*(.85+.15*smooth(entry))*(1-.65*spread);
    crown.style.transform='translate3d('+center+'px,'+peak+'px,0) translate(-50%,-50%) scale('+starScale+')';
    crown.style.opacity=clamp(entry*2.4)*(1-.8*spread);
    renderer.paint(width,height,dpr);
    layoutFrames(time,spread,pulse,wobble,L);
    if(scene==='stars'){
      const orbit=time*.112+s.yaw*.45-.96;
      const front=Math.sin(orbit);
      const x=center+orbitWidth*Math.cos(orbit);
      const y=cloudMid-.445*cloudH+orbitHeight*front;
      envelope.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%)';
      envelope.firstElementChild.style.transform='rotate('+(Math.cos(orbit)*17-6)+'deg) scale('+(.94+.10*front)+')';
      dedication.draw(time,reduced);
    }
  }

  function layoutFrames(time,spread,pulse,wobble,L){
    const angle=s.yaw+wobble;
    const cs=Math.cos(angle),sn=Math.sin(angle);
    for(let i=0;i<frames.length;i++){
      const [x0,y0,z0]=anchors[i],f=frames[i];
      const z=z0*cs-x0*sn;
      const x1=x0*cs+z0*sn;
      const size=(.914+.33*z)*zoom;
      const sway=Math.sin(time*.74+i*2.4);
      const x=clamp(center+mix(x1*baseRadius/.61*(.41+.66*y0)*zoom,(cloud[i][0]+.067*Math.sin(s.yaw*2+time*.24+i))*cloudW,spread)+sway*3,frameSize*.62,width-frameSize*.62);
      const driftY=i===6?lowerLeft:cloud[i][1]*cloudH;
      const y=mid+mix((y0-.48+s.pitch*z)*L,cloudMid-mid+driftY,spread)+Math.cos(time*.86+i)*4;
      const grow=mix(size,narrow?1.13:1.19,spread)*smooth(clamp(entry*2.2-.18-i*.05));
      s.centers[i].x=x;s.centers[i].y=y;
      f.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%) rotate('+(sway*4+(i%2?-4:4)+pulse*14*z)+'deg) scale('+grow+')';
      const zIndex=String(Math.round(30+z*30));
      if(f.style.zIndex!==zIndex)f.style.zIndex=zIndex;
      f.style.opacity=clamp(.997+z*.22+spread*.27,.86,1).toFixed(2);
      f.firstElementChild.style.transform='rotateY('+(-x1*(34-27*spread)).toFixed(1)+'deg)';
    }
  }

  function frame(now){
    const elapsed=now-last;
    // A reduced-motion page only needs a new frame when the user changes it.
    if(motion.matches && !s.drag && s.lastView===s.yaw+'|'+s.pitch+'|'+s.zoom+'|'+s.open){
      requestAnimationFrame(frame);return;
    }
    if(elapsed>=8.05 && !document.hidden && !s.reading){
      // Keep transitions on wall time even when a device skips animation frames.
      const dt=last?elapsed/1000:.016;
      last=now;
      draw(Math.min(.08,dt),Math.min(.4,dt));
      if(motion.matches)s.lastView=s.yaw+'|'+s.pitch+'|'+s.zoom+'|'+s.open;else s.lastView=null;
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
