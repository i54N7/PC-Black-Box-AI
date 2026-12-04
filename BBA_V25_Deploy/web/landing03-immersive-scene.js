/* One renderer follows the two visible story scenes. Both assets are served locally. */
(() => {
  'use strict';
  const canvas = document.getElementById('ig-object');
  const stages = [...document.querySelectorAll('[data-dual-model]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const poses = {
    jet:{asset:'origin-jet', start:[5.25,2.4,5.1], end:[3.1,3.4,6.5]},
    falcon:{asset:'intelligence-falcon', start:[2.75,1.28,6.6], end:[-2.1,.72,6.7]},
  };
  const clamp = value => Math.max(0,Math.min(value,1));
  const mix = (a,b,t) => a+(b-a)*t;
  const cache = new Map();
  const visible = new Map();
  let selected = null, model = null, frame = 0, generation = 0;
  let init, renderer, scene, camera, loader, three;
  let progress=0, pointerX=0, pointerY=0, tiltX=0, tiltY=0;
  let width=1, height=1, failed=false;
  let resolutionScale=1, lastFrame=0, slowFrames=0;

  function allowed() {
    return !failed && !reduced.matches && !document.hidden &&
      !document.body.classList.contains('workspace-open');
  }

  async function initialize() {
    const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'default'});
    if (!gl) throw new Error('WebGL2 unavailable');
    const [engine,{GLTFLoader}] = await Promise.all([
      import('./vendor/three.module.min.js'),import('./vendor/GLTFLoader.js'),
    ]);
    three=engine;
    renderer=new three.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
    renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=three.SRGBColorSpace;
    renderer.toneMapping=three.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.11;
    scene=new three.Scene();
    camera=new three.PerspectiveCamera(35,1,.1,60);
    loader=new GLTFLoader();

    scene.add(new three.HemisphereLight('#d4e5ed','#21303b',1.75));
    const lights=[
      ['#e9f2ff',3.2,[-3,3,5]],
      ['#b3dfef',2.4,[4,3,-4]],
      ['#73c6b9',1.55,[-3,1,-3]],
    ];
    for (const [color,power,position] of lights) {
      const area=new three.DirectionalLight(color,power);
      area.position.set(...position);
      scene.add(area);
    }
  }

  async function loadModel(name) {
    const pose=poses[name];
    const group=(await loader.loadAsync(`models/${pose.asset}.glb`)).scene;
    const edges=[];
    group.traverse(node => {
      if (!node.isMesh) return;
      const materials=Array.isArray(node.material)?node.material:[node.material];
      for (const material of materials) {
        if (name==='falcon') {
          material.color.set('#c9dadd');
          material.metalness=.26;
          material.metalnessMap=null;
          material.roughness=.49;
          material.roughnessMap=null;
        } else {
          material.metalness=Math.min(material.metalness,.46);
          material.roughness=Math.max(material.roughness,.4);
        }
      }
      if (name==='jet') {
        const outline=new three.LineSegments(
          new three.EdgesGeometry(node.geometry,22),
          new three.LineBasicMaterial({color:'#89e5d6',transparent:true,opacity:0,depthTest:false,depthWrite:false}),
        );
        outline.visible=false;
        outline.renderOrder=2;
        edges.push([node,outline]);
      }
    });
    for (const [node,outline] of edges) node.add(outline);
    return {group, outlines:edges.map(([,outline])=>outline)};
  }

  function size() {
    if (!selected || !renderer) return;
    const bounds=selected.getBoundingClientRect();
    if (bounds.width<=0 || bounds.height<=0) return;
    width=bounds.width;
    height=bounds.height;
    const pixelBudget=width<620?255000:475000;
    const ratio=Math.min(devicePixelRatio||1,width<620?1.25:1.55,Math.sqrt(pixelBudget/(width*height)));
    renderer.setPixelRatio(ratio*resolutionScale);
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.fov=width<620?41:35;
    camera.updateProjectionMatrix();
  }

  function targetProgress(stage) {
    const bounds=stage.getBoundingClientRect();
    if (stage.dataset.dualModel==='jet') return clamp(scrollY/(bounds.height*.9+125));
    return clamp((innerHeight*.84-bounds.top)/(innerHeight*.86));
  }

  function schedule() {
    if (!frame && selected && model && allowed()) frame=requestAnimationFrame(draw);
  }

  function draw(time) {
    frame=0;
    if (!selected || !model || !allowed()) return;
    const name=selected.dataset.dualModel;
    if (lastFrame) {
      const duration=time-lastFrame;
      slowFrames=duration>22?slowFrames+1:Math.max(0,slowFrames-1);
      if (slowFrames>=4 && resolutionScale>.72) {
        resolutionScale=Math.max(.72,resolutionScale*.86);
        slowFrames=0;
        size();
      }
    }
    const target=targetProgress(selected);
    progress=mix(progress,target,.21);
    tiltX=mix(tiltX,pointerX,.18);
    tiltY=mix(tiltY,pointerY,.18);
    const {start,end}=poses[name];
    const distance=width<620?1.12:1;
    camera.position.set(
      distance*mix(start[0],end[0],progress)+tiltX*.28,
      distance*mix(start[1],end[1],progress)+tiltY*.16,
      distance*mix(start[2],end[2],progress),
    );
    camera.lookAt(0,name==='jet'?-.04:.02,0);
    for (const line of model.outlines) {
      line.material.opacity=.55*clamp((progress-.22)*2.2);
      line.visible=line.material.opacity>.015;
    }
    renderer.render(scene,camera);
    selected.classList.add('ig-scene-ready');
    canvas.dataset.pose=progress.toFixed(3);
    const moving=Math.abs(progress-target)+Math.abs(tiltX-pointerX)+Math.abs(tiltY-pointerY)>.008;
    lastFrame=moving?time:0;
    if (moving) schedule();
  }

  function hideStage() {
    selected?.classList.remove('ig-scene-ready');
    if (model && scene) scene.remove(model.group);
    model=null;
    if (frame) cancelAnimationFrame(frame);
    frame=0;
    lastFrame=slowFrames=0;
    delete canvas.dataset.pose;
  }

  async function select(stage) {
    const turn=++generation;
    hideStage();
    selected=stage;
    if (!stage) return;
    try {
      init ??= initialize();
      await init;
    } catch {
      failed=true;
      selected=null;
      return;
    }
    if (turn!==generation || !allowed()) return;
    const name=stage.dataset.dualModel;
    try {
      if (!cache.has(name)) cache.set(name,loadModel(name));
      const loaded=await cache.get(name);
      if (turn!==generation || !allowed()) return;
      stage.append(canvas);
      scene.add(loaded.group);
      model=loaded;
      progress=targetProgress(stage);
      pointerX=pointerY=tiltX=tiltY=0;
      size();
      schedule();
    } catch {
      // A damaged local asset leaves its licensed still and the working experience available.
      stage.dataset.dualUnavailable='';
    }
  }

  function sync() {
    const candidate=allowed()
      ? stages.filter(stage=>(visible.get(stage)??0)>=.12)
        .sort((a,b)=>visible.get(b)-visible.get(a))[0]??null
      : null;
    if (candidate!==selected) select(candidate);
    else schedule();
  }

  const intersection=new IntersectionObserver(entries=>{
    for (const entry of entries) visible.set(entry.target,entry.intersectionRatio);
    sync();
  },{threshold:[0,.12,.24,.5,.75,1]});
  const resize=new ResizeObserver(entries=>{
    if (entries.some(entry=>entry.target===selected)) { size(); schedule(); }
  });
  for (const stage of stages) {
    intersection.observe(stage);
    resize.observe(stage);
    stage.addEventListener('pointermove',event=>{
      if (event.pointerType==='touch' || stage!==selected || !allowed()) return;
      const bounds=stage.getBoundingClientRect();
      pointerX=2*clamp((event.clientX-bounds.left)/bounds.width)-1;
      pointerY=2*clamp((event.clientY-bounds.top)/bounds.height)-1;
      schedule();
    },{passive:true});
    stage.addEventListener('pointerleave',()=>{pointerX=pointerY=0;schedule();});
  }
  window.addEventListener('scroll',schedule,{passive:true});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  document.addEventListener('bba:cockpit-render',sync);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    failed=true;
    select(null);
  });
})();
