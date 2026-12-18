import {createHands} from './hands.js?v=20261219-lantern1';
import {createUniverse,clamp} from './universe.js?v=20261219-lantern1';
import {makeAlbum} from './album.js?v=20261219-lantern1';
import {sound} from './sound.js?v=20261219-lantern1';
const $=id=>document.getElementById(id);
const stage=$('stage'),button=$('scatter'),hands=$('hands');
// Only reveal a fully decoded landscape, including on slow cellular connections.
const backdrop=document.querySelector('.landscape img');
backdrop.decode().then(()=>backdrop.parentElement.classList.add('ready')).catch(()=>{
  if(backdrop.naturalWidth)backdrop.parentElement.classList.add('ready');
  else backdrop.onload=()=>backdrop.parentElement.classList.add('ready');
});
let hide;
function toast(text,duration=2800){
  clearTimeout(hide);$('toast').textContent=text;$('toast').hidden=false;
  hide=setTimeout(()=>$('toast').hidden=true,duration);
}
const countdownMarkup=$('countdown').innerHTML;
let celebrating=false;
function clock(){
  const now=new Date(),date=new Date(now.getFullYear(),11,25);
  if(now.getMonth()===11&&now.getDate()===25){
    if(celebrating)return;
    celebrating=true;
    $('digits').textContent='圣诞快乐，孝颖';
    document.querySelector('.count-label').textContent='✦ MERRY CHRISTMAS ✦';return;
  }
  if(celebrating){$('countdown').innerHTML=countdownMarkup;celebrating=false;}
  if(now>date)date.setFullYear(date.getFullYear()+1);
  const seconds=Math.max(0,Math.floor((date-now)/1000));
  const digits=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
  document.querySelectorAll('#digits b').forEach((el,i)=>el.textContent=String(digits[i]).padStart(2,'0'));
}
clock();setInterval(clock,1000);
const {chime,preload}=sound($('music'),toast),album=makeAlbum(chime);
album.ready.then(()=>{
  if(!document.hidden)preload();
  else document.addEventListener('visibilitychange',preload,{once:true});
});
const state=createUniverse(album.frames);
const letter=$('letter'),envelope=$('envelope');
envelope.onclick=()=>{
  if(!state.open||album.viewing||letter.open)return;
  state.reading=true;state.paused=true;letter.showModal();chime(4);
};
letter.querySelector('.close').onclick=()=>letter.close();
letter.addEventListener('click',event=>{if(event.target===letter)letter.close();});
letter.addEventListener('close',()=>{
  state.reading=false;state.paused=album.viewing;
  if(state.open)envelope.focus({preventScroll:true});
});
const help=()=>{
  $('hint').textContent=hands.getAttribute('aria-pressed')==='true'?'张掌展开 · 捏合看照片 · 握拳聚拢':
    (state.open?'轻点照片翻看 · 双击空白处聚拢':'拖动旋转 · 轻点相框看照片');
};
function scatter(next=!state.open){
  if(state.open===next||album.viewing||state.reading)return;
  state.open=next;state.zoom=1;
  if(!next)envelope.hidden=true;
  stage.classList.toggle('spread',next);
  button.setAttribute('aria-pressed',String(next));
  button.querySelector('span').textContent=next?'聚成圣诞树':'展开星河';
  chime(next?3:1);help();
}
button.onclick=()=>scatter();
const pointers=new Map();
let tap=null,distance=0,zoomStart=1,lastTap=null;
const gap=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
stage.onpointerdown=e=>{
  if(e.button!==0)return;
  const x=e.clientX,y=e.clientY;
  state.drag=true;
  pointers.set(e.pointerId,{x,y});stage.setPointerCapture(e.pointerId);
  if(pointers.size>1){
    tap=null;distance=gap();zoomStart=state.zoom;return;
  }
  tap={x,y,yaw:state.yaw,pitch:state.pitch,moved:false,frame:album.frames.indexOf(e.target.closest('.memory'))};
};
stage.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){state.zoom=clamp(zoomStart*gap()/Math.max(1,distance),.67,1.65);return;}
  if(!tap)return;
  const dx=e.clientX-tap.x,dy=e.clientY-tap.y;
  if(Math.hypot(dx,dy)>7)tap.moved=true;
  if(tap.moved){state.yaw=tap.yaw+dx*5.4/Math.min(innerWidth,innerHeight);state.pitch=clamp(tap.pitch+dy/innerHeight,-.22,.25);}
};
function end(e){
  if(!pointers.delete(e.pointerId))return;
  state.drag=!!pointers.size;
  if(tap&&!tap.moved&&e.type==='pointerup'){
    if(tap.frame!==-1)album.show(tap.frame);
    else if(lastTap&&e.timeStamp-lastTap.t<345&&Math.hypot(lastTap.x-tap.x,lastTap.y-tap.y)<35){
      scatter();lastTap=null;
    }else lastTap={t:e.timeStamp,x:tap.x,y:tap.y};
  }
  tap=null;
}
stage.onpointerup=end;stage.onpointercancel=end;stage.onlostpointercapture=end;
// Touch taps are handled on pointerup. Suppress the later compatibility click
// which mobile browsers may otherwise deliver to the just-opened dialog.
stage.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
stage.addEventListener('wheel',e=>{
  e.preventDefault();state.zoom=clamp(state.zoom*Math.exp(-e.deltaY*.001),.67,1.65);
},{passive:false});
document.addEventListener('keydown',e=>{
  if(state.reading||album.viewing||e.target.closest('button,a')||e.repeat)return;
  if(e.code==='Space'){e.preventDefault();scatter();}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft')state.yaw+=e.key==='ArrowRight'?.24:-.24;
  if(e.key.toLowerCase()==='m')$('music').click();
  if(e.key.toLowerCase()==='h')hands.click();
});
new MutationObserver(()=>state.paused=state.reading||album.viewing).observe($('viewer'),{attributes:true,attributeFilter:['open']});
const controller=createHands({state,album,toast,scatter,help});
hands.onclick=()=>controller.toggle();
$('camera').querySelector('button').onclick=controller.stop;
