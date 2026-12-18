import {previews} from './previews.js?v=20261218-a2';
const $=id=>document.getElementById(id);
const labels=['窗边的小猫','雪山小屋','玻璃雪球','雪地列车','一杯热可可','红围巾雪人','街角暖灯','雪中的知更鸟','带一棵树回家'];
const samples=labels.map((_,i)=>'./art/winter-'+(i+1)+'.webp');
const thumbnail=(src,i)=>src===samples[i]?previews[i]:src;
const dbName='winter-letter-starlit-album';
function store(photos){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open(dbName,1);
    open.onupgradeneeded=()=>open.result.createObjectStore('images');
    open.onerror=()=>reject(open.error);
    open.onblocked=()=>reject(Error('busy'));
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction('images',photos?'readwrite':'readonly');
      const s=tx.objectStore('images');
      const op=photos?s.put(photos,'photos'):s.get('photos');
      tx.oncomplete=()=>{db.close();resolve(op.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
async function compress(file){
  // Some phone pickers supply an empty MIME type for an otherwise decodable photo.
  if((file.type&&!file.type.startsWith('image/'))||file.type.includes('svg')||/\.svgz?$/i.test(file.name))throw Error('image');
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();img.src=url;await img.decode();
    const scale=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const c=canvas.getContext('2d');
    c.fillStyle='#0a1528';c.fillRect(0,0,canvas.width,canvas.height);
    c.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.89);
  }finally{URL.revokeObjectURL(url);}
}

export function makeAlbum(notify,chime) {
  const viewer=$('viewer'),editor=$('editor'),box=viewer.querySelector('.photo-box');
  const file=$('file'),info=$('edit-info'),note=info.textContent;
  let photos=[...samples],draft,active=0,slot=0,gesture=false,closing=false,loading=false,edited=false;
  const frames=labels.map((label,i)=>{
    const b=document.createElement('button');b.type='button';b.className='memory';
    b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label','查看第'+(i+1)+'张照片');
    const img=new Image();img.draggable=false;img.alt=label;img.src=previews[i];
    b.append(img);$('frames').append(b);
    b.onclick=e=>{if(e.detail===0)show(i);};
    return b;
  });
  const thumbs=labels.map((_,i)=>{
    const b=document.createElement('button');
    b.setAttribute('aria-label','替换第'+(i+1)+'张');const img=new Image();img.alt='';b.append(img);
    b.onclick=()=>pick(i);$('grid').append(b);return img;
  });
  function refresh(){
    frames.forEach((b,i)=>{
      const img=b.firstChild;img.src=thumbnail(photos[i],i);
      img.alt=photos[i]===samples[i]?labels[i]:'我的照片 '+(i+1);
    });
  }
  store().then(saved=>{
    if(saved?.length===9&&!edited&&!editor.open){
      photos=saved.map((item,i)=>item?.startsWith('data:image/jpeg;base64,')?item:samples[i]);refresh();
    }
  }).catch(()=>{});
  function setPhoto(i){
    active=(i+photos.length)%photos.length;
    const src=photos[active];
    $('large').src=thumbnail(src,active);$('large').alt=frames[active].firstChild.alt;
    if(src===samples[active]){
      // Keep a complete photo in the frame, even on a slow or interrupted connection.
      const full=new Image();full.src=src;
      full.decode().then(()=>{
        if(photos[active]===src&&viewer.open)$('large').src=src;
      }).catch(()=>{ /* The small local copy remains visible. */ });
    }
    $('photo-number').textContent='0'+(active+1)+' / 09';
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
    if(editor.open||viewer.open||closing||i<0)return;
    gesture=hand;setPhoto(i);viewer.showModal();chime(i%5);fly(false);
  }
  async function close(onlyHand=false){
    if(!viewer.open||closing||(onlyHand&&!gesture))return;
    closing=true;await fly(true);viewer.close();closing=false;gesture=false;
  }
  viewer.oncancel=e=>{e.preventDefault();close();};
  let pressedInside=false;
  viewer.onpointerdown=()=>{pressedInside=true;};
  viewer.addEventListener('click',e=>{
    if(e.detail&&!pressedInside){e.stopImmediatePropagation();return;}
    pressedInside=false;
    if(e.target===viewer || e.target.closest('.large-frame'))close();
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
  function paintEditor(){
    thumbs.forEach((img,i)=>img.src=thumbnail(draft[i],i));
  }
  function pick(index){
    if(loading)return;
    slot=index;file.multiple=index<0;file.value='';file.click();
  }
  $('pick').onclick=()=>pick(-1);
  $('edit').onclick=()=>{
    draft=[...photos];paintEditor();info.textContent=note;editor.showModal();
  };
  editor.querySelector('.close').onclick=()=>editor.close();
  editor.onclick=e=>{
    const r=editor.getBoundingClientRect();
    if(!loading&&e.target===editor&&(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom))editor.close();
  };
  $('reset').onclick=()=>{draft=[...samples];paintEditor();info.textContent='已选回示例照，点「挂到树上」保存。';};
  function busy(value){
    loading=value;
    for(const b of editor.querySelectorAll('button'))b.disabled=value;
  }
  file.onchange=async()=>{
    const items=[...file.files].slice(0,9);
    if(!items.length)return;
    const batch=[...draft];
    busy(true);info.textContent='正在读取照片…';
    try{
      for(let i=0;i<items.length;i++)batch[slot<0?i:slot]=await compress(items[i]);
      draft=batch;paintEditor();
      info.textContent=file.files.length>9?'一次最多挂九张，已选前九张。':note;
    }catch{info.textContent='这张图片没能打开，请换一张照片试试。';}
    finally{busy(false);}
  };
  editor.oncancel=e=>{if(loading)e.preventDefault();};
  $('save').onclick=async()=>{
    edited=true;photos=[...draft];refresh();busy(true);
    try{
      await store(photos.map((p,i)=>p===samples[i]?null:p));
      notify('照片挂好啦');
    }catch{notify('照片已挂好，当前浏览器只能在本次打开时保留。');}
    finally{busy(false);editor.close();}
  };
  return {frames,show,close,get viewing(){return viewer.open;},get editing(){return editor.open;}};
}
