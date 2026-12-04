/* Original falcon sculpture. Canvas projects a small, hand-shaped 3D mesh on demand. */
(() => {
  'use strict';
  const canvas = document.getElementById('ig-object');
  const scene = canvas.closest('.ig-hero-art');
  const hero = scene.closest('.ig-hero');
  const frameContext = canvas.getContext('2d', {alpha:true});
  if (!frameContext) return;

  const material = {
    feather:[83,108,122], light:[103,128,143], dark:[45,66,79],
    crown:[103,130,142], face:[143,168,174],
    mask:[36,55,67], beak:[120,153,154], pupil:[11,22,28], eye:[163,213,206],
  };
  const mesh = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value,min,max) => Math.max(min,Math.min(value,max));

  function face(vertices,color) {
    mesh.push({vertices,color});
  }

  function ellipsoid(origin,radius,color,latitudes=9,longitudes=16) {
    const point = (latitude,longitude) => {
      const theta = Math.PI*latitude/latitudes;
      const phi = 2*Math.PI*longitude/longitudes;
      return [
        origin[0]+radius[0]*Math.sin(theta)*Math.cos(phi),
        origin[1]-radius[1]*Math.cos(theta),
        origin[2]+radius[2]*Math.sin(theta)*Math.sin(phi),
      ];
    };
    for (let row=0;row<latitudes;row++) {
      for (let col=0;col<longitudes;col++) {
        const vertices = [point(row,col),point(row+1,col),point(row+1,col+1),point(row,col+1)];
        if (row===0) vertices.pop();
        if (row===latitudes-1) vertices.splice(2,1);
        face(vertices,color);
      }
    }
  }

  function feather(from,to,breadth,color) {
    const dx = to[0]-from[0], dy = to[1]-from[1];
    const length = Math.hypot(dx,dy);
    const section = (t) => {
      const width = breadth * (t===1 ? .02 : Math.sin(Math.PI*(.21+.79*t)));
      const x = from[0]+dx*t, y=from[1]+dy*t;
      const z = from[2]+(to[2]-from[2])*t+3*Math.sin(Math.PI*t);
      return [[x+dy*width/length,y-dx*width/length,z-1],[x,y,z+2.7],[x-dy*width/length,y+dx*width/length,z-1]];
    };
    let last=section(0);
    for (let part=1;part<=4;part++) {
      const next=section(part/4);
      face([last[0],next[0],next[1],last[1]],color);
      face([last[1],next[1],next[2],last[2]],color);
      last=next;
    }
  }

  function loft(stations,profile,colorAt,segments=32) {
    const circles=stations.map(station=>Array.from({length:segments},(_,i)=>profile(station,i*2*Math.PI/segments)));
    for (let ring=1;ring<circles.length;ring++) {
      for (let segment=0;segment<segments;segment++) {
        const next=(segment+1)%segments;
        face([circles[ring-1][segment],circles[ring][segment],circles[ring][next],circles[ring-1][next]],
          colorAt(ring,segment,segments));
      }
    }
  }

  // Cross-sections shape the crown, sweep into the neck, and taper to a pointed breast.
  const profile = [
    [-106,-41,1,3,1],[-102,-38,24,15,2],[-96,-34,40,28,3],
    [-86,-26,52,38,4],[-73,-19,61,47,5],[-59,-11,64,53,6],
    [-48,-9,60,55,6],[-35,-14,58,54,4],[-21,-22,56,53,2],
    [-6,-29,54,52,0],[12,-34,55,51,-2],[36,-40,62,52,-4],
    [60,-48,72,54,-7],[83,-59,78,58,-9],[99,-68,77,51,-9],
    [113,-66,62,40,-10],[123,-50,37,28,-10],[128,-27,3,3,-10],
  ];
  loft(profile,([y,x,width,depth,z],angle)=>[x+width*Math.cos(angle),y,z+depth*Math.sin(angle)],
    (ring,index,size)=>{
      const side=Math.cos(index*2*Math.PI/size);
      if (ring<=6) return material.crown;
      if (ring<=12 && side>.15) return material.face;
      return ring>13?material.dark:material.feather;
    });

  // The hooked beak is a closed curved volume, including the underside and tip.
  loft([[35,-47,16,35,3],[51,-45,15,30,3],[70,-39,11,23,3],[86,-32,9,17,3],
    [97,-25,9,11,3],[101,-17,8,8,3],[98,-8,6,5,3],[93,-3,1,1,3]],
  ([x,y,height,depth,z],angle)=>[x,y+height*Math.cos(angle),z+depth*Math.sin(angle)],
  (_,index,size)=>Math.cos(index*2*Math.PI/size)>.15?material.dark:material.beak,24);

  // The falcon's dark cheek marking and swept neck feathers are cut into the visible profile.
  for (const side of [-1,1]) {
    const point=(x,y,z)=>[x,y,side*z];
    feather(point(26,-52,52),point(1,17,45),12,material.mask);
    feather(point(8,-66,52),point(-38,-49,54),6,material.dark);
    ellipsoid(point(18,-57,54),[10.4,8.4,6.2],material.mask,7,14);
    ellipsoid(point(19.5,-57,58.7),[5.9,5.2,3],material.pupil,6,12);
    ellipsoid(point(22,-59,61.1),[1.7,1.7,1.1],material.eye,5,8);
    const carvings=[
      [-34,-34,52,-107,30,35],[-39,-18,53,-121,52,43],[-38,3,51,-131,72,48],
      [-33,23,52,-138,93,48],[-29,44,53,-125,110,43],[-17,62,51,-102,122,34],
      [-8,71,46,-77,126,31],
    ];
    for (const [i,[x,y,z,x1,y1,z1]] of carvings.entries()) {
      feather(point(x,y,z),point(x1,y1,z1),9,i%3===0?material.light:material.feather);
    }
  }

  let width=0,height=0,density=1,heroHeight=1;
  let pointerX=0,pointerY=0,tiltX=0,tiltY=0;
  let progress=0,target=0,frame=0,onScreen=false,painted=false;
  let readings=[];

  function draw() {
    if (!width || !height) return;
    const ctx=frameContext;
    ctx.setTransform(density,0,0,density,0,0);
    ctx.clearRect(0,0,width,height);
    const centerX=width*.52, centerY=height*.46;
    const unit=Math.min(width/333,height/296);
    const pitch=-.07+tiltY*.15+progress*.19;
    const yaw=-.22+tiltX*.18-progress*.51;
    const roll=-.12+progress*.25;
    const cx=Math.cos(pitch),sx=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
    const cz=Math.cos(roll),sz=Math.sin(roll);
    const focal=750;
    function transform([x,y,z]) {
      const vertical=y*cx-z*sx, tiltedZ=y*sx+z*cx;
      const horizontal=x*cy+tiltedZ*sy, depth=-x*sy+tiltedZ*cy;
      const px=horizontal*cz-vertical*sz, py=horizontal*sz+vertical*cz;
      const scale=focal/(focal-depth)*unit;
      return {x:px*scale+centerX,y:py*scale+centerY,nx:px,ny:py,depth};
    }

    if (readings.length>1) {
      ctx.beginPath();
      readings.forEach((reading,index) => {
        const x=width*(.035+.93*index/(readings.length-1));
        const y=centerY+height*(.20-reading.cpu*.0016);
        if (index===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      });
      ctx.strokeStyle='#6fb9b57d';
      ctx.lineWidth=1.15;
      ctx.stroke();
    }

    const projected=mesh.map(({vertices,color}) => {
      const corners=vertices.map(transform);
      const depth=corners.reduce((sum,point)=>sum+point.depth,0)/corners.length;
      return {corners,color,depth};
    }).sort((left,right)=>left.depth-right.depth);

    for (const {corners,color,depth} of projected) {
      const [a,b,c]=corners;
      const ux=b.nx-a.nx,uy=b.ny-a.ny,uz=b.depth-a.depth;
      const vx=c.nx-a.nx,vy=c.ny-a.ny,vz=c.depth-a.depth;
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      const magnitude=Math.hypot(nx,ny,nz)||1;
      const diffuse=Math.abs((-.39*nx-.5*ny+.77*nz)/magnitude);
      const light=clamp(.64+.52*diffuse+depth/640,.46,1.24);
      const sheen=Math.pow(diffuse,9)*21;
      const red=Math.round(color[0]*light+sheen*.74);
      const green=Math.round(color[1]*light+sheen*.9);
      const blue=Math.round(color[2]*light+sheen);
      ctx.fillStyle=`rgb(${red},${green},${blue})`;
      ctx.strokeStyle=ctx.fillStyle;
      ctx.lineWidth=.56;
      ctx.beginPath();
      ctx.moveTo(a.x,a.y);
      for (let i=1;i<corners.length;i++) ctx.lineTo(corners[i].x,corners[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (!painted) {
      painted=true;
      scene.classList.add('ig-scene-ready');
    }
  }

  function canMove() {
    return !reduced.matches && !document.hidden && document.body.classList.contains('sr-motion')
      && onScreen && !document.body.classList.contains('workspace-open');
  }
  function schedule() {
    if (!frame && canMove()) frame=requestAnimationFrame(step);
  }
  function step() {
    frame=0;
    if (!canMove()) return;
    tiltX+=(pointerX-tiltX)*.2;
    tiltY+=(pointerY-tiltY)*.2;
    progress+=(target-progress)*.24;
    draw();
    if (Math.abs(pointerX-tiltX)+Math.abs(pointerY-tiltY)+Math.abs(target-progress)>.013) schedule();
  }
  new ResizeObserver(() => {
    const bounds=canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    width=bounds.width;
    height=bounds.height;
    heroHeight=hero.offsetHeight||1;
    density=Math.min(1.5,window.devicePixelRatio||1);
    canvas.width=Math.round(width*density);
    canvas.height=Math.round(height*density);
    draw();
  }).observe(scene);
  new IntersectionObserver(([entry]) => {
    onScreen=entry.isIntersecting;
    if (onScreen) schedule();
  }).observe(scene);
  hero.addEventListener('pointermove',event => {
    if (event.pointerType==='touch' || !canMove()) return;
    pointerX=clamp(event.clientX/innerWidth*2-1,-1,1);
    pointerY=clamp(event.clientY/innerHeight*2-1,-1,1);
    schedule();
  },{passive:true});
  hero.addEventListener('pointerleave',() => { pointerX=pointerY=0; schedule(); });
  window.addEventListener('scroll',() => { target=clamp(scrollY/heroHeight,0,1); schedule(); },{passive:true});
  reduced.addEventListener('change',() => {
    if (reduced.matches) {
      pointerX=pointerY=tiltX=tiltY=progress=0;
      draw();
    } else schedule();
  });
  document.addEventListener('bba:cockpit-render',({detail}) => {
    if (document.body.dataset.overview==='enterprise' || readings===detail.sample) return;
    readings=detail.sample;
    if (!detail.workspace) draw();
  });
})();
