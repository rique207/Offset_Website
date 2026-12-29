// The two rigid parts of the studio emblem share a camera and lighting rig.
// This reader only handles the local interleaved position/normal GLB we build.
function readModel(bytes) {
  const view = new DataView(bytes);
  if (view.getUint32(0,true)!==0x46546c67 || view.getUint32(4,true)!==2 || view.getUint32(8,true)!==bytes.byteLength) throw new Error('Invalid GLB');
  const size=view.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)));
  if(doc.meshes.length!==2) throw new Error('Expected two parts');
  return doc.meshes.map((mesh,i)=>{
    const section=doc.bufferViews[i];
    const data=new Float32Array(bytes,28+size+section.byteOffset,section.byteLength/4);
    return { data, outlines:mesh.extras.outlines };
  });
}

function rotation(x,y,z) {
  const a=Math.cos(x), b=Math.sin(x), c=Math.cos(y), d=Math.sin(y), e=Math.cos(z), f=Math.sin(z);
  return [c*e,c*f,-d, b*d*e-a*f,b*d*f+a*e,b*c, a*d*e+b*f,a*d*f-b*e,a*c];
}

const vertexSource = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 pos;
  layout(location=1) in vec3 norm;
  uniform mat3 rotation;
  uniform vec3 translation;
  out vec3 world;
  out vec3 normal;
  out vec3 local;
  void main(){
    local=pos;
    world=rotation*pos+translation;
    normal=rotation*norm;
    gl_Position=vec4(world.x/565.,world.y/465.,-world.z/1000.,1.-world.z/2650.);
  }`;

const fragmentSource = `#version 300 es
  precision highp float;
  in vec3 world;
  in vec3 normal;
  in vec3 local;
  uniform float part;
  uniform float phase;
  uniform float daylight;
  uniform mat3 rotation;
  out vec4 pixel;

  float softbox(float u, float center, float w) {
    float k=(u-center)/w;
    return exp(-k*k);
  }
  float studio(vec3 ray) {
    float t=ray.x*.77+ray.y*.63+.12*sin(phase*.55);
    float side=.062+.06*max(0.,ray.y)+.12*abs(ray.z);
    side+=.57*softbox(t,-.43,.24)+.84*softbox(t,.73,.093);
    side+=.47*softbox(ray.y,.1,.085)+.43*softbox(ray.x,.24,.12);
    side+=.78*softbox(ray.z,-.42,.037);
    return side;
  }

  void main(){
    vec3 n=normalize(normal);
    vec3 eye=normalize(vec3(0.,0.,2650.)-world);
    vec3 ray=reflect(-eye,n);
    float front=clamp(dot(n,rotation[2]),0.,1.);
    float glancing=pow(1.-max(0.,dot(n,eye)),3.);
    float u=dot(world.xy,vec2(.00107,-.00062));
    u+=.30*(ray.x-ray.y)+.055*sin(.71*phase);
    // Large studio strip lights reflected in the satin front and the bevels.
    float face=.80+.20*softbox(u,-.50,.27)-.22*softbox(u,-.12,.16)
                    +.26*softbox(u,.095,.16)-.31*softbox(u,.42,.20)
                    +.22*softbox(u,.70,.18);
    face+=.08*(world.y/320.);
    face-=part*(.17+.10*softbox(u,.05,.19));
    face=mix(face,.86-face*.76,daylight);
    float sweep=fract(phase*.126+.06)*2.4-1.25;
    face+=.17*softbox(u,sweep,.09)+.08*softbox(u,sweep,.022);
    float light=studio(ray);
    float thickness=local.z;
    float channel=1.-smoothstep(1.,3.,abs(thickness-30.5));
    float stepBack=1.-smoothstep(1.,3.,abs(thickness+35.));
    float side=light*.54+.055;
    side+=.24*smoothstep(32.,40.,thickness);
    side-=.06*smoothstep(0.,40.,-thickness);
    side*=1.-.82*max(channel,stepBack);
    side+=.22*softbox(thickness,26.,.85);
    float edge=.23+light*.70+.34*glancing;
    edge+=.55*softbox(front,.78,.08)+.4*softbox(front,.17,.09);
    float rolled=smoothstep(47.95,49.45,abs(thickness));
    float shade=mix(side,edge,rolled);
    shade=mix(shade,face,smoothstep(.88,.999,front));
    float glint=softbox(u,sweep,.05)*rolled*(1.-smoothstep(.94,.999,front));
    shade+=glint*.75;
    pixel=vec4(vec3(clamp(shade,.025,1.)),1.);
  }`;

function gpu(canvas,parts) {
  const gl=canvas.getContext('webgl2',{ antialias:true,alpha:true,powerPreference:'low-power' });
  if(!gl) return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u=Object.fromEntries(['rotation','translation','part','phase','daylight'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const arrays=parts.map(({data})=>{
    const array=gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
    }
    return array;
  });
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  return (matrix,offsets,phase,light)=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(u.rotation,false,matrix);
    gl.uniform1f(u.phase,phase);
    gl.uniform1f(u.daylight,Number(light));
    arrays.forEach((array,i)=>{
      gl.bindVertexArray(array);
      gl.uniform1f(u.part,i);
      gl.uniform3fv(u.translation,offsets[i]);
      gl.drawArrays(gl.TRIANGLES,0,parts[i].data.length/6);
    });
  };
}

// Project the same model contours through the same camera without WebGL.
// This keeps actual parallax and open sides on devices with GPU restrictions.
function software(canvas,parts) {
  const ctx=canvas.getContext('2d');
  const grayscale=n=>'rgb('+n+' '+n+' '+n+')';
  return (r,offsets,phase,light)=>{
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(canvas.width/1130,0,0,-canvas.height/930,canvas.width/2,canvas.height/2);
    for(const index of [1,0]){
      const [dx,dy,dz]=offsets[index];
      const rings=parts[index].outlines;
      function project([x,y],z){
        const scale=1/(1-(r[2]*x+r[5]*y+r[8]*z+dz)/2650);
        return [(r[0]*x+r[3]*y+r[6]*z+dx)*scale,(r[1]*x+r[4]*y+r[7]*z+dy)*scale];
      }
      const offset=230*(r[6]-r[7]) + Math.sin(phase*.71)*55;
      const gradient=(stops)=>{
        const g=ctx.createLinearGradient(-420-offset,260,420-offset,-260);
        for(const [i,n] of stops) g.addColorStop(i,grayscale(n));
        return g;
      };
      const shell=gradient([[0,70],[.14,210],[.24,40],[.43,13],[.64,110],[.73,30],[1,137]]);
      const bevel=gradient([[0,222],[.23,65],[.46,255],[.71,80],[.95,255],[1,162]]);
      const face=gradient([[0,221],[.13,255],[.38,162],[.61,255],[.87,136],[1,223]].map(([k,n])=>[k,light?230-n*.8:n-index*47]));
      function drawLayer(z,fill,stroke,width) {
        ctx.beginPath();
        for(const loop of rings){
          loop.forEach((v,i)=>{
            const [x,y]=project(v,z);
            if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          });
          ctx.closePath();
        }
        ctx.lineJoin='round';
        ctx.lineWidth=width;
        ctx.fillStyle=fill;
        ctx.fill('evenodd');
        ctx.strokeStyle=stroke;
        ctx.stroke();
      }
      drawLayer(-54,shell,bevel,8);
      for(let z=-50;z<51;z+=4)drawLayer(z,shell,z===30 || z===-34 ? '#191919' : shell,8);
      drawLayer(51,bevel,bevel,10);
      drawLayer(54,face,bevel,3);
    }
  };
}

async function mount() {
  const stage=document.querySelector('.emblem');
  const hero=document.querySelector('.hero');
  const pause=stage.querySelector('.motion-switch');
  let bytes;
  try {
    const response=await fetch('/brand/offset.bin');
    if(!response.ok)throw new Error('Missing compressed model');
    bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  } catch {
    const response=await fetch('/brand/offset.glb');
    if(!response.ok)return;
    bytes=await response.arrayBuffer();
  }
  const parts=readModel(bytes);
  let canvas=stage.querySelector('canvas');
  let render;
  function init() {
    try { render=gpu(canvas,parts); } catch { render=null; }
    if(render){
      stage.dataset.renderer='webgl';
    }else{
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas=replacement;
      render=software(canvas,parts);
      stage.dataset.renderer='software';
    }
  }
  init();

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches;
  let visible=true, frame=0, last=0, phase=0, entrance=paused ? 1 : 0;
  let targetX=0,targetY=0,x=0,y=0,vx=0,vy=0;
  let light=document.documentElement.dataset.theme==='light';
  const clamp=v=>Math.min(1,Math.max(-1,v));
  function paint(){
    const ease=1-Math.pow(1-entrance,4);
    const rise=Math.sin(phase*1.08)*10;
    const matrix=rotation(-.285+y*.145+.027*Math.sin(phase*.83)-.18*(1-ease),
      -.31+x*.235+.047*Math.sin(phase*.72)-.40*(1-ease), .058+.018*Math.sin(phase*.91)+.038*x);
    const drift=(1-ease)*50+3*Math.sin(phase*1.08);
    render(matrix,[[0,rise-drift*.32,0],[drift*.42,rise+drift*.7,-8-drift*.5]],phase,light);
  }
  function animate(now){
    frame=0;
    if(paused||!visible||document.hidden)return;
    const idle=entrance===1 && Math.abs(x-targetX)+Math.abs(y-targetY)<.002;
    if(last && now-last < (idle ? 32 : 15)){frame=requestAnimationFrame(animate);return}
    const dt=last ? Math.min(.055,(now-last)/1000) : 1/60;
    last=now;
    phase+=dt;
    entrance=Math.min(1,entrance+dt/1.45);
    // Exact critically damped spring, with the same settling time at any refresh rate.
    const speed=10.5, decay=Math.exp(-speed*dt);
    const fx=vx+speed*(x-targetX), fy=vy+speed*(y-targetY);
    x=targetX+(x-targetX+fx*dt)*decay;
    y=targetY+(y-targetY+fy*dt)*decay;
    vx=(vx-speed*fx*dt)*decay;
    vy=(vy-speed*fy*dt)*decay;
    paint();
    frame=requestAnimationFrame(animate);
  }
  function play(){
    cancelAnimationFrame(frame);
    last=0;
    stage.classList.toggle('paused',paused||!visible||document.hidden);
    if(!paused && visible && !document.hidden)frame=requestAnimationFrame(animate);
    pause.setAttribute('aria-label',paused?'Play logo motion':'Pause logo motion');
    pause.setAttribute('aria-pressed',String(paused));
  }
  function resize(){
    const ratio=Math.min(2,Math.max(1.25,window.devicePixelRatio||1));
    const w=Math.min(1450,Math.round(canvas.clientWidth*ratio));
    if(!w || (canvas.width===w && stage.classList.contains('ready')))return;
    canvas.width=w;
    canvas.height=Math.round(w*930/1130);
    paint();
  }
  function reset(){targetX=targetY=0}
  hero.addEventListener('pointermove',event=>{
    if(paused||event.pointerType==='touch')return;
    const rect=hero.getBoundingClientRect();
    targetX=clamp((event.clientX/rect.width-.58)*2.4);
    targetY=clamp(((event.clientY-rect.top)/rect.height-.5)*2);
  }, {passive:true});
  hero.addEventListener('pointerleave',reset);
  window.addEventListener('blur',reset);
  pause.addEventListener('click',()=>{paused=!paused;play()});
  reduced.addEventListener('change',()=>{
    paused=reduced.matches;
    if(paused){x=y=vx=vy=phase=0;entrance=1;reset();paint()}
    play();
  });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play()}).observe(stage);
  new MutationObserver(()=>{light=document.documentElement.dataset.theme==='light';paint()})
    .observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  document.addEventListener('visibilitychange',play);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    cancelAnimationFrame(frame);
    stage.classList.remove('ready');
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    init();resize();stage.classList.add('ready');play();
  });
  resize();
  stage.classList.add('ready');
  play();
}

mount().catch(()=>{ /* Keep the original vector-like brand mark as a static fallback. */ });
