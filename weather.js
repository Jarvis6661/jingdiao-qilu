(() => {
 'use strict';
 const metrics=[
  {key:'temperature_2m',title:'气温',unit:'°C',digits:1,bands:[
   ['blue','冷','<18',v=>v<18],['green','适宜','18–28',v=>v<=28],['red','热','>28']]},
  {key:'pm2_5',title:'PM2.5',unit:'μg/m³',digits:1,bands:[
   ['green','低','≤15',v=>v<=15],['amber','中','>15–35',v=>v<=35],['red','高','>35']]},
  {key:'us_aqi',title:'空气质量',unit:'美国 AQI',digits:0,bands:[
   ['green','优','0–50',v=>v<=50],['amber','良','51–100',v=>v<=100],['red','>良','>100']]}
 ];
 function legend(compact){
  const rows=metrics.map(m=>'<div class="wx-key"><b>'+m.title+' <small>'+m.unit+'</small></b><span>'+
   m.bands.map(([tone,grade,range])=>'<i class="wx-'+tone+'"></i>'+ (grade==='>良'?'偏高':grade)+' '+range).join('　')+'</span></div>').join('');
  return '<details class="wx-legend"'+(compact?'':' open')+'><summary>颜色图例</summary>'+rows+
   '<p>气温和 PM2.5 为本图展示分档。美国 AQI 超过 100 的等级统一用红色。</p></details>';
 }
 function draw(target,data){
  const cards=metrics.map(m=>{
   const item=data?.[m.key],ok=Number.isFinite(item?.value);
   const value=ok?Number(item.value.toFixed(m.digits)):null;
   const band=ok?m.bands.find(b=>!b[3]||b[3](value)):null;
   let grade=band?.[1]||'';
   if(m.key==='us_aqi' && value>100)grade=value<=150?'对敏感人群不健康':value<=200?'不健康':value<=300?'非常不健康':'危险';
   const stamp=ok?item.time.replace('T',' '):item===null?'暂时无法获取':'获取中…';
   return '<div class="wx-card"><b>'+m.title+'</b><div class="wx-reading wx-'+(band?.[0]||'muted')+'">'+
    (ok?value.toFixed(m.digits):'—')+'</div><small>'+m.unit+'</small><div class="wx-grade wx-'+(band?.[0]||'muted')+'">'+grade+'</div><time>'+stamp+'</time></div>';
  });
  target.innerHTML=cards.join('');
 }
 async function fetchCurrent(place,signal,publish){
  async function load(url,fields){
   const params=new URLSearchParams({latitude:place.lat.toFixed(4),longitude:place.lon.toFixed(4),current:fields.join(','),timezone:'Asia/Shanghai'});
   let current;
   try{
    const res=await fetch(url+'?'+params,{signal,cache:'no-store'});
    if(res.ok)current=(await res.json()).current;
   }catch{}
   const result={};
   for(const k of fields)result[k]=Number.isFinite(current?.[k])&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(current.time)?{value:current[k],time:current.time}:null;
   publish(result);
  }
  await Promise.all([load('https://api.open-meteo.com/v1/forecast',['temperature_2m']),load('https://air-quality-api.open-meteo.com/v1/air-quality',['pm2_5','us_aqi'])]);
 }
 window.CountyWeather={draw,legend,fetchCurrent};
})();
