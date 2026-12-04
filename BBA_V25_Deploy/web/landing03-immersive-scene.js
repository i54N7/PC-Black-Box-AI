/* Perspective-rendered recorder form. It repaints only in response to an input or a layout change. */
(() => {
  'use strict';
  const canvas = document.getElementById('ig-object');
  const scene = canvas.closest('.ig-hero-art');
  const hero = scene.closest('.ig-hero');
  const context = canvas.getContext('2d', {alpha:true});
  if (!context) return;

  const tau = Math.PI * 2;
  const count = 48;
  const points = Array.from({length:count}, (_, index) => {
    const angle = tau * index / count;
    return [Math.cos(angle), Math.sin(angle)];
  });
  const colors = {
    alloy:[85,98,114], steel:[148,165,180], inset:[28,37,53], seam:[42,52,70],
    glass:[68,88,116], signal:[186,239,106], black:[15,21,36],
  };
  const faces = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(value, maximum));
  const tint = (color, strength) => `rgb(${color.map((channel, key) => Math.round(clamp(channel * strength + key * 2, 0, 255))).join(',')})`;

  function ring(profile, group, facets = 0) {
    for (let segment = 0; segment < count; segment++) {
      const next = (segment + 1) % count;
      for (let layer = 0; layer < profile.length; layer++) {
        const left = profile[layer];
        const right = profile[(layer + 1) % profile.length];
        const vertex = (sample, [radius, z]) => {
          const [cos, sin] = points[sample];
          const size = radius + facets * (sample % 4 === 0 ? 1 : 0);
          return [size * cos, size * sin, z];
        };
        const material = left[2] === 'ticks' ?
          (segment % 6 === 0 ? 'signal' : segment % 3 === 0 ? 'steel' : 'seam') : left[2];
        faces.push({
          vertices:[vertex(segment,left),vertex(next,left),vertex(next,right),vertex(segment,right)],
          color:colors[material], group, detail:segment % 4 === 0,
        });
      }
    }
  }

  ring([[147,-54,'alloy'],[158,-40,'alloy'],[158,-18,'steel'],[148,-5,'inset'],[107,-5,'black'],[106,-54,'seam']], -1, 4);
  ring([[133,-17,'seam'],[139,-9,'alloy'],[139,11,'steel'],[126,20,'inset'],[117,16,'black'],[117,-17,'seam']], 0, 2);
  ring([[152,8,'alloy'],[167,17,'alloy'],[168,42,'steel'],[154,56,'ticks'],[126,56,'inset'],[115,47,'black'],[117,8,'seam']], 1, 4);
  ring([[123,44,'black'],[124,51,'steel'],[120,58,'signal'],[116,58,'inset'],[113,54,'black'],[113,44,'seam']], 1);
  ring([[86,9,'glass'],[100,14,'steel'],[102,17,'inset'],[90,23,'glass'],[7,23,'black'],[7,9,'black']], 0);
  ring([[105,-27,'inset'],[108,-20,'glass'],[107,-2,'black'],[12,6,'glass'],[1,6,'black'],[1,-27,'inset']], 0);

  let width = 0, height = 0, density = 1, heroHeight = 1;
  let pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0;
  let scrollProgress = 0, scrollTarget = 0, frame = 0;
  let onScreen = false, painted = false, publicRows = [];

  function draw() {
    if (!width || !height) return;
    context.setTransform(density,0,0,density,0,0);
    context.clearRect(0,0,width,height);
    const centerX = width * .50;
    const centerY = height * .47;
    const unit = Math.min(width,height) / 430;
    const pitch = -.47 + tiltY * .14 + scrollProgress * .46;
    const yaw = -.55 + tiltX * .19 - scrollProgress * .58;
    const roll = -.24 + scrollProgress * .37;
    const gap = scrollProgress * 24;
    const cx = Math.cos(pitch), sx = Math.sin(pitch);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cz = Math.cos(roll), sz = Math.sin(roll);
    const focal = 640;
    const transform = ([originalX,originalY,originalZ], group) => {
      const z = originalZ + gap * group;
      const y = originalY * cx - z * sx;
      const rotatedZ = originalY * sx + z * cx;
      const x = originalX * cy + rotatedZ * sy;
      const depth = -originalX * sy + rotatedZ * cy;
      const scale = focal / (focal - depth) * unit;
      return [(x * cz - y * sz) * scale + centerX,(x * sz + y * cz) * scale + centerY,depth];
    };

    const visible = faces.map(face => {
      const vertices = face.vertices.map(vertex => transform(vertex,face.group));
      const depth = vertices.reduce((sum, vertex) => sum + vertex[2],0) / vertices.length;
      return {vertices,depth,color:face.color,detail:face.detail};
    }).sort((left,right) => left.depth - right.depth);

    function polygon(vertices) {
      context.beginPath();
      context.moveTo(vertices[0][0],vertices[0][1]);
      for (const [x,y] of vertices.slice(1)) context.lineTo(x,y);
      context.closePath();
    }
    for (const face of visible) {
      const [a,b,c] = face.vertices;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = (b[2] - a[2]) * unit;
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = (c[2] - a[2]) * unit;
      const normal = [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
      const length = Math.hypot(...normal) || 1;
      const diffuse = Math.abs((normal[0]*-.36 + normal[1]*-.73 + normal[2]*.42) / length);
      const bright = .48 + diffuse * .79 + face.depth / 520 + (face.detail ? .06 : 0);
      polygon(face.vertices);
      context.fillStyle = tint(face.color,bright);
      context.fill();
      context.strokeStyle = tint(face.color,bright * .93);
      context.lineWidth = .7;
      context.stroke();
    }

    if (publicRows.length > 1) {
      context.beginPath();
      publicRows.forEach((reading,index) => {
        const [x,y] = transform([-79 + index * 158/(publicRows.length - 1),25 - .59*reading.cpu,62],1);
        if (index === 0) context.moveTo(x,y);
        else context.lineTo(x,y);
      });
      context.shadowBlur = unit * 9;
      context.shadowColor = '#c9ff72';
      context.lineWidth = Math.max(1.4,unit * 2);
      context.strokeStyle = '#d9ffac';
      context.stroke();
      context.shadowBlur = 0;
    }
    if (!painted) {
      painted = true;
      scene.classList.add('ig-scene-ready');
    }
  }

  function canMove() {
    return !reduced.matches && !document.hidden && document.body.classList.contains('sr-motion') && onScreen
      && !document.body.classList.contains('workspace-open');
  }

  function step() {
    frame = 0;
    if (!canMove()) return;
    tiltX += (pointerX - tiltX) * .19;
    tiltY += (pointerY - tiltY) * .19;
    scrollProgress += (scrollTarget - scrollProgress) * .25;
    draw();
    if (Math.abs(pointerX-tiltX) + Math.abs(pointerY-tiltY) + Math.abs(scrollTarget-scrollProgress) > .009) schedule();
  }

  function schedule() {
    if (!frame && canMove()) frame = requestAnimationFrame(step);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    width = bounds.width;
    height = bounds.height;
    heroHeight = hero.offsetHeight || 1;
    density = Math.min(1.5,window.devicePixelRatio || 1);
    canvas.width = Math.round(width*density);
    canvas.height = Math.round(height*density);
    draw();
  }

  new ResizeObserver(resize).observe(scene);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) schedule();
  }).observe(scene);

  hero.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !canMove()) return;
    pointerX = clamp(event.clientX / innerWidth * 2 - 1,-1,1);
    pointerY = clamp(event.clientY / innerHeight * 2 - 1,-1,1);
    schedule();
  }, {passive:true});
  hero.addEventListener('pointerleave', () => { pointerX = pointerY = 0; schedule(); });
  window.addEventListener('scroll', () => {
    scrollTarget = clamp(scrollY/heroHeight,0,1);
    schedule();
  }, {passive:true});
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      pointerX = pointerY = tiltX = tiltY = scrollTarget = scrollProgress = 0;
      draw();
    } else schedule();
  });
  document.addEventListener('bba:cockpit-render', ({detail}) => {
    if (document.body.dataset.overview === 'enterprise') return;
    if (publicRows === detail.sample) return;
    publicRows = detail.sample;
    if (!detail.workspace) draw();
  });
})();
