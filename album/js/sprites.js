// A tiny texture atlas shared by the WebGL point renderer and its Canvas fallback.
const tile = 128;
function atlas() {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = tile * 8;
  const c = sheet.getContext('2d');
  const circle = (x,y,r,fill) => {
    c.fillStyle = fill; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  };
  const halo = (r,colors) => {
    const g = c.createRadialGradient(0,0,0,0,0,r);
    for (const [pos,color] of colors) g.addColorStop(pos,color);
    circle(0,0,r,g);
  };
  const polygon = (p,fill) => {
    c.beginPath(); c.moveTo(p[0],p[1]);
    for (let k=2;k<p.length;k+=2) c.lineTo(p[k],p[k+1]);
    c.closePath(); c.fillStyle = fill; c.fill();
  };
  function bauble(light,center,dark,rim) {
    const g = c.createRadialGradient(-16,-19,0,0,0,37);
    [light,center,dark,rim].forEach((s,i)=>g.addColorStop([0,.42,.88,1][i],s));
    circle(0,3,37,g);
    c.save();c.beginPath();c.arc(0,3,36,0,Math.PI*2);c.clip();
    for(let i=-3;i<=3;i++){
      c.beginPath();c.moveTo(0,-34);c.bezierCurveTo(i*15,-22,i*16,23,0,40);
      c.strokeStyle=i%2?'#ffebc025':'#ffeeb760';c.lineWidth=1.5;c.stroke();
    }
    for(let i=-3;i<=3;i++)circle(i*9,7-i*i*.49,1.6,'#ffe899cb');
    c.restore();
    c.save();c.translate(-12,-11);c.rotate(-.5);c.scale(1,.53);
    circle(0,0,10,'#fffde7ab');c.restore();
    circle(-14,-13,4.4,'white');circle(8,-15,2.2,'#ffefb4');circle(20,21,3,'#ffc87a');
    c.fillStyle='#f1be5b';c.fillRect(-7,-39,14,7);c.fillStyle='#fff3bd';c.fillRect(-4,-39,3,6);
    c.strokeStyle='#ffe29a';c.lineWidth=2.2;c.beginPath();c.arc(0,-40,5,Math.PI,2*Math.PI);c.stroke();
    c.beginPath();c.arc(1,2,31,.68,1.93);c.strokeStyle='#ffe18c55';c.lineWidth=2;c.stroke();
  }
  function gift(top,front,side) {
    polygon([-34,-17,7,-28,34,-16,-4,-4],top);
    polygon([-34,-17,-4,-4,-4,37,-34,21],side);
    polygon([-4,-4,34,-16,34,24,-4,37],front);
    polygon([-18,-10,-12,-8,-12,32,-18,29],'#e2a84b');
    polygon([11,-9,19,-11,19,29,11,32],'#ffde83');
    polygon([-18,-10,19,-22,24,-20,-12,-8],'#ffedac');
    polygon([-18,-21,-10,-23,19,-11,11,-9],'#ffd05a');
    c.lineWidth=4;c.strokeStyle='#ffe891';
    for (const k of [-1,1]) {
      c.beginPath();c.moveTo(1,-15);c.bezierCurveTo(-25*k,-42,24*k,-44,1,-15);c.stroke();
    }
    circle(0,-17,5,'#ffbc49');
  }
  // Paint evergreen sprays into the atlas once. Nine angles in three light
  // levels let each projected bough turn from profile to a face-on fan.
  function fir(angle,shade){
    let seed=3391+shade*767;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.rotate(-angle);c.lineCap='round';
    const line=(x,y,u,v,width,color)=>{
      c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
    };
    const green=[
      ['#031820','#06282b','#0b3836','#15453a','#295743'],
      ['#042727','#084339','#195449','#32735c','#548d74'],
      ['#123e3c','#195947','#32725f','#599778','#8db2a0']
    ][shade];
    const g=c.createRadialGradient(0,-2,0,0,0,38);
    g.addColorStop(0,'#021c22e3');g.addColorStop(.6,'#01232c97');g.addColorStop(1,'#04232700');
    c.save();c.scale(.67,1);circle(0,-2,38,g);c.restore();
    // A tapered shaft, split into staggered, drooping branchlets.
    line(0,-33,1,29,3.8,green[0]);
    function frond(x,y,dx,dy,k){
      const len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
      line(x,y,x+dx,y+dy,1.8,green[0]);
      for(let layer=0;layer<2;layer++){
        for(let j=0;j<20;j++){
          const t=j/21,sign=(j%2?1:-1),q=(1-.6*t)*(.68+random()*.6);
          const cx=x+t*dx,cy=y+t*dy;
          const along=(6+random()*5)*q,across=sign*(4+random()*5)*q;
          const u=cx+dx/len*along+nx*across,v=cy+dy/len*along+ny*across;
          const hue=layer?(j%4===0?green[4]:green[2+(j%2)]):green[j%2];
          line(cx,cy,u,v,layer?.82:2.1,hue);
          if(layer&&t>.36&&random()<(shade===2?.35:.09)){
            line(u-(u-cx)*.37,v-(v-cy)*.37,u,v,.84,shade===2?'#e1f3ebd4':'#96c2aaa8');
          }
        }
      }
      if(shade===2&&k%3===0)circle(x+dx,y+dy,1,'#fff6cf');
    }
    for(let i=0;i<8;i++){
      const side=i%2?-1:1;
      const y=-32+i*6.4;
      frond(0,y,side*(16+random()*6-i*.8),13+random()*8,i);
    }
    frond(0,-14,2,27,3);frond(0,5,-3,25,8);
  }
  function crystal(){
    for(let k=0;k<6;k++){
      c.rotate(Math.PI/3);c.lineJoin='round';
      c.strokeStyle='#ffcb74';c.lineWidth=3.5;
      c.beginPath();c.moveTo(0,0);c.lineTo(0,40);c.moveTo(-10,30);c.lineTo(0,20);c.lineTo(10,30);c.stroke();
      polygon([0,5,-4,14,0,23,4,14],'#fff4c4');
      circle(0,39,2.4,'#ffffef');
    }
    circle(0,0,6,'#fffae7');
  }
  function bow(){
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      const ribbon=c.createLinearGradient(0,-24,0,26);
      [[0,'#8e0d22'],[.27,'#ed4e54'],[.46,'#b20f23'],[.67,'#650719'],[1,'#cf2032']].forEach(([p,s])=>ribbon.addColorStop(p,s));
      polygon([0,-3,10,-3,28,33,16,30,10,40],ribbon);
      c.fillStyle=ribbon;c.strokeStyle='#ffb468';c.lineWidth=.85;
      c.beginPath();c.moveTo(0,-4);c.bezierCurveTo(26,-38,37,-31,39,-12);c.bezierCurveTo(42,8,33,16,0,3);c.fill();c.stroke();
      c.beginPath();c.moveTo(3,0);c.bezierCurveTo(28,-6,36,-4,33,4);c.bezierCurveTo(27,10,13,6,3,0);c.fillStyle='#63091c';c.fill();c.restore();
    }
    circle(0,0,8,'#ffbd50');circle(-2,-3,3,'#fff9d8');
  }
  for(let i=0;i<46;i++){
    c.save();c.translate((i%8+.5)*tile,(Math.floor(i/8)+.5)*tile);
    c.scale(tile/96,tile/96);
    if(i>=16&&i<=42)fir(((i-16)%9-4)*.308,Math.floor((i-16)/9));
    else if(i===43)crystal();
    else if(i===44)bow();
    else if(i===45)bauble('#fffffe','#e9ebe3','#6a889c','#fbeabc');
    else if(i===0 || i===1 || i===2) {
      const accent=['#ffc450','#ff8d1e','#fff4cf'][i];
      halo(47,[[0,'#fffffa'],[.13,'#fffbdc'],[.25,accent+'ea'],[.43,accent+'65'],[.7,accent+'1e'],[1,accent+'00']]);
    } else if (i===3) {
      halo(47,[[0,'#fffed8'],[.16,'#ffe59aab'],[.44,'#ffbf413c'],[1,'#ffb03c00']]);
      for(let k=0;k<4;k++){
        c.rotate(Math.PI/2);
        polygon([-3,0,0,-47,3,0],'#fffcec');polygon([-5,-2,0,-18,5,-2],'#fff9e9');
      }
    } else if (i===4) {
      halo(47,[[0,'#ffb0385a'],[.3,'#ffa52033'],[.65,'#ff9f2712'],[1,'#ffac2500']]);
    } else if(i===5) bauble('#ff9671','#e21e2a','#650515','#ffb146');
    else if(i===6) bauble('#fffac2','#fbc151','#99470d','#fff6aa');
    else if(i===7) bauble('#9cfce3','#168876','#064236','#f4d57d');
    else if(i===8) gift('#f95940','#c11a20','#830c1b');
    else if(i===9) gift('#49b89b','#12644b','#084536');
    else if(i===10 || i===11) halo(46,[[0,'#fff'],[.24,'#ffffffde'],[.5,'#eff5ff66'],[1,'#c4dfff00']]);
    else if(i===12) {
      for(let j=0;j<6;j++){
        c.rotate(Math.PI/3); c.lineWidth=3.4; c.strokeStyle='#f3fcff'; c.beginPath();
        c.moveTo(0,0);c.lineTo(0,44);c.moveTo(-10,34);c.lineTo(0,25);c.lineTo(10,34);c.stroke();
      }
    } else if(i===13 || i===14) {
      halo(46,[[0,i===13?'#ffdd75':'#fff5d4'],[.5,i===13?'#ffbd43de':'#ffe9bfde'],[1,'#ffdc7a00']]);
    } else circle(0,0,34,'#ba6829');
    c.restore();
  }
  return sheet;
}

export function makeRenderer(canvas,capacity) {
  const sheet = atlas();
  const data = new Float32Array(capacity*5);
  let offset=0;
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true,powerPreference:'low-power'});
  let context, render;
  if (gl) {
    const program=gl.createProgram();
    const shader=(type,body)=>{
      const s=gl.createShader(type);gl.shaderSource(s,body);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);gl.deleteShader(s);
    };
    shader(gl.VERTEX_SHADER,`
      attribute vec3 coords;
      attribute vec2 sprite;
      uniform vec3 view;
      varying vec2 uv;
      varying float opacity;
      varying float luminous;
      void main() {
        gl_Position=vec4((coords.xy/view.xy - .5)*vec2(2.,-2.),0.,1.);
        gl_PointSize=max(1.0,coords.z*view.z);
        uv=vec2(mod(sprite.x,8.),floor(sprite.x/8.));
        opacity=sprite.y;
        luminous=sprite.x<4.5 ? .24 : 1.;
      }`);
    shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      uniform sampler2D sheet;
      varying vec2 uv;
      varying float opacity;
      varying float luminous;
      void main() {
        vec4 sampleColor=texture2D(sheet,(uv+.011+.978*gl_PointCoord)/8.);
        float alpha=opacity*sampleColor.a;
        gl_FragColor=vec4(sampleColor.rgb*alpha,alpha*luminous);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    for(const [name,n,bytes] of [['coords',3,0],['sprite',2,12]]){
      const i=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,20,bytes);
    }
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    const view=gl.getUniformLocation(program,'view');
    render=(w,h,dpr)=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(view,w,h,dpr);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,offset));
      gl.drawArrays(gl.POINTS,0,offset/5);
    };
  } else {
    context=canvas.getContext('2d',{alpha:true});
    render=(w,h,dpr)=>{
      context.setTransform(dpr,0,0,dpr,0,0);
      context.clearRect(0,0,w,h);
      for(let i=0;i<offset;i+=5){
        const d=data[i+2],k=data[i+3];
        context.globalAlpha=data[i+4];
        context.drawImage(sheet,tile*(k%8),tile*Math.floor(k/8),tile,tile,data[i]-d/2,data[i+1]-d/2,d,d);
      }
    };
  }
  return {
    gpu:!!gl,
    dot(x,y,size,kind,alpha){
      if(alpha<.008 || size<.34) return;
      data[offset++]=x;data[offset++]=y;data[offset++]=size;data[offset++]=kind;data[offset++]=Math.min(1,alpha);
    },
    paint(w,h,dpr){render(w,h,dpr);offset=0;}
  };
}
