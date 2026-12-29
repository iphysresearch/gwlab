/* v1.5 GPU/WebGL2 credible-region view with a Canvas2D fallback. */
(function(root){
  'use strict';
  const finite=Number.isFinite;
  const MAX_DRAW_ROWS=5000;
  const VERT=`#version 300 es\nprecision highp float;\nin vec3 a_position;\nin vec4 a_color;\nin float a_size;\nuniform float u_az,u_el,u_scale,u_aspect,u_pointScale;\nout vec4 v_color;\nvoid main(){\n  float ca=cos(u_az),sa=sin(u_az),ce=cos(u_el),se=sin(u_el);\n  vec3 p=a_position;\n  float xa=p.x*ca-p.y*sa;\n  float ya=p.x*sa+p.y*ca;\n  float yy=ya*ce-p.z*se;\n  float depth=ya*se+p.z*ce;\n  gl_Position=vec4(xa*u_scale/u_aspect,-yy*u_scale,0.02-depth*0.00001,1.0);\n  gl_PointSize=max(1.0,a_size*u_pointScale);\n  v_color=vec4(a_color.rgb,a_color.a*clamp(0.35+0.65*(depth+1.0)*0.5,0.15,1.0));\n}`;
  const FRAG=`#version 300 es\nprecision mediump float;\nin vec4 v_color;\nout vec4 outColor;\nvoid main(){vec2 q=gl_PointCoord*2.0-1.0;if(dot(q,q)>1.0)discard;outColor=v_color;}`;
  function compile(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'WebGL shader compile failed');return s}
  function program(gl){const p=gl.createProgram();gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,VERT));gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'WebGL program link failed');return p}
  function make(canvas,status,opts={}){
    if(!canvas)return null;
    const state={rows:[],volume:null,level:.9,slice:.5,azimuth:.55,elevation:.35,drag:false,lastX:0,lastY:0,renderMs:0,gpu:false,mode:'2d-fallback',drawRows:0,totalRows:0,drawCells:0};
    let gl=null,prog=null,buf=null,loc=null,geometry=null;
    try{gl=canvas.getContext?.('webgl2',{antialias:true,preserveDrawingBuffer:false,alpha:true});if(gl){prog=program(gl);buf=gl.createBuffer();loc={pos:gl.getAttribLocation(prog,'a_position'),color:gl.getAttribLocation(prog,'a_color'),size:gl.getAttribLocation(prog,'a_size'),az:gl.getUniformLocation(prog,'u_az'),el:gl.getUniformLocation(prog,'u_el'),scale:gl.getUniformLocation(prog,'u_scale'),aspect:gl.getUniformLocation(prog,'u_aspect'),pointScale:gl.getUniformLocation(prog,'u_pointScale')};state.gpu=true;state.mode='webgl2';gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}}catch(_){gl=null;prog=null;buf=null;loc=null;state.gpu=false;state.mode='2d-fallback'}
    const api={
      set(payload={}){const changedRows=Object.prototype.hasOwnProperty.call(payload,'rows'),changedLevel=Object.prototype.hasOwnProperty.call(payload,'level');Object.assign(state,payload);if(changedRows||changedLevel){const rows=Array.isArray(state.rows)?state.rows:[];state.totalRows=rows.length;try{state.volume=root.posteriorAdapter13?.jointVolume(rows,state.level,18)||null}catch(_){state.volume=null}}rebuild();draw();return state.volume},
      setLevel(v){state.level=Math.max(.5,Math.min(.99,Number(v)||.9));return api.set({level:state.level})},
      setSlice(v){state.slice=Math.max(0,Math.min(1,Number(v)||0));rebuild();draw();return state.slice},
      reset(){state.azimuth=.55;state.elevation=.35;state.slice=.5;rebuild();draw()},
      resize(){draw()},
      state(){return {...state,rows:undefined,volume:state.volume?{level:state.volume.level,bins:state.volume.bins,credibleMass:state.volume.credibleMass,points:state.volume.points.length}:null}}
    };
    function points(){const vol=state.volume,raw=Array.isArray(state.rows)?state.rows:[],toSky=root.posteriorAdapter13?.rowToSky||(()=>null),rows=raw.slice(0,MAX_DRAW_ROWS).map(toSky).filter(Boolean),cells=(vol?.points||[]).filter(p=>{const z0=vol.bounds?.zmin??-Infinity,z1=vol.bounds?.zmax??Infinity;return p.z<=z0+state.slice*(z1-z0)}),all=rows.concat(cells);state.drawRows=rows.length;state.drawCells=cells.length;if(!all.length)return {rows,cells,all,cx:0,cy:0,cz:0,maxR:1};const cx=all.reduce((a,p)=>a+p.x,0)/all.length,cy=all.reduce((a,p)=>a+p.y,0)/all.length,cz=all.reduce((a,p)=>a+p.z,0)/all.length,maxR=Math.max(...all.map(p=>Math.hypot(p.x-cx,p.y-cy,p.z-cz)),1e-9);return {rows,cells,all,cx,cy,cz,maxR}}
    function rebuild(){geometry=points();if(!gl||!buf)return;const g=geometry,n=g.all.length,arr=new Float32Array(n*8);let k=0;for(const p of g.rows){arr[k++]=p.x-g.cx;arr[k++]=p.y-g.cy;arr[k++]=p.z-g.cz;arr[k++]=.49;arr[k++]=.78;arr[k++]=.91;arr[k++]=.8;arr[k++]=1.8}for(const p of g.cells){arr[k++]=p.x-g.cx;arr[k++]=p.y-g.cy;arr[k++]=p.z-g.cz;arr[k++]=1.;arr[k++]=.75;arr[k++]=.44;arr[k++]=.86;arr[k++]=3.2}gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.DYNAMIC_DRAW);geometry.buffer=arr}
    function statusText(){const vol=state.volume;return `三维天区 ${Math.round(state.level*100)}% HPD · 可信质量 ${(vol?.credibleMass||0).toFixed(4)} · 切片 ${Math.round(state.slice*100)}% · ${state.drawCells} cells · ${state.drawRows}/${state.totalRows} samples · ${state.renderMs.toFixed(1)} ms · ${state.gpu?'WebGL2 GPU':'2D fallback ready'}`}
    function draw2d(g,w,h,d){const c=canvas.getContext?.('2d');if(!c)return;c.fillStyle='#061421';c.fillRect(0,0,w,h);if(!state.volume||!g.rows.length){c.fillStyle='#ffcd88';c.font=`${12*d}px ui-sans-serif`;c.fillText('三维后验尚未就绪',12*d,22*d);return}const scale=.43*Math.min(w,h)/g.maxR,az=state.azimuth,el=state.elevation,project=p=>{const x=p.x-g.cx,y=p.y-g.cy,z=p.z-g.cz,xa=x*Math.cos(az)-y*Math.sin(az),ya=x*Math.sin(az)+y*Math.cos(az),yy=ya*Math.cos(el)-z*Math.sin(el),depth=ya*Math.sin(el)+z*Math.cos(el);return{x:w/2+scale*xa,y:h/2-scale*yy,depth}};const dot=(p,col,r)=>{const q=project(p);c.fillStyle=col;c.globalAlpha=Math.max(.18,Math.min(1,(q.depth/g.maxR+1)/2));c.beginPath();c.arc(q.x,q.y,r*d,0,Math.PI*2);c.fill()};c.strokeStyle='rgba(125,190,220,.25)';c.lineWidth=d;c.beginPath();c.ellipse(w/2,h/2,scale*g.maxR*.7,scale*g.maxR*.3,0,0,Math.PI*2);c.stroke();for(const p of g.rows)dot(p,'#7dc6e8',1.5);for(const p of g.cells)dot(p,'#ffbe6f',3);c.globalAlpha=1;c.fillStyle='#c2d8e5';c.font=`${11*d}px ui-sans-serif`;c.fillText(`3D sky ${Math.round(state.level*100)}% HPD · slice ${Math.round(state.slice*100)}% · ${g.cells.length} cells`,12*d,18*d);c.fillStyle='#7dc6e8';c.fillText('drag rotate · wheel changes slice · blue samples · orange HPD',12*d,34*d)}
    function draw(){const t0=performance.now(),d=root.devicePixelRatio||1,box=canvas.getBoundingClientRect?.()||{width:640,height:320},w=Math.max(320,Math.round((box.width||640)*d)),h=Math.max(240,Math.round((box.height||320)*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}const g=geometry||points();if(gl&&prog&&buf&&g.all.length){gl.viewport(0,0,w,h);gl.clearColor(.024,.078,.11,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,buf);const stride=8*4;gl.enableVertexAttribArray(loc.pos);gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,stride,0);gl.enableVertexAttribArray(loc.color);gl.vertexAttribPointer(loc.color,4,gl.FLOAT,false,stride,3*4);gl.enableVertexAttribArray(loc.size);gl.vertexAttribPointer(loc.size,1,gl.FLOAT,false,stride,7*4);gl.uniform1f(loc.az,state.azimuth);gl.uniform1f(loc.el,state.elevation);gl.uniform1f(loc.scale,.86/g.maxR);gl.uniform1f(loc.aspect,w/h);gl.uniform1f(loc.pointScale,d);gl.drawArrays(gl.POINTS,0,g.all.length)}else draw2d(g,w,h,d);state.renderMs=performance.now()-t0;if(status)status.textContent=statusText()}
    canvas.addEventListener?.('pointerdown',e=>{state.drag=true;state.lastX=e.clientX;state.lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId)});canvas.addEventListener?.('pointermove',e=>{if(!state.drag)return;state.azimuth+=(e.clientX-state.lastX)*.01;state.elevation=Math.max(-1.3,Math.min(1.3,state.elevation+(e.clientY-state.lastY)*.01));state.lastX=e.clientX;state.lastY=e.clientY;draw()});canvas.addEventListener?.('pointerup',e=>{state.drag=false;canvas.releasePointerCapture?.(e.pointerId)});canvas.addEventListener?.('wheel',e=>{e.preventDefault();api.setSlice(state.slice+(e.deltaY>0?-.04:.04))},{passive:false});if(typeof ResizeObserver==='function')new ResizeObserver(()=>draw()).observe(canvas);else if(root.addEventListener)root.addEventListener('resize',()=>draw(),{passive:true});return api;
  }
  root.sky3d15={create:make,MAX_DRAW_ROWS};
  if(typeof module==='object'&&module.exports)module.exports=root.sky3d15;
})(typeof globalThis!=='undefined'?globalThis:this);

;
/* v1.6 GPU/memory instrumentation wrapper for the v1.5 WebGL2 credible view. */
(function(root){
  'use strict';
  const finite=Number.isFinite;
  function heapBytes(){
    try{return finite(Number(root.performance?.memory?.usedJSHeapSize))?Number(root.performance.memory.usedJSHeapSize):null}catch(_){return null}
  }
  function memoryMetrics(state,canvas){
    const rows=Math.max(0,Number(state?.drawRows)||0),cells=Math.max(0,Number(state?.drawCells)||0),points=rows+cells;
    const gpuBufferBytes=points*8*4;
    const canvasBytes=Math.max(0,Number(canvas?.width)||0)*Math.max(0,Number(canvas?.height)||0)*4;
    return {scope:'known GPU vertex buffer + canvas backing store',drawRows:rows,drawCells:cells,drawPoints:points,gpuBufferBytes,canvasBytes,knownBytes:gpuBufferBytes+canvasBytes,jsHeapUsedBytes:heapBytes()};
  }
  function make(canvas,status,opts={}){
    const factory=root.sky3d15?.create;
    if(typeof factory!=='function')return null;
    const base=factory(canvas,status,opts);
    if(!base)return null;
    const api={...base};
    const originalState=base.state.bind(base);
    function snapshot(){const state=originalState();const perf={renderMs:Number(state.renderMs)||0,totalRows:Number(state.totalRows)||0,drawRows:Number(state.drawRows)||0,drawCells:Number(state.drawCells)||0,gpu:Boolean(state.gpu),mode:state.mode||'2d-fallback'};return {performance:perf,memory:memoryMetrics(state,canvas),state};}
    function refresh(){const snap=snapshot();api._last=snap;const session=root.GWLabSession17;if(session){try{session.set({metrics:{sky3d16:{performance:snap.performance,memory:snap.memory}}},'sky3d16-metrics')}catch(_){}}return snap}
    for(const name of ['set','setLevel','setSlice','reset','resize']){
      if(typeof base[name]==='function')api[name]=function(...args){const out=base[name](...args);refresh();return out}
    }
    api.state=()=>{const snap=refresh();return {...snap.state,performance:snap.performance,memory:snap.memory}}
    api.metrics=()=>refresh();
    api.memory=()=>refresh().memory;
    api.performance=()=>refresh().performance;
    refresh();
    root.sky3d16.last=api;
    return api;
  }
  const api={version:'1.6.0',create:make,memoryMetrics};
  root.sky3d16=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;