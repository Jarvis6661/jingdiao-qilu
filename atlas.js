'use strict';
const one=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const icons={search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 4.8 4.8"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/>',globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',layers:'<path d="m3 8 9-5 9 5-9 5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',fit:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',skip:'<path d="m5 5 10 7-10 7zm13 0v14"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',file:'<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h8"/>'};
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>'}
function addIcons(){all('i[data-icon]:empty').forEach(e=>e.innerHTML=icon(e.dataset.icon))}
addIcons();
const E=window.Eco,D=window.ATLAS_ROWS,S=window.ATLAS_SHAPES,I=E.index(D);
const shapeByName=new Map(S.counties.map(f=>[f.n,f]));
const trueColors=['#bb303c','#f3ebd7','#f38b31','#548d70'];
const tags=E.kinds, layerLabels={both:'综合分区',air:'空气净化',heat:'气候调节'};

const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={year:2022,layer:'both',metric:'ratio',filter:null,county:'市北区',hasSelection:false,hover:null,zoom:1,dx:0,dy:0};
const byCounty=(name,year=state.year)=>I.counties.get(name)?.find(r=>r.year===year);
const value=v=>(v>0?'+':'')+v.toFixed(3);
const ratioRamp=['#ff3200','#ff9500','#fff800','#77a800','#126400'];
const ramp={
 airS:['#fff5d6','#fadd99','#f5c45b','#cc9034','#a45e0d'],
 airD:['#e9f6df','#bae0bf','#89c99e','#559c80','#236f63'],
 heatS:['#fce8e1','#f5c2bd','#ef9d99','#c76a76','#a13c57'],
 heatD:['#f2eaf7','#d4c5e4','#b6a0d1','#8b74ae','#61488c']
};
const serviceNames={ratio:'供需比',S:'供给',D:'需求',water:'水源涵养供需比'};
const field=()=>state.layer==='aux'?'water':state.layer+(state.metric==='ratio'?'Ratio':state.metric);
const unit=()=>['S','D'].includes(state.metric)?(state.layer==='air'?'元/hm²':'万元/hm²'):'';
const metricTitle=()=>state.layer==='both'?'综合分区':(layerLabels[state.layer]||'')+serviceNames[state.metric];
let limits=[0,1];
function cat(r){return E.kind(r);}
function countyColor(r){
 if(state.layer==='both')return trueColors[cat(r)];
 const colors=ramp[field()]||ratioRamp;
 const t=Math.max(0,Math.min(1,(r[field()]-limits[0])/(limits[1]-limits[0]||1)))*(colors.length-1);
 const i=Math.min(colors.length-2,Math.floor(t)),a=parseInt(colors[i].slice(1),16),b=parseInt(colors[i+1].slice(1),16);
 const rgb=[16,8,0].map(k=>Math.round(((a>>k)&255)*(1-t+i)+((b>>k)&255)*(t-i)));
 return '#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
}
function reading(r){return state.layer==='both'?tags[cat(r)]:metricTitle()+' '+r[field()].toFixed(3)+' '+unit();}
function tint(hex,f){let n=parseInt(hex.slice(1),16);const a=[n>>16,n>>8&255,n&255].map(v=>Math.round(f<0?v*(1+f):v+(255-v)*f));return 'rgb('+a.join(',')+')'}
const svg=one('#atlas-map');
const ns='http://www.w3.org/2000/svg';
function el(k,attrs,parent){const n=document.createElementNS(ns,k);for(const [key,val] of Object.entries(attrs))n.setAttribute(key,String(val));if(parent)parent.append(n);return n}
function gradients(){const defs=svg.querySelector('defs');for(const [l,palette] of [['both',trueColors]])palette.forEach((v,i)=>{const g=el('linearGradient',{id:'f-'+l+i,x1:'16%',y1:'0%',x2:'82%',y2:'100%'},defs);[[0,.09],[.55,-.025],[1,-.15]].forEach(([x,t])=>el('stop',{offset:x,'stop-color':tint(v,t)},g));});}
const face={},hits={},tex=()=>window.ATLAS_TERRAIN;
function makeMap(){
 gradients();
 const grid=one('#graticule');
 S.grid.forEach(g=>{if(g.x!=null){el('line',{x1:g.x,x2:g.x,y1:-170,y2:720,stroke:'#719296','stroke-opacity':'.16','stroke-width':.8,'stroke-dasharray':'3 7'},grid);if(g.x>0&&g.x<1000)el('text',{x:g.x+5,y:21,class:'grid-label'},grid).textContent=g.t;}else{el('line',{x1:-160,x2:1160,y1:g.y,y2:g.y,stroke:'#719296','stroke-opacity':'.16','stroke-width':.8,'stroke-dasharray':'3 7'},grid);if(g.y>0&&g.y<560)el('text',{x:10,y:g.y-5,class:'grid-label'},grid).textContent=g.t;}});
 el('text',{x:633,y:56,class:'sea-label'},grid).textContent='渤 海';el('text',{x:866,y:383,class:'sea-label'},grid).textContent='黄 海';
 const rel=one('#relief'),base=el('path',{id:'province-shape',d:S.outline},svg.querySelector('defs'));
 const use=(p,props)=>el('use',{href:'#province-shape',...props},p);
 use(rel,{fill:'#020c10',opacity:.86,transform:'translate(3 20)',filter:'url(#land-shadow)'});
 for(let n=10;n>=1;n--)use(rel,{fill:tint('#284348',-.38+n*.021),stroke:n%3===0?'#567071':'#29444b','stroke-width':.55,transform:'translate('+n*.22+' '+n+')'});
 use(rel,{fill:'#688b85',stroke:'#b4c7b4','stroke-width':1.6});
 const county=one('#counties'),faces=S.counties;
 faces.forEach(f=>{face[f.n]=el('path',{class:'county-face',d:f.p,'fill-rule':'evenodd','data-county':f.n},county)});
 const terrain=tex();
 if(terrain){const defs=svg.querySelector('defs'),clip=el('clipPath',{id:'landmask'},defs);use(clip,{});el('image',{id:'slope',x:terrain.x,y:terrain.y,width:terrain.w,height:terrain.h,href:terrain.url,preserveAspectRatio:'none'},defs);const tg=el('g',{'clip-path':'url(#landmask)','pointer-events':'none'},one('#city-strokes'));el('use',{href:'#slope'},tg);}
 S.cities.forEach(c=>{el('path',{class:'city-line',d:c.p},one('#city-strokes'));let [x,y]=c.a;const shift={'青岛市':[2,0],'济南市':[-5,-4],'潍坊市':[7,3],'泰安市':[-4,1],'淄博市':[0,-2],'枣庄市':[2,3]}[c.n]||[0,0];x+=shift[0];y+=shift[1];const t=el('text',{class:'city-text',x,y},one('#city-labels'));t.textContent=c.n.replace(/市$/,'');});
 faces.forEach(f=>{const p=el('path',{d:f.p,class:'hit','data-hit':f.n,role:'button',tabindex:f.n===state.county?0:-1,'aria-label':f.c+' '+f.n,'fill-rule':'evenodd'},one('#hits'));hits[f.n]=p});
}
function repaint(){
 const combined=state.layer==='both',counts=[0,0,0,0];
 const values=I.byYear.get(state.year).map(r=>r[field()]);
 if(!combined)limits=[Math.min(...values),Math.max(...values)];
 const tabs=combined||state.layer==='aux'?[]:['ratio','S','D'];
 one('#sub-layers').hidden=!tabs.length;
 one('#sub-layers').innerHTML=combined?'':tabs.map(k=>'<button data-metric="'+k+'" class="'+(k===state.metric?'on':'')+'" aria-pressed="'+(k===state.metric)+'">'+serviceNames[k]+'</button>').join('');
 for(const f of S.counties){
  const r=byCounty(f.n),k=cat(r);counts[k]++;
  face[f.n].setAttribute('fill',combined?'url(#f-both'+k+')':countyColor(r));
  face[f.n].style.opacity=state.filter==null||k===state.filter?'1':'.16';
  hits[f.n].setAttribute('aria-label',f.c+' '+f.n+' '+reading(r));
 }
 one('#legend-title').textContent=combined?'供需分区构成':metricTitle()+(unit()?'（'+unit()+'）':'');
 const colors=ramp[field()]||ratioRamp;
 one('#stack').style.background=combined?'':'linear-gradient(to right,'+colors.join(',')+')';
 one('#stack').innerHTML=combined?counts.map((n,i)=>'<i style="flex:'+n+';background:'+trueColors[i]+'"></i>').join(''):'';
 one('#legend').innerHTML=combined?counts.map((n,i)=>'<button class="legend-row '+(state.filter===i?'active':'')+'" data-class="'+i+'" aria-pressed="'+(state.filter===i)+'"><i class="swatch" style="--tone:'+trueColors[i]+'"></i><span>'+tags[i]+'</span><b>'+n+'</b><small>'+(n/136*100).toFixed(1)+'%</small></button>').join(''):'<div class="ramp-values"><span>'+limits[0].toFixed(3)+'</span><span>'+limits[1].toFixed(3)+'</span></div>';
 one('#clear-filter').hidden=state.filter===null;one('#summary-year').textContent=state.year;
 all('[data-year]').forEach(b=>{b.classList.toggle('on',+b.dataset.year===state.year);b.setAttribute('aria-pressed',String(+b.dataset.year===state.year))});
 all('[data-layer]').forEach(b=>{b.classList.toggle('on',b.dataset.layer===state.layer);b.setAttribute('aria-pressed',String(b.dataset.layer===state.layer))});
 renderCounty();syncLifts();
}
function pill(k){return '<span class="pill" style="--tone:'+trueColors[k]+'"><i></i>'+tags[k]+'</span>'}
function trend(rows){
 const values=rows.flatMap(r=>[r.airRatio,r.heatRatio]),lo=Math.min(0,...values),hi=Math.max(0,...values);const length=hi-lo||1, Y=v=>8+(hi-v)/length*32, X=[12,122,232];
 const line=(key,col)=>'<polyline fill="none" stroke="'+col+'" stroke-width="1.8" points="'+rows.map((r,i)=>X[i]+','+Y(r[key])).join(' ')+'"/>'+rows.map((r,i)=>'<circle cx="'+X[i]+'" cy="'+Y(r[key])+'" r="'+(r.year===state.year?3:2)+'" fill="'+col+'" stroke="#16282e"/>').join('');
 return '<svg class="trend" viewBox="0 0 244 61" role="img" aria-label="县区三期净气与调温供需比折线，精确值见完整档案"><path d="M12 '+Y(0)+'H232" stroke="#516663" stroke-dasharray="3 4"/>'+line('airRatio','#dfb578')+line('heatRatio','#85b9c8')+X.map((x,i)=>'<text x="'+x+'" y="57" fill="#9fb6af" font-family="Arial" font-size="10" text-anchor="middle">'+rows[i].year+'</text>').join('')+'</svg>';
}
function renderCounty(){const rows=I.counties.get(state.county),r=byCounty(state.county);one('#county-detail').innerHTML='<div class="county-line"><small>'+r.city+' / '+state.year+' 年</small><h3>'+r.name+'</h3>'+pill(E.kind(r))+'</div>'+(state.layer!=='both'?'<p class="metric-readout">'+reading(r)+'</p>':'')+'<div class="ratio-row"><span>净气供需比</span><b>'+value(r.airRatio)+'</b></div><div class="ratio-row"><span>调温供需比</span><b>'+value(r.heatRatio)+'</b></div><div class="chart-head"><b>三期变化</b><small><span style="color:#dfb578">●</span> 净气　<span style="color:#85b9c8">●</span> 调温</small></div>'+trend(rows)+'<button id="full-record" class="more-button"><i data-icon="file"></i>查看完整档案</button>';addIcons();}
const activeLifts=new Map();
function createLift(name){
 const f=shapeByName.get(name);
 const container=el('g',{class:'county-lift','data-raised':name},one('#lift'));
 const defs=el('defs',{},container),id='raised-shape-'+f.id;
 el('path',{id,d:f.p,'fill-rule':'evenodd'},defs);
 const sides=[];
 for(let level=1;level<6;level++){
  const side=el('use',{href:'#'+id,class:'lift-plane'},container);
  side.style.setProperty('--level',level);
  sides.push(side);
 }
 const top=el('g',{class:'lift-plane'},container);
 top.style.setProperty('--level',6);
 const surface=el('use',{href:'#'+id,class:'lift-surface'},top);
 if(tex()){
  const mask=el('clipPath',{id:id+'-mask'},defs);
  el('use',{href:'#'+id},mask);
  el('use',{href:'#slope','clip-path':'url(#'+id+'-mask)'},top);
 }
 const parts={container,sides,surface,color:null,timer:0};
 activeLifts.set(name,parts);
 // Establish the resting position before the first transition.
 getComputedStyle(top).transform;
 return parts;
}
function syncLifts(){
 const wanted=new Set();
 if(state.hasSelection && (state.filter===null || cat(byCounty(state.county))===state.filter))wanted.add(state.county);
 if(state.hover)wanted.add(state.hover);
 for(const name of wanted){
  const parts=activeLifts.get(name)||createLift(name);
  clearTimeout(parts.timer);parts.timer=0;
  const color=countyColor(byCounty(name));
  if(parts.color!==color){
   parts.sides.forEach((node,i)=>node.setAttribute('fill',tint(color,-.49+i*.045)));
   parts.surface.setAttribute('fill',tint(color,.15));parts.color=color;
  }
  parts.container.classList.add('raised');
 }
 for(const [name,parts] of activeLifts){
  if(wanted.has(name)||parts.timer)continue;
  parts.container.classList.remove('raised');
  parts.timer=setTimeout(()=>{
   parts.container.remove();activeLifts.delete(name);
  },340);
 }
}
function hover(n,clientX,clientY){const t=one('#tip');
 if(n!==state.hover){state.hover=n;syncLifts();if(n){const r=byCounty(n),k=cat(r);t.innerHTML='<strong>'+r.name+'</strong><em>'+r.city+'</em><div class="tipclass"><i class="swatch" style="--tone:'+countyColor(r)+'"></i>'+reading(r)+'</div><div>净气 '+value(r.airRatio)+'　调温 '+value(r.heatRatio)+'</div>';}}
 t.hidden=!n;if(!n)return;
 const b=one('.map-panel').getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;let x=clientX-b.left+16,y=clientY-b.top+16;if(x+w>b.width-8)x=clientX-b.left-w-14;if(y+h>b.height-35)y=clientY-b.top-h-12;t.style.left=Math.max(8,x)+'px';t.style.top=Math.max(8,y)+'px';
}
function pick(n,focusMap=false){if(!shapeByName.has(n))return;hits[state.county].setAttribute('tabindex',-1);state.county=n;state.hasSelection=true;hits[n].setAttribute('tabindex',0);if(state.filter!==null&&cat(byCounty(n))!==state.filter)state.filter=null;
 if(focusMap){const [x,y]=shapeByName.get(n).a;state.zoom=2.1;state.dx=500-x*state.zoom;state.dy=280-y*state.zoom;transformView();}
 repaint();loadWeather();}
const terrainBounds=tex();
function geoPoint(lon,lat){
 return {x:terrainBounds.x+(lon-114)*terrainBounds.w/10,
         y:terrainBounds.y+(39-lat)*terrainBounds.h/5};
}
const northwest=geoPoint(70,55),southeast=geoPoint(138,2);
const countryCenter={x:(northwest.x+southeast.x)/2,y:(northwest.y+southeast.y)/2};
const provinceLabels=[];
function buildBasemap(){
 const background=one('#satellite');
 function image(west,north,east,south,url){
  const a=geoPoint(west,north),b=geoPoint(east,south);
  el('image',{x:a.x,y:a.y,width:b.x-a.x,height:b.y-a.y,href:url,preserveAspectRatio:'none'},background);
 }
 image(-180,90,180,-90,window.AtlasEarthAssets.texture);
 image(50,65,155,-12,'assets/china-satellite.webp');
 for(const province of window.ATLAS_PROVINCES){
  const {name,anchor,rings}=province;
  if(name!=='山东省'){
   const path=rings.map(r=>r.map(([lon,lat],i)=>{
    const p=geoPoint(lon,lat);return (i?'L':'M')+p.x.toFixed(1)+','+p.y.toFixed(1);
   }).join('')+'Z').join('');
   el('path',{d:path,class:'province-border'},one('#provinces'));
  }
  if(!name || !anchor)continue;
  const p=geoPoint(...anchor),capital=name==='北京市';
  const title=name.replace(/(?:壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区|省|市)$/,'');
  const group=el('g',{},one('#province-labels'));
  const line=el('line',{class:'label-leader'},group);
  if(capital){
   const points=Array.from({length:10},(_,i)=>{
    const angle=(i*36-90)*Math.PI/180,r=i%2?3.5:8.5;
    return (r*Math.cos(angle)).toFixed(2)+','+(r*Math.sin(angle)).toFixed(2);
   }).join(' ');
   el('polygon',{points,class:'capital-star'},group);
  }
  const label=el('text',{class:'province-name','text-anchor':'middle','dominant-baseline':'central'},group);
  label.textContent=title;
  provinceLabels.push({p,group,label,line,title,capital});
 }
}
function countryView(){
 const scale=svg.getScreenCTM()?.a||1,box=svg.getBoundingClientRect();
 const width=box.width/scale||1000,height=box.height/scale||560;
 const z=Math.min(width/(southeast.x-northwest.x),height/(southeast.y-northwest.y))*.91;
 return {width,height,z};
}
function showCountry(){
 state.zoom=countryView().z;transformView();hover(null);
}
function updateBasemap(scale){
 const px=state.zoom*scale;
 const regionalOpacity=Math.min(1,Math.max(0,(state.zoom-.16)/.52));
 one('#satellite image:last-child').style.opacity=regionalOpacity;
 const boxes=[];
 // Give nearby municipalities separate label positions at small map scales.
 const offsets={'北京':[0,-14],'天津':[17,2],'上海':[14,2],'香港':[13,9],'澳门':[-16,11]};
 for(const {p,group,label,line,title,capital} of provinceLabels){
  const visible=title!=='山东'||state.zoom<.58;
  group.style.display=visible?'':'none';
  if(!visible)continue;
  group.setAttribute('transform','translate('+p.x+' '+p.y+') scale('+1/px+')');
  const size=svg.clientWidth<520?10:12;
  label.style.fontSize=size+'px';
  let [x,y]=offsets[title]||[0,0];
  const w=title.length*size/2+2,h=size/2+1,ax=p.x*px,ay=p.y*px;
  const overlaps=(dx,dy)=>boxes.some(b=>Math.abs(ax+dx-b.x)<w+b.w && Math.abs(ay+dy-b.y)<h+b.h);
  if(overlaps(x,y)){
   const slots=[[0,-1],[1,0],[-1,0],[0,1],[1,-1],[-1,1],[1,1],[-1,-1]];
   outer:for(let step=1;step<=6;step++)for(const [dx,dy] of slots){
    const nx=x+dx*step*(w+2),ny=y+dy*step*(h*2+2);
    if(!overlaps(nx,ny)){x=nx;y=ny;break outer;}
   }
  }
  boxes.push({x:ax+x,y:ay+y,w,h});
  label.setAttribute('x',x);label.setAttribute('y',y);
  line.setAttribute('x2',x);line.setAttribute('y2',y);
  line.style.display=(Math.abs(x)+Math.abs(y)>8 && !capital)?'':'none';
 }
 const detail=Math.min(1,Math.max(0,(state.zoom-.28)/.38));
 for(const id of ['city-labels','graticule'])one('#'+id).style.opacity=detail;
}
function transformView(){

 const frame=countryView();
 state.zoom=Math.max(frame.z,state.zoom);
 const z=state.zoom,room=z/frame.z-1;
 const clamp=(v,c,range)=>Math.max(c-range,Math.min(c+range,v));
 state.dx=clamp(state.dx,500-z*countryCenter.x,frame.width*room/2);
 state.dy=clamp(state.dy,280-z*countryCenter.y,frame.height*room/2);
 one('#lift').style.setProperty('--lift-step',(-1.35/Math.max(1,state.zoom))+'px');
 updateBasemap(svg.getScreenCTM()?.a||1);
 one('#viewport').setAttribute('transform','translate('+state.dx+' '+state.dy+') scale('+state.zoom+')');
 const pxPer=(svg.getScreenCTM()?.a||.8)*state.zoom,SCALE=S.metresPerUnit;const km=[1,2,5,10,20,50,100,200,500,1000,2000].findLast(v=>v*1000/SCALE*pxPer<65)||1;
 one('#scale-text').textContent=km+' km';one('#scale-line').style.width=(km*1000/SCALE*pxPer)+'px';one('#zoom-out').disabled=state.zoom<=frame.z+.0001;one('#zoom-in').disabled=state.zoom>=5.99;
}
function toPoint(x,y){const p=svg.createSVGPoint();p.x=x;p.y=y;return p.matrixTransform(svg.getScreenCTM().inverse());}
function zoom(factor,p={x:500,y:280}){const old=state.zoom,n=Math.max(countryView().z,Math.min(6,old*factor));state.dx=p.x-(p.x-state.dx)*n/old;state.dy=p.y-(p.y-state.dy)*n/old;state.zoom=n;transformView();hover(null);}
function resetView(){state.zoom=1;state.dx=state.dy=0;transformView();hover(null);}
const pointers=new Map();let dragging=null,pinch=null;
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;const pt=toPoint(e.clientX,e.clientY);pointers.set(e.pointerId,pt);svg.setPointerCapture(e.pointerId);
 if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={gap:distance(a,b),p:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},z:state.zoom,dx:state.dx,dy:state.dy};dragging=null;hover(null);}
 else dragging={id:e.pointerId,point:pt,dx:state.dx,dy:state.dy,name:e.target.dataset.hit,drag:false,client:[e.clientX,e.clientY]};});
svg.addEventListener('pointermove',e=>{
 if(pointers.has(e.pointerId)){const pt=toPoint(e.clientX,e.clientY);pointers.set(e.pointerId,pt);
  if(pinch&&pointers.size===2){const [a,b]=[...pointers.values()],z=Math.min(6,Math.max(countryView().z,pinch.z*distance(a,b)/(pinch.gap||1)));state.dx=(a.x+b.x)/2-(pinch.p.x-pinch.dx)*z/pinch.z;state.dy=(a.y+b.y)/2-(pinch.p.y-pinch.dy)*z/pinch.z;state.zoom=z;transformView();return;}
  if(dragging?.id===e.pointerId){if(Math.hypot(e.clientX-dragging.client[0],e.clientY-dragging.client[1])>3)dragging.drag=true;if(dragging.drag){svg.classList.add('drag');state.dx=dragging.dx+pt.x-dragging.point.x;state.dy=dragging.dy+pt.y-dragging.point.y;transformView();hover(null);}return;}}
 if(e.pointerType!=='touch')hover(e.target.dataset.hit||null,e.clientX,e.clientY);
});
function endPointer(e,cancel=false){const d=dragging;pointers.delete(e.pointerId);if(pinch){if(pointers.size<2)pinch=null;}else if(!cancel&&d?.id===e.pointerId&&!d.drag&&d.name){pick(d.name);if(e.pointerType==='touch')openDetail();}dragging=null;svg.classList.remove('drag');if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);}
svg.addEventListener('pointerup',e=>endPointer(e));svg.addEventListener('pointercancel',e=>endPointer(e,true));svg.addEventListener('pointerleave',()=>hover(null));
svg.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*.0025),toPoint(e.clientX,e.clientY))},{passive:false});
svg.addEventListener('keydown',e=>{if(!e.target.dataset.hit)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e.target.dataset.hit);openDetail();}else if(['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();const idx=S.counties.findIndex(f=>f.n===e.target.dataset.hit),dir=['ArrowRight','ArrowDown'].includes(e.key)?1:-1;const n=S.counties[(idx+dir+S.counties.length)%S.counties.length].n;pick(n);hits[n].focus();}});
function openDialog(id){const d=one('#'+id);if(!d.open)d.showModal();return d}
function openDetail(){const rows=I.counties.get(state.county);one('#detail-city').textContent=rows[0].city+' / 县区档案';one('#detail-title').textContent=state.county;
 const table=(names,fn)=>'<div class="tablewrap"><table class="data-table"><thead><tr>'+names.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr class="'+(r.year===state.year?'current':'')+'"><td>'+r.year+'</td>'+fn(r)+'</tr>').join('')+'</tbody></table></div>';
 one('#detail-body').innerHTML=table(['年份','净气供需比','调温供需比','综合分区'],r=>'<td>'+value(r.airRatio)+'</td><td>'+value(r.heatRatio)+'</td><td>'+pill(E.kind(r))+'</td>')+'<h3>供需原值</h3><p class="detail-caption">净气单位为元/hm²，调温单位为万元/hm²。</p>'+table(['年份','净气供给','净气需求','调温供给','调温需求'],r=>[r.airS,r.airD,r.heatS,r.heatD].map(n=>'<td>'+n.toFixed(2)+'</td>').join(''))+'<p class="detail-caption">供需比低于零表示缺口。地图统一使用同一展示边界，跨期比较须结合原表面积口径。</p>';openDialog('detail-dialog');}
function renderSearch(){const q=one('#query').value.trim();const answer=S.counties.filter(f=>(f.n+f.c).includes(q));one('#search-count').textContent=answer.length+' 个县区 · '+state.year+' 年';one('#results').innerHTML=answer.length?answer.map(f=>'<button class="search-result" data-result="'+safe(f.n)+'"><span><b>'+safe(f.n)+'</b><small>'+safe(f.c)+'</small></span>'+pill(E.kind(byCounty(f.n)))+'</button>').join(''):'<div class="nos">没有匹配县区，请尝试县名或市名。</div>';}
function finder(){openDialog('finder');one('#query').value='';renderSearch();one('#query').focus();}
const toolsViews={transfer:'分区转移',counties:'县区清单',review:'估值复核',project:'地块测算',weather:'当日天气情况'};
let toolView='',childReady=false;
function selectedPlace(){
 const f=shapeByName.get(state.county),[x,y]=f.a;
 return {name:f.c+' · '+f.n,lat:39-(y-terrainBounds.y)*5/terrainBounds.h,
              lon:114+(x-terrainBounds.x)*10/terrainBounds.w};
}
let wxPlace=null,wxValues={},wxController=null,wxLastFetch=0;
one('#wx-home-key').innerHTML=CountyWeather.legend(true);
function paintWeather(){
 if(state.hasSelection){
  one('#county-weather').hidden=false;
  one('#wx-place').textContent=wxPlace.name;
  CountyWeather.draw(one('#wx-home'),wxValues);
 }
 if(childReady&&toolView==='weather'&&one('#workbench').open){
  one('#toolframe').contentWindow.postMessage({type:'qilu:weather',place:wxPlace.name,values:wxValues},'*');
 }
}
function loadWeather(force=false){
 const place=selectedPlace(),changed=wxPlace?.name!==place.name;
 if(!force&&!changed&&(wxController||Date.now()-wxLastFetch<300000)){paintWeather();return;}
 wxController?.abort();
 const controller=new AbortController();wxController=controller;wxPlace=place;
 if(changed)wxValues={};
 wxLastFetch=Date.now();paintWeather();
 const timeout=setTimeout(()=>controller.abort(),12000);
 CountyWeather.fetchCurrent(place,controller.signal,part=>{
  if(wxController===controller){Object.assign(wxValues,part);paintWeather();}
 }).finally(()=>{clearTimeout(timeout);if(wxController===controller)wxController=null;});
}
function weatherVisible(){return !document.hidden&&(state.hasSelection||(toolView==='weather'&&one('#workbench').open));}
setInterval(()=>{if(weatherVisible())loadWeather();},30000);
document.addEventListener('visibilitychange',()=>{if(weatherVisible())loadWeather();});
function sendToolView(){
 const place=selectedPlace();
 one('#toolframe').contentWindow.postMessage({type:'qilu:view',view:toolView,year:state.year,place,values:wxPlace?.name===place.name?wxValues:{}},'*');
 if(toolView==='weather')loadWeather();
}
window.addEventListener('message',e=>{
 if(e.source===one('#toolframe').contentWindow&&e.data?.type==='qilu:refresh-weather'&&one('#workbench').open&&toolView==='weather')loadWeather(true);
});
one('#workbench').addEventListener('close',()=>{
 if(childReady)one('#toolframe').contentWindow.postMessage({type:'qilu:hide'},'*');
});
function switchTool(k){if(!toolsViews[k])return;toolView=k;one('#work-title').textContent='分析工作台';one('#toolsnav').innerHTML=Object.entries(toolsViews).map(([id,n])=>'<button class="'+(id===k?'on':'')+'" data-tool="'+id+'">'+n+'</button>').join('');const frame=one('#toolframe');if(!frame.hasAttribute('src'))frame.src='analysis.html';openDialog('workbench');if(childReady)sendToolView();}
window.addEventListener('message',e=>{if(e.source!==one('#toolframe').contentWindow||e.data?.type!=='qilu:ready')return;childReady=true;if(toolView&&one('#workbench').open)sendToolView();});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.year){state.year=+b.dataset.year;hover(null);repaint();}
 else if(b.dataset.layer||b.dataset.metric){
  if(b.dataset.layer){state.layer=b.dataset.layer;state.metric=state.layer==='aux'?'water':'ratio';}
  else state.metric=b.dataset.metric;
  state.filter=null;hover(null);repaint();
 }
 else if(b.dataset.class!==undefined){const k=+b.dataset.class;state.filter=state.filter===k?null:k;repaint();}
 else if(b.dataset.close)one('#'+b.dataset.close).close();
 else if(b.dataset.result){pick(b.dataset.result,true);one('#finder').close();if(matchMedia('(max-width:780px)').matches)openDetail();}
 else if(b.dataset.tool){if(!one('#intro').hidden)skipTour();switchTool(b.dataset.tool);}
 else({national:showCountry,home:resetView,'zoom-in':()=>zoom(1.4),'zoom-out':()=>zoom(1/1.4),'clear-filter':()=>{state.filter=null;repaint();},'county-find':finder,'search-open':()=>{if(!one('#intro').hidden)skipTour();finder();},'full-record':openDetail,skip:skipTour,replay:startTour,'nav-map':()=>{if(!one('#intro').hidden)skipTour();resetView();}}[b.id])?.();});
document.querySelector('.brand').addEventListener('click',()=>{if(!one('#intro').hidden)skipTour();resetView()});
one('#query').addEventListener('input',renderSearch);one('#query').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();one('#results button')?.click();}if(e.key==='ArrowDown'){e.preventDefault();one('#results button')?.focus()}});
for(const d of all('dialog'))d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close();}});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();if(!one('dialog[open]')){if(!one('#intro').hidden)skipTour();finder();}}});
let globe=null,endTimer,flightToken=0;
// Match the flight camera to the visible SVG, including its responsive letterboxing.
function flightLanding(canvasRect){
 const terrain=tex(), matrix=one('#viewport').getScreenCTM();
 if(!terrain || !matrix)return null;
 // The relief texture spans 114–124 E and 34–39 N.
 const unitsPerDegree=terrain.h/5;
 const anchor=new DOMPoint(terrain.x+(118.25-114)*terrain.w/10,
                           terrain.y+(39-36.3)*unitsPerDegree).matrixTransform(matrix);
 return {x:anchor.x-canvasRect.left,y:anchor.y-canvasRect.top,
         radius:unitsPerDegree*Math.hypot(matrix.c,matrix.d)*180/Math.PI};
}
function finishTour(){const intro=one('#intro');if(intro.hidden||intro.classList.contains('leaving'))return;intro.classList.add('leaving');clearTimeout(endTimer);endTimer=setTimeout(()=>{intro.hidden=true;intro.classList.remove('leaving');if(intro.contains(document.activeElement))one('#nav-map').focus({preventScroll:true});},matchMedia('(prefers-reduced-motion:reduce)').matches?1:1020);}
function skipTour(){globe?.skip();finishTour();}
function startTour(){clearTimeout(endTimer);flightToken++;const id=flightToken;globe?.destroy();globe=null;const intro=one('#intro');intro.hidden=false;intro.classList.remove('leaving');resetView();one('#stage-title').textContent='地球';all('.route-track span').forEach((s,i)=>s.classList.toggle('active',i===0));one('.flight-bar i').style.transform='scaleX(0)';if(!window.AtlasGlobe){finishTour();return;}
 globe=window.AtlasGlobe.mount(one('#globe'),{landing:flightLanding,onStage:s=>{if(id!==flightToken)return;const i=['earth','china','shandong'].indexOf(s);if(i<0)return;one('#stage-title').textContent=['地球','中国','山东省'][i];all('.route-track span').forEach((n,j)=>n.classList.toggle('active',i>=j));},onProgress:p=>{if(id===flightToken)one('.flight-bar i').style.transform='scaleX('+p+')';},onFinish:()=>{if(id===flightToken)finishTour();}});globe.play();}
makeMap();buildBasemap();repaint();transformView();new ResizeObserver(transformView).observe(svg);if(matchMedia('(prefers-reduced-motion:reduce)').matches)one('#intro').hidden=true;else startTour();

