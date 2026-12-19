import {prepare,quiet,tracker,localTracker} from './vision.js?v=20261219-lantern1';
export function createHands({state,album,toast,scatter,help}) {
  const button=document.getElementById('hands');
  const camera=document.getElementById('camera');
  const video=camera.querySelector('video');
  const status=document.getElementById('tracking');
  const cursor=document.getElementById('cursor');
  let stream,detector,frame,lastDetect=0,gesture='',candidate='',since=0,run=0,active=false;
  let previousX=null,held=false,session,aim=-1,tip=null,lastVideo=-1,busy=false;
  const byVideo=typeof video.requestVideoFrameCallback==='function';
  const nextFrame=()=>byVideo?video.requestVideoFrameCallback(track):requestAnimationFrame(track);
  let minInterval=36;
  const connection=navigator.connection;
  const compatible=window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  const idleOK=compatible&&!connection?.saveData&&!['2g','3g','slow-2g'].includes(connection?.effectiveType)
    &&(!connection?.downlink||connection.downlink>=3);
  const warm=()=>{if(compatible&&!document.hidden&&!active)prepare().catch(()=>{});};
  if(idleOK)album.ready.then(()=>setTimeout(warm,2400));
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!connection?.saveData)warm();});
  button.addEventListener('focus',()=>{if(idleOK)warm();});
  function highlight(i){
    if(i===aim)return;
    album.frames[aim]?.classList.remove('aim');aim=i;
    if(i>=0){album.frames[i].classList.add('aim');album.prime(i);}
  }


  function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
  function closest(x,y){
    let best=-1,bestDistance=Infinity;
    album.frames.forEach((b,i)=>{
      const pos=state.centers[i];
      if(!pos)return;
      const dx=x-pos.x,dy=y-pos.y;
      const d=Math.hypot(dx,dy)*(i===aim?.84:1);
      if(d<bestDistance){best=i;bestDistance=d;}
    });
    return best;
  }
  function classify(points){
    const wrist=points[0];
    const tips=[8,12,16,20],pips=[6,10,14,18];
    const raised=tips.reduce((count,tip,i)=>count+(distance(points[tip],wrist)>distance(points[pips[i]],wrist)*1.12?1:0),0);
    // Palm width is stable across camera distances. Use a wider release gate
    // so an imprecise fingertip position doesn't drop the photograph.
    const width=Math.max(.01,distance(points[5],points[17]));
    const pinch=distance(points[4],points[8])/width;
    if(raised===0)return'fist';
    if(pinch<(held?.49:.32))return'pinch';
    if(raised>=3&&pinch>.56)return'open';
    if(raised===1&&distance(points[8],wrist)<width*1.14)return'fist';
    return'point';
  }
  function act(next,x,y,palmX){
    const now=performance.now();
    if(candidate!==next){candidate=next;since=now;}
    if(!held&&album.viewing){previousX=null;return;}
    if(held&&!album.viewing){held=false;gesture='';}
    if(now-since < (next==='lost'?280:next==='pinch'?38:72))return;
    if(gesture!==next){
      gesture=next;previousX=null;
      if(held&&next!=='pinch'){
        held=false;
        album.close(true).then(()=>{if(active&&gesture==='fist')scatter(false);});
      }else if(next==='pinch'){
        const pick=aim>=0?aim:closest(x,y);
        if(pick>=0){held=true;album.show(pick,true);}
      }else if(next==='open')scatter(true);
      else if(next==='fist')scatter(false);
      status.textContent=({pinch:'松手放回照片',open:'张掌 · 星河展开',fist:'握拳 · 聚回树形',
        point:'移动指尖 · 捏合取下',lost:'请把整只手放进画面'})[next];
    }
    if(held&&next==='pinch')album.follow(x/innerWidth,y/innerHeight);
    // In the nebula the hand is a pointer. Only an intentional drag turns it.
    if(state.open){previousX=null;return;}
    if((gesture==='open'||gesture==='point')&&next===gesture&&!album.viewing){
      if(previousX!==null)state.yaw+=Math.max(-.13,Math.min(.13,(palmX-previousX)*(gesture==='point'?1.25:3.1)));
      previousX=palmX;
    }
  }
  function handle(hand){
    if(!hand){
      previousX=null;act('lost');cursor.hidden=true;tip=null;highlight(-1);state.attract=null;return;
    }
    const next=classify(hand);
    const fx=1-hand[8].x,fy=hand[8].y;
    const x=Math.min(innerWidth,Math.max(0,fx*innerWidth));
    const y=Math.min(innerHeight,Math.max(0,fy*innerHeight));
    if(!tip)tip={x,y};
    const speed=Math.hypot(x-tip.x,y-tip.y)>32?.84:.46;
    tip.x+=(x-tip.x)*speed;tip.y+=(y-tip.y)*speed;
    cursor.style.transform='translate3d('+tip.x+'px,'+tip.y+'px,0) translate(-50%,-50%)';
    cursor.hidden=album.viewing;
    if(cursor.dataset.pose!==next)cursor.dataset.pose=next;
    const selecting=!album.viewing&&next!=='fist';
    if(selecting&&next!=='pinch')highlight(closest(tip.x,tip.y));
    else if(!selecting)highlight(-1);
    state.attract=selecting?{x:tip.x,y:tip.y}:null;
    act(next,tip.x,tip.y,1-hand[9].x);
  }
  async function track(now){
    if(!active)return;
    frame=nextFrame();
    if(state.reading||!detector||busy||video.readyState<2||video.currentTime===lastVideo||
      now-lastDetect<minInterval)return;
    lastVideo=video.currentTime;lastDetect=now;busy=true;const id=run;
    try{
      const before=performance.now();
      const hand=await detector.detect(video,now);
      if(id!==run)return;
      // Local inference shares the render thread. Leave time for drawing and touch.
      if(detector.mode==='local')minInterval=Math.min(145,Math.max(58,(performance.now()-before)*2.5));
      if(id===run&&!state.reading)handle(hand);
    }catch{
      if(id!==run)return;
      try{
        if(detector.mode==='local')throw Error('camera');
        const signal=session.signal;
        detector.close?.();
        const local=await localTracker(await prepare(),signal);
        if(id===run){detector=local;camera.dataset.engine='local';}
      }catch{if(id===run){stop();toast('手势识别暂停，请重新开启。');}}
    }finally{if(id===run)busy=false;}
  }
  async function enable(id){
    if(!window.isSecureContext)throw Error('secure');
    if(!navigator.mediaDevices?.getUserMedia)throw Error('camera');
    session=new AbortController();
    const signal=session.signal;
    camera.hidden=false;button.setAttribute('aria-pressed','true');help();
    button.setAttribute('aria-label','关闭摄像头手势');status.textContent='等待摄像头授权…';
    const getCamera=async()=>{
      const media=await navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:'user',width:{ideal:352},height:{ideal:264},frameRate:{ideal:24,max:30}}
      });
      if(id!==run){media.getTracks().forEach(t=>t.stop());return;}
      stream=media;
      stream.getVideoTracks()[0].onended=()=>{if(id===run)stop();};
      video.srcObject=media;await video.play();
      if(id===run)status.textContent='正在准备手势…';
    };
    const getModel=async()=>{
      const assets=await prepare('high',percent=>{
        if(id===run&&stream)status.textContent=percent===100?'正在识别…':'手势准备 '+percent+'%';
      });
      return tracker(assets,signal);
    };
    const [,model]=await Promise.all([getCamera(),getModel()]);
    if(id!==run)return;
    detector=model;camera.dataset.engine=model.mode;quiet();
    minInterval=model.mode==='worker'?32:66;
    status.textContent='请张开手掌';frame=nextFrame();
  }
  function stop(){
    run++;active=false;
    if(frame!=null){
      if(byVideo)video.cancelVideoFrameCallback(frame);else cancelAnimationFrame(frame);
      frame=null;
    }
    quiet();session?.abort();session=null;busy=false;tip=null;highlight(-1);state.attract=null;
    lastDetect=0;lastVideo=-1;
    detector=undefined;stream?.getTracks().forEach(t=>t.stop());stream=undefined;
    video.srcObject=null;camera.hidden=true;cursor.hidden=true;
    delete camera.dataset.engine;
    button.disabled=false;button.setAttribute('aria-pressed','false');
    button.setAttribute('aria-label','开启摄像头手势');
    gesture=candidate='';previousX=null;
    if(held)album.close(true);
    held=false;help();
  }
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stop();});
  return{
    async toggle(){
      if(button.getAttribute('aria-pressed')==='true'){stop();toast('摄像头已关闭。');return;}
      active=true;const id=++run;
      try{await enable(id);}
      catch(e){
        if(run!==id)return;
        stop();
        const message=e.name==='NotAllowedError'?'请允许浏览器访问摄像头，然后再开启手势。':
          e.name==='NotFoundError'?'没有找到可用的摄像头。':
          e.message==='secure'?'手机摄像头需要用 HTTPS 打开此网址。':
          '手势暂时没能启动，轻点照片仍然可以查看。';
        status.textContent=message;toast(message);
      }
    },
    stop
  };
}
