/* Orthographic inverse mapping keeps the NASA equirectangular base and the
   forward-projected boundary overlay on exactly the same sphere. */
(() => {
  'use strict';
  const rad = Math.PI / 180;
  const duration = 5850;
  const clip = x => Math.max(0, Math.min(1, x));
  const ease = x => { const t = clip(x); return t*t*(3-2*t); };
  const blend = (a,b,t) => a + (b-a)*t;
  const between = (t,a,b) => ease((t-a)/(b-a));
  const image = new Image();
  image.src = window.AtlasEarthAssets.texture;
  const imageReady = image.decode().then(() => true, () => false);

  function view(t,w,h,landing) {
    const rotate = between(t, .07, .57), approach = between(t, .56, .92);
    const lon = blend(blend(6,103,rotate),118.25,approach);
    const lat = blend(blend(18,33,rotate),36.3,approach);
    const continental = between(t,.39,.68), provincial = between(t,.70,.97);
    const r0 = Math.min(h*.392, w*.38);
    const finalZoom = landing ? landing.radius / r0 : 2.55 * 5.75;
    const zoom = Math.exp(Math.log(2.55)*continental + Math.log(finalZoom/2.55)*provincial);
    return {w,h,t,lon:lon*rad,lat:lat*rad,zoom,r:r0*zoom,
      x:blend(w*(w/h>1.25?.575:.5),landing?.x ?? w*.5,provincial),
      y:blend(h*.475,landing?.y ?? h*.5,provincial)};
  }

  function project(v,lon,lat) {
    const dl=lon*rad-v.lon, phi=lat*rad;
    const cos=Math.cos(phi),sin=Math.sin(phi);
    const xp=cos*Math.sin(dl), yp=sin*Math.cos(v.lat)-cos*Math.cos(dl)*Math.sin(v.lat);
    const z=sin*Math.sin(v.lat)+cos*Math.cos(v.lat)*Math.cos(dl);
    return {x:v.x+v.r*xp,y:v.y-v.r*yp,front:z>.015};
  }

  const frag = [
    'precision highp float;',
    'uniform vec2 size,center,angle; uniform float radius,clouds,alpha,localMix; uniform sampler2D surface,cloud,regional;',
    'void main(){',
    ' vec2 n=(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-center)/radius; n.y=-n.y;',
    ' float r2=dot(n,n); if(r2>=1.)discard; float z=sqrt(1.-r2);',
    ' float a=angle.y,s=sin(a),c=cos(a);',
    ' float lat=asin(clamp(n.y*c+z*s,-1.,1.));',
    ' float lon=angle.x+atan(n.x,z*c-n.y*s);',
    ' vec2 uv=vec2(fract(lon/6.28318530718+.5),.5-lat/3.14159265359);',
    ' vec3 raw=texture2D(surface,uv).rgb;',
    ' vec2 regionUV=vec2((degrees(lon)-105.)/26.,(46.-degrees(lat))/18.);',
    ' vec2 edgeUV=min(regionUV,1.-regionUV);',
    ' float localWeight=smoothstep(0.,.07,min(edgeUV.x,edgeUV.y))*localMix;',
    ' raw=mix(raw,texture2D(regional,clamp(regionUV,0.,1.)).rgb,localWeight);',
    ' float ocean=clamp((raw.b-max(raw.r,raw.g)) * 10.,0.,1.);',
    ' vec3 sea=vec3(.043,.174,.262)+raw*vec3(.37,.30,.28);',
    ' vec3 land=mix(raw,vec3(.32,.51,.47),.13);',
    ' vec3 base=mix(land,sea,ocean);',
    ' float vapor=clamp((texture2D(cloud,uv).r-.09)*1.17,0.,1.)*clouds;',
    ' base=mix(base,vec3(.83,.91,.94),vapor*.77);',
    ' float light=dot(vec3(n,z),normalize(vec3(-.73,.51,.58)));',
    ' float day=smoothstep(-.35,.78,light);',
    ' vec3 rgb=base*(.12+.91*day) + vec3(.017,.043,.057);',
    ' float rim=pow(1.-z,3.5)*(.25+.75*day);',
    ' rgb+=vec3(.15,.45,.57)*rim;',
    ' float edge=(1.-sqrt(r2))*radius;',
    ' gl_FragColor=vec4(rgb,clamp(edge,0.,1.)*alpha);',
    '}'
  ].join('\n');

  function createGPU() {
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
    if (!gl) return null;
    // Browser software GL performs full-frame readbacks. Direct Canvas sampling
    // gives the same projection and avoids these readbacks on such devices.
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    if(debug && /swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))){
      gl.getExtension('WEBGL_lose_context')?.loseContext();return null;
    }
    const shaders=[];
    function shader(type,src) {
      const obj=gl.createShader(type);gl.shaderSource(obj,src);gl.compileShader(obj);
      if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj));
      shaders.push(obj);return obj;
    }
    try {
      const program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 pos; void main(){gl_Position=vec4(pos,0.,1.);}'));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag)); gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const loc=Object.fromEntries(['size','center','angle','radius','surface','cloud','regional','localMix','clouds','alpha'].map(k=>[k,gl.getUniformLocation(program,k)]));
      const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const pos=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
      const tex=[];
      for(const [i,img] of [image,cloudImage||image,regionImage||image].entries()){
        const id=gl.createTexture();tex.push(id);gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,id);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      }
      gl.uniform1i(loc.surface,0);gl.uniform1i(loc.cloud,1);gl.uniform1i(loc.regional,2);gl.uniform1f(loc.alpha,1);
      gl.clearColor(0,0,0,0);
      return {
        draw(ctx,v,dpr) {
          const ratio=Math.min(dpr,Math.sqrt(1400000/(v.w*v.h)),1.5);
          const w=Math.max(1,Math.round(v.w*ratio)),h=Math.max(1,Math.round(v.h*ratio));
          if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
          gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform2f(loc.size,w,h);gl.uniform2f(loc.center,v.x*ratio,v.y*ratio);gl.uniform2f(loc.angle,v.lon,v.lat);
          gl.uniform1f(loc.radius,v.r*ratio);gl.uniform1f(loc.clouds,cloudImage ? 1-between(v.t,.38,.73):0);
          gl.uniform1f(loc.localMix,regionImage?between(v.t,.61,.88):0);
          gl.drawArrays(gl.TRIANGLES,0,3);ctx.drawImage(canvas,0,0,v.w,v.h);
        },
        destroy(){tex.forEach(x=>gl.deleteTexture(x));gl.deleteBuffer(buf);gl.deleteProgram(program);shaders.forEach(x=>gl.deleteShader(x));gl.getExtension('WEBGL_lose_context')?.loseContext();}
      };
    } catch {gl.getExtension('WEBGL_lose_context')?.loseContext();return null;}
  }

  let cloudImage=null;
  let regionImage=null;
  const regionReady=(()=>{
    if(!window.AtlasEarthAssets.region)return Promise.resolve();
    const img=new Image();img.src=window.AtlasEarthAssets.region;
    return img.decode().then(()=>{regionImage=img;},()=>{});
  })();
  const cloudsReady=(()=>{
    if(!window.AtlasEarthAssets.cloud)return Promise.resolve();
    const img=new Image();img.src=window.AtlasEarthAssets.cloud;
    return img.decode().then(()=>{cloudImage=img;},()=>{});
  })();

  function pixelData(img,w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);
    return ctx.getImageData(0,0,w,h).data;
  }
  function createCPU() {
    const c=document.createElement('canvas'),cx=c.getContext('2d');
    const tw=image.width,th=image.height,pixels=pixelData(image,tw,th);
    const cloud=cloudImage?pixelData(cloudImage,tw,th):null;
    const rw=regionImage?.width||0,rh=regionImage?.height||0;
    const regional=regionImage?pixelData(regionImage,rw,rh):null;
    let frame=null;
    return {
      draw(ctx,v) {
        const sc=Math.min(1,Math.sqrt(360000/(v.w*v.h)));
        const w=Math.max(1,Math.round(v.w*sc)),h=Math.max(1,Math.round(v.h*sc));
        if(c.width!==w||c.height!==h||!frame){c.width=w;c.height=h;frame=cx.createImageData(w,h);}
        const s=Math.sin(v.lat),co=Math.cos(v.lat),buf=frame.data,r=v.r*sc;
        const ox=v.x*sc,oy=v.y*sc,cloudBlend=1-between(v.t,.38,.73),localBlend=between(v.t,.61,.88);
        buf.fill(0);
        for(let y=Math.max(0,Math.floor(oy-r));y<Math.min(h,oy+r);y++){
          const ny=(oy-y-.5)/r,span=Math.sqrt(Math.max(0,1-ny*ny));
          for(let x=Math.max(0,Math.ceil(ox-r*span));x<Math.min(w,ox+r*span);x++){
            const nx=(x+.5-ox)/r,z=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
            const lat=Math.asin(Math.min(1,Math.max(-1,ny*co+z*s))),lon=v.lon+Math.atan2(nx,z*co-ny*s);
            const u=(lon/(2*Math.PI)+1.5)%1,vv=.5-lat/Math.PI;
            const i=4*(Math.min(th-1,Math.max(0,Math.floor(vv*th)))*tw+Math.floor(u*tw));
            let red=pixels[i],gr=pixels[i+1],blue=pixels[i+2];
            if(regional&&localBlend>0){
              const ru=(lon/rad-105)/26,rv=(46-lat/rad)/18;
              const weight=localBlend*ease(Math.min(ru,rv,1-ru,1-rv)/.07);
              if(weight>0){
                const j=4*(Math.floor(rv*rh)*rw+Math.floor(ru*rw));
                red=blend(red,regional[j],weight);gr=blend(gr,regional[j+1],weight);blue=blend(blue,regional[j+2],weight);
              }
            }
            const sea=clip((blue-Math.max(red,gr))/25.5);
            let rr=blend(red*.87+10.6,11+.37*red,sea),gg=blend(gr*.87+17,44+.30*gr,sea),bb=blend(blue*.87+15.6,67+.28*blue,sea);
            if(cloud){const vapor=clip((cloud[i]/255-.09)*1.17)*cloudBlend*.77;rr=blend(rr,212,vapor);gg=blend(gg,232,vapor);bb=blend(bb,240,vapor);}
            const day=ease(((-.73*nx+.51*ny+.58*z)/1.062+.35)/1.13),light=.12+.91*day,rim=Math.pow(1-z,3.5)*(.25+.75*day);
            const j=4*(y*w+x);buf[j]=rr*light+4+38*rim;buf[j+1]=gg*light+11+115*rim;buf[j+2]=bb*light+15+145*rim;buf[j+3]=255;
          }
        }
        cx.putImageData(frame,0,0);ctx.drawImage(c,0,0,v.w,v.h);
      },destroy(){}
    };
  }

  let seed=845;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const stars=Array.from({length:245},()=>[rand(),rand(),rand(),rand()]);
  function space(ctx,v) {
    const {w,h,x,y,r}=v;
    ctx.fillStyle='#08151c';ctx.fillRect(0,0,w,h);
    const dark=ctx.createRadialGradient(x-r*.25,y-r*.2,0,x,y,Math.max(w,h));
    dark.addColorStop(0,'#132d36');dark.addColorStop(.55,'#091921');dark.addColorStop(1,'#050e15');
    ctx.fillStyle=dark;ctx.fillRect(0,0,w,h);
    if(v.zoom<3) {
      for(const [sx,sy,mag,hue] of stars){
        ctx.fillStyle='rgba('+ (hue>.8?'207,185,149':'176,213,222')+','+(.12+.48*mag)+')';
        ctx.beginPath();ctx.arc(sx*w,sy*h,.22+.75*mag**3,0,Math.PI*2);ctx.fill();
      }
      const halo=ctx.createRadialGradient(x,y,r*.997,x,y,r*1.14);
      halo.addColorStop(0,'rgba(116,210,234,.52)');halo.addColorStop(.04,'rgba(68,178,211,.32)');
      halo.addColorStop(.22,'rgba(33,131,158,.13)');halo.addColorStop(1,'rgba(25,118,143,0)');
      ctx.fillStyle=halo;ctx.fillRect(x-r*1.14,y-r*1.14,r*2.28,r*2.28);
    }
  }

  function strokes(ctx,v,rings,color,width,fill) {
    if(!rings?.length)return;
    ctx.beginPath();
    for(const ring of rings){
      let moved=false,all=true;
      for(const pair of ring){
        const p=project(v,pair[0],pair[1]);
        if(!p.front){moved=false;all=false;continue;}
        if(moved)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
        moved=true;
      }
      if(all&&fill)ctx.closePath();
    }
    if(fill){ctx.fillStyle=fill;ctx.fill('evenodd');}
    ctx.lineJoin='round';ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function overlay(ctx,v) {
    const china=between(v.t,.35,.55)*(1-between(v.t,.78,.98));
    const province=between(v.t,.54,.77);
    const {chinaRings,provinceRings,cityRings}=window.AtlasEarthAssets;
    if(china>.005)strokes(ctx,v,chinaRings,'rgba(171,224,210,'+china*.84+')',1.1,'rgba(106,187,175,'+china*.13+')');
    if(province>.005){
      ctx.fillStyle='rgba(4,23,34,'+ (.40*between(v.t,.72,.96))+')';ctx.fillRect(0,0,v.w,v.h);
      strokes(ctx,v,provinceRings,'rgba(127,243,211,'+province+')',1.8,'rgba(53,169,145,'+province*.35+')');
      const survey=between(v.t,.78,.93);
      if(survey>.005)strokes(ctx,v,cityRings,'rgba(180,240,213,'+survey*.44+')',.85);
    }
    const anchor=project(v,118.25,36.3),show=between(v.t,.30,.52);
    if(show<.005||!anchor.front)return;
    const {x,y}=anchor;
    ctx.save();ctx.globalAlpha=show;ctx.strokeStyle='#a6edd9';ctx.fillStyle='#cdfbea';
    const pulse=(v.t*4)%1;
    ctx.lineWidth=1;ctx.globalAlpha=show*(1-pulse)*.7;ctx.beginPath();ctx.arc(x,y,6+13*pulse,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=show;ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fill();
    if(y>45&&x<v.w-134){
      ctx.beginPath();ctx.moveTo(x+5,y-4);ctx.lineTo(x+20,y-19);ctx.lineTo(x+31,y-19);ctx.stroke();
      ctx.font='600 13px "Microsoft YaHei", sans-serif';ctx.fillStyle='rgba(5,23,31,.9)';
      ctx.fillRect(x+32,y-33,77,26);ctx.fillStyle='#d9f8eb';ctx.fillText('山东省',x+40,y-15);
    }
    ctx.restore();
  }

  function mount(canvas,handlers={}) {
    const ctx=canvas.getContext('2d',{alpha:false});
    let current=null,job=0,alive=true,active=false,stage='',renderer,rendered=-100,frameId=0;
    function frame(t) {
      const rect=canvas.getBoundingClientRect();
      const w=rect.width||canvas.parentElement?.clientWidth||window.innerWidth;
      const h=rect.height||canvas.parentElement?.clientHeight||window.innerHeight;
      const dpr=Math.min(window.devicePixelRatio||1,1.6),pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
      if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const landing=t>=.70 ? handlers.landing?.(rect) : null;
      const v=view(t,w,h,landing);space(ctx,v);renderer?.draw(ctx,v,dpr);overlay(ctx,v);
      const label=t<.465?'earth':t<.76?'china':'shandong';
      if(label!==stage){stage=label;handlers.onStage?.(label);}
      handlers.onProgress?.(t);
    }
    async function play() {
      const id=++job;active=true;stage='';current=null;rendered=-100;cancelAnimationFrame(frameId);
      const [ready]=await Promise.all([imageReady,cloudsReady,regionReady]);
      if(!alive||job!==id)return;
      if(!ready){skip();return;}
      renderer ||= createGPU() || createCPU();
      function animate(now) {
        if(!active||!alive||id!==job)return;
        current??=now;
        const t=clip((now-current)/duration);
        if(now-rendered>=28||t>=1){frame(t);rendered=now;}
        if(t>=1){active=false;handlers.onFinish?.();}else frameId=requestAnimationFrame(animate);
      }
      frameId=requestAnimationFrame(animate);
    }
    function skip() {
      if(!alive||!active)return;
      ++job;active=false;cancelAnimationFrame(frameId);handlers.onProgress?.(1);handlers.onFinish?.();
    }
    function destroy() {alive=active=false;++job;cancelAnimationFrame(frameId);renderer?.destroy();}
    return {play,skip,destroy};
  }
  window.AtlasGlobe={mount};
})();

