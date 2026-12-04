/* One renderer follows the two visible story scenes. Both assets are served locally. */
(() => {
  'use strict';
  const canvas = document.getElementById('ig-object');
  const stages = [...document.querySelectorAll('[data-dual-model]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const poses = {
    jet:{asset:'origin-jet', start:[6.1,3.45,5.4], mid:[5.4,4.4,5.5], end:[2.15,6.4,6.1]},
    falcon:{asset:'intelligence-falcon', start:[3.6,1.55,6.75], mid:[.8,.44,7], end:[-2.7,1.65,6.8]},
  };
  const clamp = value => Math.max(0,Math.min(value,1));
  const mix = (a,b,t) => a+(b-a)*t;
  const cache = new Map();
  const visible = new Map();
  let selected = null, model = null, frame = 0, generation = 0;
  let init, renderer, scene, camera, loader, three;
  let progress=0, pointerX=0, pointerY=0, tiltX=0, tiltY=0;
  let width=1, height=1, stageTop=0, density=0, failed=false;
  let resolutionScale=1, lastFrame=0, slowFrames=0, settledFrame=0, stillQuality=false;

  function allowed() {
    return !failed && !reduced.matches && !document.hidden &&
      !document.body.classList.contains('workspace-open');
  }

  function studioEnvironment() {
    const studio=new three.Scene();
    studio.background=new three.Color('#1c2631');
    const softboxes=[
      {color:'#e4f1ff', intensity:4.3, position:[-4,5,3], scale:[6.5,2.25]},
      {color:'#9ac9e2', intensity:2.5, position:[3,1.7,-5], scale:[3.6,3.2]},
      {color:'#fff1d4', intensity:1.25, position:[5,2,3], scale:[1.45,5]},
      {color:'#97b9c8', intensity:.45, position:[0,-4,0], scale:[12,12]},
    ];
    for (const {color,intensity,position,scale} of softboxes) {
      const panel=new three.Mesh(new three.PlaneGeometry(...scale), new three.MeshBasicMaterial({
        color:new three.Color(color).multiplyScalar(intensity),
      }));
      panel.position.set(...position);
      panel.lookAt(0,0,0);
      studio.add(panel);
    }
    const generator=new three.PMREMGenerator(renderer);
    const environment=generator.fromScene(studio,.06,.1,35,{size:128});
    for (const panel of studio.children) {
      panel.geometry.dispose();
      panel.material.dispose();
    }
    generator.dispose();
    return environment.texture;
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
    renderer.toneMappingExposure=1.09;
    scene=new three.Scene();
    scene.environment=studioEnvironment();
    scene.environmentIntensity=1.08;
    camera=new three.PerspectiveCamera(35,1,.1,60);
    loader=new GLTFLoader();

    scene.add(new three.HemisphereLight('#c1d1de','#4a5260',.55));
    const lights=[
      ['#f4f8ff',2.3,[-3,4,5]],
      ['#b3d7f2',3.65,[2,3,-4]],
      ['#ffe9c9',.68,[5,1,3]],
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
    const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    group.traverse(node => {
      if (!node.isMesh) return;
      const materials=Array.isArray(node.material)?node.material:[node.material];
      for (const material of materials) {
        for (const map of [material.map,material.normalMap]) if (map) map.anisotropy=anisotropy;
        if (name==='falcon') {
          material.color.set('#dae1e6');
          material.emissiveIntensity=0;
          material.metalness=.55;
          material.metalnessMap=null;
          material.roughness=.42;
          material.roughnessMap=null;
          material.normalScale.setScalar(.68);
        } else if (material.transparent) {
          material.metalness=.43;
          material.metalnessMap=null;
          material.roughness=.19;
          material.roughnessMap=null;
          material.envMapIntensity=1.55;
        } else {
          material.color.set('#99a8b3');
          material.metalness=.57;
          material.roughness=.62;
          material.aoMapIntensity=1.36;
          material.normalScale.setScalar(.92);
        }
      }
      if (name==='jet') {
        const outline=new three.LineSegments(
          new three.EdgesGeometry(node.geometry,22),
          new three.LineBasicMaterial({color:'#9ed8db',transparent:true,opacity:0,depthTest:true,depthWrite:false}),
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
    stageTop=bounds.top+scrollY;
    const mobile=bounds.width<620;
    const pixelBudget=stillQuality?(mobile?285000:1120000):(mobile?155000:340000);
    const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(pixelBudget/(bounds.width*bounds.height)));
    const nextDensity=ratio*(stillQuality?1:resolutionScale);
    const fov=selected.dataset.dualModel==='jet'?(mobile?32:28):(mobile?28:22);
    if (width===bounds.width && height===bounds.height && density===nextDensity && camera.fov===fov) return;
    width=bounds.width;
    height=bounds.height;
    density=nextDensity;
    renderer.setDrawingBufferSize(Math.round(width),Math.round(height),density);
    camera.aspect=width/height;
    camera.fov=fov;
    camera.updateProjectionMatrix();
  }

  function targetProgress(stage) {
    if (stage.dataset.dualModel==='jet') return clamp(scrollY/(height*.53+125));
    return clamp((innerHeight*.84-stageTop+scrollY)/(innerHeight*.86));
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
      if (slowFrames>=3 && resolutionScale===1) {
        resolutionScale=.56;
        slowFrames=0;
        size();
      }
    }
    const target=targetProgress(selected);
    progress=mix(progress,target,.21);
    tiltX=mix(tiltX,pointerX,.18);
    tiltY=mix(tiltY,pointerY,.18);
    const moving=Math.abs(progress-target)+Math.abs(tiltX-pointerX)+Math.abs(tiltY-pointerY)>.008;
    if (moving && stillQuality) { stillQuality=false; size(); }
    clearTimeout(settledFrame);
    if (!moving && !stillQuality) {
      settledFrame=setTimeout(()=>{
        if (!selected || !model || !allowed()) return;
        stillQuality=true;
        size();
        schedule();
      },190);
    }
    const {start,mid,end}=poses[name];
    const arc=(axis)=>mix(mix(start[axis],mid[axis],progress),mix(mid[axis],end[axis],progress),progress);
    const distance=width<620?1.16:1;
    camera.position.set(
      distance*arc(0)+tiltX*.28,
      distance*arc(1)+tiltY*.16,
      distance*arc(2),
    );
    camera.lookAt(0,name==='jet'?-.22:.065,0);
    camera.rotateZ(name==='jet'?mix(-.19,.035,progress):mix(-.18,.075,progress));
    for (const line of model.outlines) {
      line.material.opacity=.55*clamp((progress-.22)*2.2);
      line.visible=line.material.opacity>.015;
    }
    renderer.render(scene,camera);
    selected.classList.add('ig-scene-ready');
    canvas.dataset.pose=progress.toFixed(3);
    lastFrame=moving?time:0;
    if (moving) schedule();
  }

  function hideStage() {
    selected?.classList.remove('ig-scene-ready');
    if (model && scene) scene.remove(model.group);
    model=null;
    if (frame) cancelAnimationFrame(frame);
    clearTimeout(settledFrame);
    frame=0;
    stillQuality=false;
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
      for (const line of loaded.outlines) line.visible=true;
      renderer.compile(scene,camera);
      for (const line of loaded.outlines) line.visible=false;
      model=loaded;
      size();
      progress=targetProgress(stage);
      pointerX=pointerY=tiltX=tiltY=0;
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
