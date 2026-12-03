/* Render in CSS pixels so that labels stay readable at every chart width. */
const BbaCinematicChart = (() => {
  'use strict';
  const series = [['cpu', 'CPU', '#72d4e8'], ['gpu', 'GPU', '#8eaef7'], ['ram', 'RAM', '#c5a9eb']];
  const ns = 'http://www.w3.org/2000/svg';
  const time = (stamp) => new Date(stamp).toISOString().slice(11,16);
  let observer;

  function element(tag, className, value = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = value;
    return node;
  }

  function svgNode(tag, attributes, label) {
    const node = document.createElementNS(ns,tag);
    Object.entries(attributes).forEach(([key,value])=>node.setAttribute(key,value));
    if (label) node.textContent=label;
    return node;
  }

  function render(chart, rows, {ar, initial = rows.length-1, onRead, replay}) {
    observer?.disconnect();
    if (!chart) return;
    const svg = chart.querySelector('svg');
    svg.setAttribute('aria-label',ar ? 'القراءات المسجلة للمعالج والرسوم والذاكرة' : 'Recorded CPU, GPU and RAM readings');
    const inspector = element('div','cinema-inspector');
    const label = element('label','cinema-range-label',ar?'استعرض قراءة':'Inspect a reading');
    const range = element('input','cinema-scrub');
    const output = element('output','cinema-reading');
    const facts = element('dl','cinema-sample-values');
    const hasSamples = rows.length>0;
    let selected = Math.max(0,Math.min(rows.length-1,initial));
    let cursor;
    let marker;
    let xAt;

    if (hasSamples) {
      range.type='range';
      range.id='cinema-reading-index';
      range.min='0';
      range.max=String(rows.length-1);
      range.dir='ltr';
      range.disabled=rows.length===1;
      label.htmlFor=range.id;
      output.htmlFor=range.id;
      output.setAttribute('dir','ltr');
      inspector.append(label,range,output,facts);
      if (replay) {
        const steps=element('div','cinema-replay-controls');
        for (const [offset,caption] of [[-1,ar?'السابقة':'Previous'],[1,ar?'التالية':'Next']]) {
          const button=element('button','outline',caption);
          button.type='button';
          button.dataset.step=String(offset);
          button.addEventListener('click',()=>read(Math.min(rows.length-1,Math.max(0,selected+offset))));
          steps.append(button);
        }
        inspector.append(steps);
      }
      const plot = element('div','cinema-plot');
      chart.before(plot);
      plot.append(chart,inspector);
    }

    function read(index) {
      selected=index;
      const row=rows[index];
      const x=xAt(index);
      cursor.setAttribute('x1',x);
      cursor.setAttribute('x2',x);
      marker.setAttribute('cx',x);
      range.value=String(index);
      output.textContent=`${time(row.timestamp)} UTC`;
      const amounts=series.map(([key])=>Number.isFinite(row[key])?`${row[key]}%`:'—');
      facts.replaceChildren(...series.flatMap(([,name],i)=>[element('dt','',name),element('dd','',amounts[i])]));
      range.setAttribute('aria-valuetext',[output.textContent,...series.map(([,name],i)=>`${name} ${amounts[i]}`)].join(' · '));
      inspector.querySelectorAll('button[data-step]').forEach(button=>{
        const following=index+Number(button.dataset.step);
        button.disabled=following<0||following>=rows.length;
      });
      onRead?.(row,index);
    }

    function draw() {
      const style=getComputedStyle(svg);
      const width=parseFloat(style.width);
      const height=parseFloat(style.height);
      if (width<90 || height<90) return;
      svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
      const rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
      const left=Math.min(width*.27,2.75*rem);
      const right=width-.625*rem;
      const bottom=height-2.5*rem;
      const yAt=(n)=>12+(bottom-12)*(1-n/100);
      xAt=(i)=>rows.length===1?(left+right)/2:left+(right-left)*i/Math.max(1,rows.length-1);
      const nodes=[];
      for (const value of [0,25,50,75,100]) {
        const y=yAt(value);
        nodes.push(svgNode('line',{x1:left,x2:right,y1:y,y2:y,class:'cinema-chart-gridline'}));
        nodes.push(svgNode('text',{x:left-.55*rem,y:y+.31*rem,'text-anchor':'end'},String(value)));
      }
      if (!hasSamples) { svg.replaceChildren(...nodes); return; }
      const stops=new Set([0,Math.floor((rows.length-1)/2),rows.length-1]);
      for (const i of stops) {
        const align=i===0?'start':i===rows.length-1?'end':'middle';
        nodes.push(svgNode('text',{x:xAt(i),y:height-.75*rem,'text-anchor':align},time(rows[i].timestamp)));
      }
      for (const [key,,stroke] of series) {
        let path='';
        let connected=false;
        rows.forEach((row,i)=>{
          const value=row[key];
          if (!Number.isFinite(value)) { connected=false; return; }
          path+=`${connected?'L':'M'}${xAt(i)} ${yAt(value)} `;
          connected=true;
        });
        if (rows.length===1 && Number.isFinite(rows[0][key])) {
          nodes.push(svgNode('circle',{cx:xAt(0),cy:yAt(rows[0][key]),r:4,fill:stroke}));
        } else if (path) {
          nodes.push(svgNode('path',{d:path,stroke,fill:'none','stroke-width':2.4,'stroke-linecap':'round',
            'stroke-linejoin':'round',pathLength:1,class:'cinema-chart-series'}));
        }
      }
      cursor=svgNode('line',{id:'cursor',y1:12,y2:bottom,class:'cinema-chart-cursor'});
      marker=svgNode('circle',{cy:12,r:3,class:'cinema-chart-marker'});
      svg.replaceChildren(...nodes,cursor,marker);
      read(selected);
    }

    if (hasSamples) {
      range.addEventListener('input',()=>{ if (cursor) read(Number(range.value)); });
      svg.addEventListener('pointermove',(event)=>{
        if (!cursor || event.pointerType==='touch') return;
        const bounds=svg.getBoundingClientRect();
        const start=xAt(0), span=xAt(rows.length-1)-start;
        if (!span) return;
        const position=(event.clientX-bounds.left)*svg.clientWidth/bounds.width;
        const index=Math.max(0,Math.min(rows.length-1,Math.round((position-start)*(rows.length-1)/span)));
        if (index!==selected) read(index);
      });
    }
    observer=new ResizeObserver(draw);
    observer.observe(svg);
    draw();
  }

  return { render };
})();
