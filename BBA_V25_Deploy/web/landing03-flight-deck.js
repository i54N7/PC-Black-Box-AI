/* Flight Deck 3: one camera space for the recorder and real product chapters.
   No extra scroll scenes, cloned panels, or scroll interception. */
(() => {
  'use strict';
  const body=document.body, main=document.querySelector('main');
  const origin=document.getElementById('origin');
  if (!main||!origin) return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const wide=matchMedia('(min-width: 1100px) and (min-height: 560px)');
  const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
  const model=make('div','fd-model');
  model.setAttribute('aria-hidden','true');
  const box=make('div','fd-box');
  for(const face of ['front','back','left','right','top','bottom','bevel-tr','bevel-br','bevel-bl','bevel-tl']){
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

  const stage=make('div','fd-persistent sr-public');
  stage.setAttribute('aria-hidden','true');
  const socket=make('div','fd-socket');
  socket.append(make('div','fd-orbit fd-orbit-a'),make('div','fd-orbit fd-orbit-b'),make('div','fd-shadow'),model);
  const hud=make('div','fd-hud');
  const label=make('span','fd-scene-label','BBA / CONCEPT');
  const count=make('span','fd-progress-text','01 / 04');
  hud.append(label,count);
  const bar=make('div','fd-progress');bar.append(make('i',''));
  stage.append(socket,hud,bar);
  // Same DOM model, attached exactly once for the desktop scroll lifetime.
  const groups=[
    {nodes:[origin],pose:[-12,26,-3,1.12,0,-12],name:['ORIGIN','البداية'],color:'#1b789e'},
    {nodes:[document.getElementById('story'),main.querySelector('[data-sr-tail="story"]')],pose:[-6,-20,1,.96,8,4],name:['RECORDING','التسجيل'],color:'#197d9a'},
    {nodes:[document.getElementById('intelligence'),...main.querySelectorAll('.l03-original:not([data-sr-tail="story"])')],pose:[-13,-32,-2,1.05,-6,-8],name:['EVIDENCE','الأدلة'],color:'#238d85'},
    {nodes:[document.getElementById('product-entry')],pose:[-8,15,0,1.02,0,0],name:['PRODUCT','المنتج'],color:'#246e9c'},
    {nodes:[document.getElementById('download-entry')],pose:[-10,23,-1,.94,0,0],name:['DOWNLOAD','التحميل'],color:'#267f83'}
  ].filter(g=>g.nodes[0]);
  const purpleLights=['#7755b4','#8d60c6','#684a9e','#956abf','#795bc5'];
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const blendColor=(a,b,t)=>'rgb('+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t)).join(',')+')';
  let queued=0, dirty=true, last='', stops=[], start=0, finish=1, enabled=false, spatial=false;
  const panes=[...main.querySelectorAll(':scope > :is(#origin,#story,#intelligence,#product-entry,#download-entry) > .sr-frame, :scope > .l03-original > :is(.story-section,.replay-box)')];
  let planes=[];
  // Cache writes: no repaint for unchanged off-screen planes or lighting.
  const applied=new WeakMap();
  function setStyle(node,key,value){
    const v=String(value);let cache=applied.get(node);
    if(!cache){cache=new Map();applied.set(node,cache);}
    if(cache.get(key)===v)return;
    cache.set(key,v);node.style.setProperty(key,v);
  }
  const layoutTop=node=>{let top=0;for(let n=node;n;n=n.offsetParent)top+=n.offsetTop;return top;};
  for(const pane of panes)pane.classList.add('fd-plane');
  function configure(){
    const next=!body.classList.contains('workspace-open')&&!body.hasAttribute('data-overview');
    body.classList.toggle('fd-enabled',next);
    spatial=next&&wide.matches&&!reduce.matches;
    body.classList.toggle('fd-spatial',spatial);
    const parent=spatial?main:origin;
    if(stage.parentNode!==parent)parent.append(stage);
    stage.hidden=!next;
    enabled=next;dirty=true;
  }
  function measure(){
    dirty=false;
    const y=scrollY, vh=innerHeight;
    const header=document.querySelector('.sr-header');
    const h=header&&(getComputedStyle(header).position==='sticky'||getComputedStyle(header).position==='fixed')?header.offsetHeight:0;
    setStyle(stage,'--fd-header',h+'px');
    stops=groups.map((g,i)=>({g,at:g.nodes[0].getBoundingClientRect().top+y-(i===0?0:vh*.47)}));
    start=stops[0].at;
    const final=groups[groups.length-1].nodes[0].getBoundingClientRect();
    finish=final.bottom+y;
    planes=panes.filter(pane=>pane.offsetHeight>0).map(pane=>({pane,top:layoutTop(pane),height:pane.offsetHeight}));
  }
  function paint(){
    queued=0;
    if(!enabled||document.hidden)return;
    if(dirty)measure();
    const y=scrollY,vh=innerHeight;
    const motion=spatial;
    const ar=document.documentElement.lang==='ar';
    const sign=ar?-1:1;
    const purple=document.documentElement.dataset.bbaAccent==='amethyst';
    const stamp=[y,vh,ar,motion,purple].join(':');
    if(stamp===last)return;last=stamp;
    // The real interactive panes share the scene camera. Offset geometry is
    // independent of transforms, so reversing scroll restores the same pose.
    if(motion)for(const {pane,top,height} of planes){
      const center=top-y+Math.min(height,vh*.85)/2;
      const raw=Math.max(-1,Math.min(1,(center-vh*.52)/(vh*.58)));
      // A long real panel must stay readable throughout its entire passage.
      // If it fills the reading band, do not tilt it away from the viewer.
      const readingCoverage=clamp((Math.min(top+height-y,vh*.76)-Math.max(top-y,vh*.24))/(vh*.52));
      // A stable reading zone makes the chart and controls flat at rest.
      const f=Math.sign(raw)*ease((Math.abs(raw)-.16)/.84)*(1-ease(readingCoverage));
      const near=1-ease(Math.abs(f));
      const turn=(f*12+2.5*(1-near));
      setStyle(pane,'--fd-plane-rx',turn.toFixed(3)+'deg');
      setStyle(pane,'--fd-plane-ry',(sign*f*5.5).toFixed(3)+'deg');
      setStyle(pane,'--fd-plane-z',(-110*Math.abs(f)).toFixed(2)+'px');
      setStyle(pane,'--fd-plane-y',(f*24).toFixed(2)+'px');
      setStyle(pane,'--fd-plane-light',(0.25+near*.7).toFixed(3));
    }
    let i=0;
    while(i+1<stops.length&&y>=stops[i+1].at)i++;
    const a=stops[i], b=stops[i+1]||a;
    const t=motion&&a!==b?ease((y-a.at)/Math.max(1,b.at-a.at)):0;
    const pose=motion?a.g.pose.map((v,j)=>v+(b.g.pose[j]-v)*t):groups[0].pose;
    const prog=clamp((y-start)/Math.max(1,finish-start-vh*.45));
    // Fade only after the final real section, not at the chapter seams.
    const opacity=motion?1-ease((y+vh*.5-finish)/Math.max(1,vh*.4)):1;

    const [rx,ry,rz,scale,x,dy]=pose;
    // Stay on the same axis as the panels, not in a permanent side column.
    // The recorder moves forward into the chapter head, then recedes behind
    // its live glass panel as that panel approaches the reading position.
    // Continuous envelopes around all chapter anchors avoid jumps at seams.
    const reveal=motion?Math.max(...stops.map(stop=>1-ease(Math.abs(y-stop.at)/(vh*.72)))):0;
    const modelY=motion?(-vh*.28+vh*.07*reveal+dy):dy;
    const modelX=motion?x*.5:0;
    const depthScale=motion?scale*(.73+.27*reveal):scale;
    for(const [key,val] of Object.entries({'--fd-rx':rx+'deg','--fd-ry':ry+'deg','--fd-rz':rz+'deg','--fd-scale':depthScale,'--fd-x':modelX+'px','--fd-y':modelY+'px'}))setStyle(model,key,typeof val==='number'?val.toFixed(4):String(val));
    setStyle(stage,'--fd-opacity',opacity.toFixed(3));
    const light=purple?blendColor(purpleLights[i],purpleLights[Math.min(i+1,groups.length-1)],t):blendColor(a.g.color,b.g.color,t);
    setStyle(stage,'--fd-color',light);
    setStyle(main,'--fd-scene-light',light);
    setStyle(stage,'--fd-progress',prog.toFixed(4));
    const title=a.g.name[ar?1:0]+' / BBA';
    const index=String(i+1).padStart(2,'0')+' / '+String(groups.length).padStart(2,'0');
    if(label.textContent!==title)label.textContent=title;
    if(count.textContent!==index)count.textContent=index;
  }
  function schedule(){if(!queued)queued=requestAnimationFrame(paint);}
  function relayout(){dirty=true;last='';schedule();}
  function context(){configure();last='';schedule();}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',relayout,{passive:true});
  wide.addEventListener('change',context);
  reduce.addEventListener('change',context);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)relayout();});
  document.addEventListener('bba:cockpit-render',relayout);
  new MutationObserver(()=>{const next=!body.classList.contains('workspace-open')&&!body.hasAttribute('data-overview');if(next!==enabled||body.classList.contains('fd-enabled')!==next)context();}).observe(body,{attributes:true,attributeFilter:['class','data-overview']});
  new MutationObserver(relayout).observe(document.documentElement,{attributes:true,attributeFilter:['lang','dir','data-bba-accent']});
  new ResizeObserver(relayout).observe(main);
  configure();schedule();
})();
