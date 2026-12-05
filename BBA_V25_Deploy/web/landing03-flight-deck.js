/* BBA Flight Deck — a scroll-scrubbed, conceptual 3D digital recorder.
   One model is shared between chapter introductions; no WebGL, downloads,
   cloned application views, wheel interception, or account/data access. */
(() => {
  'use strict';
  const body=document.body, main=document.querySelector('main');
  if (!main || !document.getElementById('origin')) return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const chapters=[
    {id:'story',en:['THE RECORD','Every second matters.','Follow the recorded performance.'],ar:['التسجيل','كل ثانية لها قيمة.','تتبّع أداء الجهاز المسجّل.'],from:[-23,35,-12,1.32],to:[5,-17,3,.89],color:'#136786'},
    {id:'intelligence',en:['THE EVIDENCE','Find the moment.','From a recorded reading to a clearer picture.'],ar:['الأدلة','اعثر على اللحظة.','من القراءة المسجّلة إلى صورة أوضح.'],from:[5,-17,3,.89],to:[-12,-42,-5,1.12],color:'#1b807d'},
    {id:'product-entry',en:['BLACK BOX AI','Ready for the next step.','Explore the actual BBA workspace.'],ar:['الصندوق الأسود الرقمي','جاهز للخطوة التالية.','استكشف مساحة BBA الفعلية.'],from:[-12,-42,-5,1.12],to:[-4,15,0,.94],color:'#28768d'}
  ];
  const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
  const model=make('div','fd-model');
  model.setAttribute('aria-hidden','true');
  const box=make('div','fd-box');
  for(const face of ['front','back','left','right','top','bottom']){
    const f=make('div','fd-face fd-'+face);
    if(face==='front'){
      f.append(make('div','fd-front-label','BBA / 01'));
      const glass=make('div','fd-display');
      const image=make('img','fd-falcon');image.src='/landing-03/saker-official.png';image.alt='';
      glass.append(image,make('span','fd-display-name','BLACK BOX AI'),make('span','fd-display-state','DIGITAL RECORDER'));
      f.append(glass);
      const bottom=make('div','fd-front-bottom');
      const lamps=make('div','fd-lamps');for(let i=0;i<4;i++)lamps.append(make('i',''));
      bottom.append(lamps,make('span','','BBA'));f.append(bottom);
    }else if(face==='top'){
      const plate=make('div','fd-top-plate');for(let i=0;i<5;i++)plate.append(make('i',''));
      f.append(plate,make('span','fd-engraving','PC BLACK BOX AI'));
    }else if(face==='left'||face==='right'){
      const vents=make('div','fd-vents');for(let i=0;i<8;i++)vents.append(make('i',''));f.append(vents);
      f.append(make('span','fd-side-label','BBA / CONCEPT'));
    }else if(face==='back'){f.append(make('span','fd-engraving','BBA  /  DIGITAL'));}
    box.append(f);
  }
  model.append(box);
  const scenes=[];
  for(const config of chapters){
    const target=document.getElementById(config.id);if(!target)continue;
    const runway=make('div','fd-runway sr-public');
    runway.setAttribute('aria-hidden','true');
    const frame=make('div','fd-stage');
    const grid=make('div','fd-grid');
    const copy=make('div','fd-copy');
    const label=make('span','fd-kicker'), title=make('strong','fd-title'), desc=make('span','fd-description');
    copy.append(label,title,desc);
    const socket=make('div','fd-socket');
    socket.append(make('div','fd-orbit fd-orbit-a'),make('div','fd-orbit fd-orbit-b'),make('div','fd-shadow'));
    const hud=make('div','fd-hud');hud.append(make('span','','BBA  /  FLIGHT DECK'),make('span','fd-progress-text','00'));
    const bar=make('div','fd-progress');bar.append(make('i',''));
    frame.append(grid,copy,socket,hud,bar);
    runway.append(frame);target.before(runway);
    runway.style.setProperty('--fd-color',config.color);
    scenes.push({config,runway,frame,copy,label,title,desc,socket,hud,bar,progress:hud.lastChild});
  }
  if (!scenes.length) return;
  let active=null, frameRequest=0, lastStamp='', enabled=false;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  function localize(){
    const ar=document.documentElement.lang==='ar';
    for(const s of scenes){
      const [k,t,d]=ar?s.config.ar:s.config.en;
      s.label.textContent=k;s.title.textContent=t;s.desc.textContent=d;
    }
  }
  function paint(){
    frameRequest=0;
    enabled=!reduce.matches&&!body.classList.contains('workspace-open')&&!body.hasAttribute('data-overview');
    body.classList.toggle('fd-enabled',enabled);
    if(!enabled){if(active){active.frame.removeAttribute('data-fd-active');model.remove();active=null;}lastStamp='';return;}
    const vh=innerHeight;
    let chosen=null,bounds=null;
    for(const s of scenes){
      const r=s.runway.getBoundingClientRect();
      if(r.top<vh&&r.bottom>0){chosen=s;bounds=r;break;}
    }
    if(!chosen){if(active){active.frame.removeAttribute('data-fd-active');model.remove();active=null;}lastStamp='';return;}
    if(chosen!==active){
      if(active)active.frame.removeAttribute('data-fd-active');
      active=chosen;active.socket.append(model);active.frame.setAttribute('data-fd-active','');lastStamp='';
    }
    // Native scroll supplies all progress, including reverse and instant jumps.
    const p=clamp((vh-bounds.top)/(bounds.height+vh));
    const hold=clamp(-bounds.top/Math.max(1,bounds.height-vh));
    const t=p*p*(3-2*p);
    const stamp=p.toFixed(4)+':'+hold.toFixed(4);
    if(stamp===lastStamp)return;lastStamp=stamp;
    const [rx,ry,rz,scale]=active.config.from.map((a,i)=>mix(a,active.config.to[i],t));
    const travel=Math.sin(Math.PI*p);
    model.style.setProperty('--fd-rx',rx.toFixed(2)+'deg');
    model.style.setProperty('--fd-ry',ry.toFixed(2)+'deg');
    model.style.setProperty('--fd-rz',rz.toFixed(2)+'deg');
    model.style.setProperty('--fd-scale',scale.toFixed(4));
    model.style.setProperty('--fd-y',(-36*Math.cos(Math.PI*p)).toFixed(2)+'px');
    active.frame.style.setProperty('--fd-reveal',clamp(p*5).toFixed(4));
    active.frame.style.setProperty('--fd-copy-y',((1-clamp(p*4))*48-hold*22).toFixed(2)+'px');
    active.frame.style.setProperty('--fd-light',(.36+travel*.64).toFixed(4));
    active.frame.style.setProperty('--fd-progress',p.toFixed(4));
    active.progress.textContent=String(Math.round(p*100)).padStart(2,'0');
  }
  function schedule(){if(!frameRequest)frameRequest=requestAnimationFrame(paint);}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  reduce.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  document.addEventListener('bba:cockpit-render',schedule);
  new MutationObserver(schedule).observe(body,{attributes:true,attributeFilter:['class','data-overview']});
  new MutationObserver(()=>{localize();schedule();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang','dir']});
  const ro=new ResizeObserver(schedule);ro.observe(main);
  localize();schedule();
})();