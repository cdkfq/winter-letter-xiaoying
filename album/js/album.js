import {photos} from './previews.js?v=20261219-lantern1';
const $=id=>document.getElementById(id);
const labels=['花环与春风','窗边的浅紫色','树下的侧影','黑色画家帽','林间小路','灯下的剪刀手','伸手摘一片秋天','车窗边的光','夜色里的小路'];

export function makeAlbum(chime) {
  const viewer=$('viewer'),box=viewer.querySelector('.photo-box'),large=$('large');
  let active=0,gesture=false,closing=false,pending=null;
  const frames=photos.map(({preview,focus},i)=>{
    const b=document.createElement('button');b.type='button';b.className='memory';
    b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label','查看第'+(i+1)+'张照片');
    const img=new Image();img.draggable=false;img.alt=labels[i];img.src=preview;
    img.style.objectPosition=focus;
    b.append(img);$('frames').append(b);
    b.onclick=e=>{if(e.detail===0)show(i);};
    return b;
  });
  // The HTML preloader starts the same URLs as soon as the head is parsed.
  // Never stretch the little tree ornaments into a full-screen portrait.
  const originals=new Map();
  const url=i=>'./art/winter-'+(i+1)+'.jpg?v=20261219-lantern1';
  function request(i){
    i=(i+photos.length)%photos.length;
    if(originals.has(i))return originals.get(i);
    const img=new Image();
    img.decoding='async';img.fetchPriority='high';
    const loaded=new Promise((resolve,reject)=>{
      img.onload=()=>resolve(img);
      img.onerror=()=>{originals.delete(i);reject(Error('Photo unavailable'));};
    });
    img.src=url(i);
    originals.set(i,loaded);
    return loaded;
  }
  const ready=Promise.allSettled(photos.map((_,i)=>request(i)));
  function prime(i){request(i).catch(()=>{});}
  // Decode full-size images only when requested. A tap can retry an interrupted file.
  async function setPhoto(i){
    active=(i+photos.length)%photos.length;
    const photo=photos[active],n=active;
    const current=pending={};
    viewer.style.setProperty('--ratio',photo.width/photo.height);
    $('photo-number').textContent='0'+(n+1)+' / 09';
    viewer.dataset.image='loading';large.alt=labels[n];
    const hint=$('photo-loading');
    hint.textContent='';hint.disabled=true;
    const wait=setTimeout(()=>{if(pending===current)hint.textContent='正在取出照片…';},360);
    try{
      const image=await request(n);
      try{await image.decode();}catch{if(!image.naturalWidth)throw Error('Image failed');}
      if(pending!==current||!viewer.open)return;
      large.src=image.src;
      await large.decode().catch(()=>{});
      if(pending!==current||!viewer.open)return;
      if(!large.naturalWidth)throw Error('Image failed');
      viewer.dataset.image='ready';
    }catch{
      if(pending!==current)return;
      originals.delete(n);viewer.dataset.image='error';
      hint.disabled=false;hint.textContent='轻点重新加载照片';
    }finally{clearTimeout(wait);}
  }
  $('photo-loading').onclick=()=>setPhoto(active);
  function follow(x,y){
    if(!gesture||closing||!viewer.open||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const dx=Math.min(32,innerWidth*.045)*(x*2-1);
    const dy=Math.min(22,innerHeight*.03)*(y*2-1);
    box.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+(dx*.11)+'deg)';
  }
  function fly(back){
    if(!box.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();
    // A fast next/close tap can overlap the entrance animation. Retire it before the return flight.
    for(const animation of box.getAnimations())animation.cancel();
    const a=frames[active].getBoundingClientRect(),b=box.getBoundingClientRect();
    const dx=a.left+a.width/2-b.left-b.width/2,dy=a.top+a.height/2-b.top-b.height/2;
    const from={transform:'translate('+dx+'px,'+dy+'px) scale('+a.width/b.width+') rotate(-5deg)',opacity:.55};
    const to={transform:'none',opacity:1};
    return box.animate(back?[to,from]:[from,to],{duration:back?330:490,easing:back?'cubic-bezier(.5,0,.8,.4)':'cubic-bezier(.15,.83,.23,1)'}).finished.catch(()=>{});
  }
  function show(i,hand=false){
    if(viewer.open||closing||i<0)return;
    gesture=hand;setPhoto(i);viewer.showModal();chime(i%5);fly(false);
  }
  async function close(onlyHand=false){
    if(!viewer.open||closing||(onlyHand&&!gesture))return;
    pending=null;box.style.transform='';
    closing=true;await fly(true);viewer.close();closing=false;gesture=false;
  }
  viewer.oncancel=e=>{e.preventDefault();close();};
  let pressedInside=false;
  viewer.onpointerdown=()=>{pressedInside=true;};
  viewer.addEventListener('click',e=>{
    if(e.detail&&!pressedInside){e.stopImmediatePropagation();return;}
    pressedInside=false;
    if(e.target===viewer || (e.target.closest('.large-frame')&&!e.target.closest('#photo-loading')))close();
  },true);
  viewer.onclose=()=>{pressedInside=false;};
  viewer.querySelector('.close').onclick=()=>close();
  $('prev').onclick=()=>setPhoto(active-1);
  $('next').onclick=()=>setPhoto(active+1);
  viewer.onkeydown=e=>{
    if(e.key==='ArrowLeft')setPhoto(active-1);
    if(e.key==='ArrowRight')setPhoto(active+1);
  };
  let startX=0;
  viewer.addEventListener('touchstart',e=>{startX=e.touches[0].clientX;},{passive:true});
  viewer.addEventListener('touchend',e=>{
    const d=e.changedTouches[0].clientX-startX;
    if(Math.abs(d)>48){e.preventDefault();setPhoto(active+(d<0?1:-1));}
  },{passive:false});
  return {frames,show,close,follow,prime,ready,get viewing(){return viewer.open;}};
}
