/* One public demonstration presents the same labelled samples as the workspace. */
const BbaProductStory = (() => {
  'use strict';
  const text = (en,ar)=>document.documentElement.lang==='ar'?ar:en;
  const make = (tag, className, value='')=>{
    const element = document.createElement(tag);
    element.className=className;
    element.textContent=value;
    return element;
  };
  const personal = [
    ['Performance','Readings','القراءات','Follow CPU, GPU and memory on the same timeline.','تابع المعالج وكرت الشاشة والذاكرة على خط زمني واحد.'],
    ['Incident replay','Replay','إعادة الحادثة','Compare one recorded point to the samples around it.','قارن القراءة المسجلة بالقراءات حولها.'],
    ['SAKER AI','SAKER evidence','أدلة الحُرّ','Open the recorded evidence and trace it back to the timeline.','افتح الدليل المسجّل وارجع لموضعه على الخط الزمني.'],
    ['Benchmark','Performance lab','مختبر الأداء','Benchmark execution requires the Windows recorder connection.','تنفيذ الاختبار يتطلب ربط مسجّل Windows.'],
    ['Devices','Devices','الأجهزة','Manage device labels from your account.','أدر تعريفات الأجهزة من حسابك.'],
  ];
  const enterprise = [
    ['Devices','Endpoints','أجهزة المؤسسة','Review endpoint status and recorded check-in in the demonstration.','راجع حالة الأجهزة وآخر ظهور مسجّل في المعاينة.'],
    ['Security events','Review queue','المراجعة','See which sample endpoints are marked for review or offline.','استعرض الأجهزة اللي تحتاج متابعة أو تظهر غير متصلة في العينة.'],
    ['Audit history','Audit history','سجل التدقيق','Live audit records require authorized organization membership.','عرض سجلات التدقيق الفعلية يحتاج عضوية مؤسسة موثّقة.'],
  ];

  function recordings(host,samples) {
    const series=make('div','flight-samples');
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 620 180');
    svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('aria-hidden','true');
    const opts = [['cpu','#65e1df'],['gpu','#85aaf7'],['ram','#c3a3ee']];
    const x = (index)=>16+588*index/Math.max(1,samples.length-1);
    for(const [metric,color] of opts) {
      const trace=document.createElementNS(svg.namespaceURI,'polyline');
      trace.setAttribute('points',samples.map((row,index)=>`${x(index)},${160-row[metric]*1.42}`).join(' '));
      trace.setAttribute('fill','none');
      trace.setAttribute('stroke',color);
      trace.setAttribute('stroke-width','2');
      trace.setAttribute('vector-effect','non-scaling-stroke');
      svg.append(trace);
    }
    const cursor=document.createElementNS(svg.namespaceURI,'line');
    cursor.setAttribute('y1','14');
    cursor.setAttribute('y2','166');
    cursor.setAttribute('stroke','#d0f3ff');
    cursor.setAttribute('stroke-dasharray','4 5');
    cursor.setAttribute('vector-effect','non-scaling-stroke');
    svg.append(cursor);
    const control=make('label','flight-sample-control',text('Inspect recorded sample','استعرض قراءة مسجّلة'));
    const range=make('input','');
    const readout=make('output','flight-readout');
    readout.dir='ltr';
    range.type='range';
    range.min='0';
    range.max=String(samples.length-1);
    range.value=range.max;
    control.append(range);
    function select() {
      const index=Number(range.value);
      const reading=samples[index];
      cursor.setAttribute('x1',x(index));
      cursor.setAttribute('x2',x(index));
      readout.textContent=`${reading.timestamp.slice(11,16)} UTC · CPU ${reading.cpu}% · GPU ${reading.gpu}% · RAM ${reading.ram}%`;
      range.setAttribute('aria-valuetext',readout.textContent);
    }
    range.addEventListener('input',select);
    select();
    series.append(svg,control,readout);
    host.append(series);
  }

  function inventory(host, endpoints) {
    const status = {'Connected':'متصل','Needs review':'يحتاج متابعة','Offline':'غير متصل'};
    const list=make('div','flight-endpoint-list');
    const output=make('output','flight-node-readout');
    for (const [id,group,state,updated] of endpoints) {
      const button=make('button','flight-endpoint');
      button.type='button';
      const name=make('strong','',id);
      name.dir='ltr';
      button.append(name,make('span','',text(state,status[state])));
      function activate() {
        list.querySelectorAll('button').forEach(node=>node.setAttribute('aria-pressed',String(node===button)));
        const stamp=make('time','',`${updated} UTC`);
        stamp.dir='ltr';
        const department=make('bdi','',group);
        output.replaceChildren(text('Last sample ','آخر عينة '),stamp,' · ',department);
      }
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click',activate);
      list.append(button);
      if (list.childElementCount===1) activate();
    }
    host.append(list,output);
  }

  function mount(below) {
    const mode=document.body.dataset.overview;
    const enterpriseMode=mode==='enterprise';
    const steps=enterpriseMode?enterprise:personal;
    let active=0;
    let known={sample:[],endpoints:[]};
    const section=make('section','flight-story');
    section.id=mode?'l03-overview-details':'product-story';
    const title=make('h2','flight-story-heading');
    title.id='flight-story-title';
    section.setAttribute('aria-labelledby',title.id);
    const deck=make('div','flight-story-deck');
    const track=make('div','flight-story-tabs');
    track.setAttribute('role','tablist');
    const compact=matchMedia('(max-width:760px)');
    const orientation=()=>track.setAttribute('aria-orientation',compact.matches?'horizontal':'vertical');
    compact.addEventListener('change',orientation);
    orientation();
    const panel=make('div','flight-story-panel');
    panel.id='flight-story-panel';
    panel.setAttribute('role','tabpanel');
    const tabs=steps.map((_,index)=>{
      const button=make('button','flight-story-tab');
      button.type='button';
      button.id=`flight-story-tab-${index}`;
      button.setAttribute('role','tab');
      button.setAttribute('aria-controls',panel.id);
      button.addEventListener('click',()=>{active=index;draw();});
      button.addEventListener('keydown',event=>{
        const direction=document.documentElement.dir==='rtl'?-1:1;
        const next={ArrowUp:index-1,ArrowDown:index+1,ArrowLeft:index-direction,ArrowRight:index+direction,
          Home:0,End:steps.length-1}[event.key];
        if (next===undefined) return;
        event.preventDefault();
        active=(next+steps.length)%steps.length;
        draw();
        tabs[active].focus();
      });
      track.append(button);
      return button;
    });
    deck.append(track,panel);
    section.append(title,deck);
    below.querySelector('.l03-overview-links').after(section);

    function draw() {
      title.textContent=enterpriseMode?text('See the operational picture','استعرض حالة المؤسسة'):text('Follow a reading through BBA','تتبّع قراءة داخل BBA');
      track.setAttribute('aria-label',text('Product demonstration','استعراض المنتج'));
      tabs.forEach((button,index)=>{
        button.textContent=text(steps[index][1],steps[index][2]);
        button.setAttribute('aria-selected',String(index===active));
        button.tabIndex=index===active?0:-1;
      });
      const [view,en,ar,enCopy,arCopy]=steps[active];
      const intro=make('div','flight-story-intro');
      intro.append(make('h3','',text(en,ar)), make('p','',text(enCopy,arCopy)));
      const demo=make('div','flight-story-demo');
      const action=make('button','outline flight-story-action',text('Open in workspace ↗','افتح في مساحة العمل ↗'));
      action.type='button';
      action.dataset.cinemaWorkspace=view;
      panel.setAttribute('aria-labelledby',tabs[active].id);
      panel.replaceChildren(intro,demo,action);
      if (enterpriseMode && known.endpoints.length && active<2) {
        demo.append(make('p','flight-story-source',text('Synthetic endpoints','أجهزة اصطناعية')));
        inventory(demo,active===0?known.endpoints:known.endpoints.filter(endpoint=>endpoint[2]!=='Connected'));
      } else if (!enterpriseMode && active<2 && known.sample.length) {
        demo.append(make('p','flight-story-source',text('Fixed demo recording','تسجيل تجريبي ثابت')));
        recordings(demo,known.sample);
      } else if (view==='SAKER AI') {
        const evidence=make('div','flight-story-evidence');
        const falcon=make('img','');
        falcon.src='/landing-03/saker-official.jpg';
        falcon.alt='';
        evidence.append(falcon,make('p','',text('Recorded evidence → Incident replay → Next check','الدليل المسجّل ← إعادة الحادثة ← وش تراجع بعدها')));
        demo.append(evidence);
      } else {
        const status = view==='Benchmark'||view==='Audit history' ? text('Connection unavailable in this preview','الربط غير متاح في المعاينة')
          : text('Open the workspace to review available records.','افتح مساحة العمل لمراجعة السجلات المتاحة.');
        demo.append(make('p','flight-story-source',status));
      }
    }
    document.addEventListener('bba:cockpit-render',({detail})=>{
      if (known.sample===detail.sample && known.endpoints===detail.endpoints) return;
      known=detail;
      draw();
    });
    new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    draw();
  }

  return { mount };
})();
