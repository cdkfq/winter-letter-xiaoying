export function createHands({state,album,toast,scatter,help}) {
  const button=document.getElementById('hands');
  const camera=document.getElementById('camera');
  const video=camera.querySelector('video');
  const status=document.getElementById('tracking');
  const cursor=document.getElementById('cursor');
  let stream,detector,frame,lastDetect=0,gesture='',candidate='',since=0,run=0,active=false;
  let previousX=null,held=false;

  function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
  function closest(x,y){
    let best=-1,bestDistance=Infinity;
    album.frames.forEach((b,i)=>{
      const r=b.getBoundingClientRect();
      const dx=x-(r.x+r.width/2),dy=y-(r.y+r.height/2);
      const d=Math.hypot(dx,dy);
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
    if(album.editing||(!held&&album.viewing)){previousX=null;return;}
    if(now-since < (next==='lost'?380:next==='pinch'?66:120))return;
    if(gesture!==next){
      gesture=next;previousX=null;
      if(held&&next!=='pinch'){
        held=false;
        album.close(true).then(()=>{if(active&&gesture==='fist')scatter(false);});
      }else if(next==='pinch'){
        held=true;album.show(closest(x,y),true);
      }else if(next==='open')scatter(true);
      else if(next==='fist')scatter(false);
      status.textContent=({pinch:'松手放回照片',open:'张掌 · 星河展开',fist:'握拳 · 聚回树形',
        point:'对准相框捏合',lost:'请把整只手放进画面'})[next];
    }
    if(gesture==='open'&&next==='open'&&!album.viewing){
      if(previousX!==null)state.yaw+=Math.max(-.13,Math.min(.13,(palmX-previousX)*2.5));
      previousX=palmX;
    }
  }
  function track(){
    if(!active)return;
    frame=requestAnimationFrame(track);
    if(video.readyState<2 || performance.now()-lastDetect<72)return;
    lastDetect=performance.now();
    try{
      const result=detector.detectForVideo(video,lastDetect);
      const hand=result.landmarks?.[0];
      for(const b of album.frames)b.classList.remove('aim');
      if(!hand){act('lost');cursor.hidden=true;return;}
      const x=(1-hand[8].x)*innerWidth,y=hand[8].y*innerHeight;
      cursor.style.left=x+'px';cursor.style.top=y+'px';cursor.hidden=false;
      const next=classify(hand);
      const selection=closest(x,y);
      if(!album.editing&&!album.viewing)album.frames[selection]?.classList.add('aim');
      act(next,x,y,1-hand[9].x);
    }catch{stop();toast('手势识别暂停，请重新开启。');}
  }
  async function enable(id){
    if(!navigator.mediaDevices?.getUserMedia)throw Error('camera');
    if(!window.isSecureContext)throw Error('secure');
    camera.hidden=false;button.setAttribute('aria-pressed','true');
    button.setAttribute('aria-label','关闭摄像头手势');status.textContent='等待摄像头授权…';
    const media=await navigator.mediaDevices.getUserMedia({
      audio:false,video:{facingMode:'user',width:{ideal:320},height:{ideal:240},frameRate:{ideal:20,max:24}}
    });
    if(run!==id){media.getTracks().forEach(t=>t.stop());return;}
    stream=media;
    stream.getVideoTracks()[0].onended=()=>{if(id===run)stop();};
    video.srcObject=stream;await video.play();
    if(run!==id)return;
    status.textContent='正在加载手势…';
    const {FilesetResolver,HandLandmarker}=await import('../vendor/vision/vision_bundle.mjs');
    const vision=await FilesetResolver.forVisionTasks(new URL('../vendor/vision',import.meta.url).href);
    if(run!==id)return;
    const options=delegate=>HandLandmarker.createFromOptions(vision,{
      baseOptions:{modelAssetPath:new URL('../vendor/vision/hand_landmarker.task',import.meta.url).href,delegate},
      runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.56,
      minHandPresenceConfidence:.5,minTrackingConfidence:.5
    });
    let model;
    try{model=await options('GPU');}
    catch{if(id!==run)return;model=await options('CPU');}
    if(run!==id){model.close();return;}
    detector=model;status.textContent='请张开手掌';
    toast('张掌展开星河 · 捏合拿起相片 · 握拳聚回',3500);
    help();track();
  }
  function stop(){
    run++;active=false;if(frame)cancelAnimationFrame(frame);
    try{detector?.close();}catch{}
    detector=undefined;stream?.getTracks().forEach(t=>t.stop());stream=undefined;
    video.srcObject=null;camera.hidden=true;cursor.hidden=true;
    for(const b of album.frames)b.classList.remove('aim');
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
