// A tiny texture atlas shared by the WebGL point renderer and its Canvas fallback.
const tile = 96;
function atlas() {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = tile * 4;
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
  for(let i=0;i<16;i++){
    c.save();c.translate((i%4+.5)*tile,(Math.floor(i/4)+.5)*tile);
    if(i===0 || i===1 || i===2) {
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
        uv=vec2(mod(sprite.x,4.),floor(sprite.x/4.));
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
        vec4 sampleColor=texture2D(sheet,(uv+.011+.978*gl_PointCoord)/4.);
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
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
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
        context.drawImage(sheet,96*(k%4),96*Math.floor(k/4),96,96,data[i]-d/2,data[i+1]-d/2,d,d);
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
