/* Desktop-only adapter for the approved workspace. No network or shell APIs. */
const BbaDesktop = (() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const copy = (en, ar) => document.documentElement.lang === 'ar' ? ar : en;
  const unavailable = () => copy('Unavailable', 'غير متاح');
  const metric = (value, unit) => Number.isFinite(value) ? `${Number(value.toFixed(2))}${unit}` : '—';
  const bytes = (value, unit = '') => Number.isFinite(value)
    ? `${(value / 1024 ** (unit ? 2 : 3)).toFixed(2)} ${unit || 'GiB'}` : '—';
  const timestamp = value => value ? new Date(value).toISOString().replace('T', ' ').replace('Z', ' UTC') : '—';
  const localTime = value => {
    const date = new Date(value);
    return value && Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',
          hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(date) : '—';
  };
  const duration = (start,end) => {
    const seconds = Math.floor((Date.parse(end)-Date.parse(start))/1000);
    if (!Number.isFinite(seconds) || seconds < 0) return '—';
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
  };
  const sessionStatus = item => item.end_reason === 'interrupted' ? copy('Interrupted','توقف مفاجئ') :
    item.end_reason === 'storage-error' ? copy('Storage error','خطأ تخزين') :
    item.ended_at ? copy('Stopped','متوقف') : copy('Recording','قيد التسجيل');
  const keys = [['cpu','CPU'],['ram','RAM'],['gpu','GPU'],['storage','Storage']];
  let state = null;
  let route = {};
  let gauges = [];
  let lastTimestamp;
  let sessions = [];
  let session = null;
  let replay = [];
  let replayIntegrity = 'empty';
  let before = null;
  let busy = false;
  let issue = '';
  let lastNotice = '';
  let wire = Promise.resolve();
  let analysis;
  let analysisTimer;
  let pollTimer;
  let pollInFlight = false;
  let trayHidden = false;
  let paused = false;
  let visibilityEpoch = 0;
  let recorderRows = null;
  let recorderRefreshAt = 0;
  let recorderRefreshBusy = false;
  let processData = null, processAt = 0, processSort = 'cpu', processError = false, processQuery = '';

  const el = (tag, content, className) => {
    const node = document.createElement(tag);
    if (content) node.textContent = content;
    if (className) node.className = className;
    return node;
  };
  const button = (content, action) => {
    const node = el('button', content, 'outline');
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };

  function dismissAnalysis(restoreFocus = true) {
    clearTimeout(analysisTimer);
    const {toast, trigger} = analysis;
    analysis.controller?.abort();
    const focused = toast.contains(document.activeElement);
    toast.remove();
    analysis = null;
    if (restoreFocus && focused) {
      const fallback = $('#sidebar [aria-current="page"]');
      (trigger.isConnected ? trigger : fallback)?.focus({preventScroll:true});
    }
  }

  function expireAnalysis() {
    if (!analysis.toast.contains(document.activeElement)) dismissAnalysis();
    else analysis.expired = true;
  }

  function openAnalysisDetails() {
    dismissAnalysis(false);
    if (route.view !== 'SAKER AI') $('#sidebar [data-view="SAKER AI"]')?.click();
    const evidence = $('#content .br-evidence h3');
    if (evidence) {
      evidence.tabIndex = -1;
      evidence.focus();
    }
  }

  const evidenceMetrics=[
    ['cpu','CPU','CPU',100,'%'],['ram','RAM','RAM',100,'%'],['gpu','GPU','GPU',100,'%'],
    ['storage','Storage','التخزين',100,'%'],['cpuTempC','CPU temperature','حرارة المعالج',130,'°C'],
    ['gpuTempC','GPU temperature','حرارة كرت الشاشة',130,'°C']
  ];
  function evidenceStats(readings){
    const rows=readings.slice(-120);
    return evidenceMetrics.map(([key,en,ar,max,unit])=>{
      const valid=v=>Number.isFinite(v)&&v>=0&&v<=max;
      const values=rows.map(r=>r[key]).filter(valid);
      const avg=items=>items.length?Math.round(items.reduce((a,b)=>a+b,0)/items.length*10)/10:null;
      const midpoint=Math.floor(rows.length/2);
      const before=rows.slice(0,midpoint).map(r=>r[key]).filter(valid);
      const after=rows.slice(midpoint).map(r=>r[key]).filter(valid);
      return {key,en,ar,unit,n:values.length,avg:avg(values),peak:values.length?Math.round(Math.max(...values)*10)/10:null,
        delta:before.length>=3&&after.length>=3?Math.round((avg(after)-avg(before))*10)/10:null};
    });
  }

  function paintAnalysis() {
    if(!analysis)return;
    const {toast,title,source,summary,findings,close,details,count,events,stats,cloud,cloudButton}=analysis;
    toast.dataset.severity=events.length?'warning':'info';
    title.textContent=copy('Readings analysis','تحليل القراءات');
    source.textContent=cloud==='success'?copy('SAKER AI · Connected analysis','الحُرّ · تحليل متصل'):
      cloud==='loading'?copy('SAKER AI · Analyzing…','الحُرّ · جاري التحليل…'):
      copy('Local evidence · No AI used','أدلة محلية · بدون ذكاء اصطناعي');
    summary.textContent=count?copy('Readings reviewed: '+count,'عدد القراءات: '+count):copy('No local readings yet.','ما فيه قراءات محلية للحين.');
    const items=stats.map(m=>{
      const name=copy(m.en,m.ar);
      return el('li',m.n?name+': '+copy('avg ','متوسط ')+metric(m.avg,m.unit)+
        ' · '+copy('peak ','أعلى ')+metric(m.peak,m.unit)+' · '+m.n+'/'+count+
        (m.delta!==null?' · '+copy('recent change ','التغير بين النصفين ')+(m.delta>0?'+':'')+metric(m.delta,m.unit):''):
        name+': '+unavailable());
    });
    if(count)items.push(el('li',copy('Usage alone does not establish a fault or bottleneck. Storage usage is not disk latency.','الاستخدام وحده ما يثبت عطل أو اختناق. إشغال التخزين مو قياس لزمن استجابته.')));
    if(cloud==='failed')items.push(el('li',copy('Connected analysis unavailable. Local evidence remains below.','التحليل المتصل غير متاح؛ الأدلة المحلية ما زالت موجودة.')));
    if(cloud==='success')items.unshift(el('li',analysis.cloudText,'desktop-analysis-model'));
    findings.replaceChildren(...items);findings.hidden=!count;
    close.textContent=copy('Dismiss','إغلاق');
    if(details){details.textContent=copy('View details','عرض التفاصيل');details.hidden=replay.length>0&&route.view!=='SAKER AI';}
    cloudButton.textContent=cloud==='loading'?copy('Analyzing…','جاري التحليل…'):copy('Analyze with SAKER AI','حلّل مع الحُرّ');
    cloudButton.disabled=!count||cloud==='loading';
  }

  async function analyzeEvidenceConnected(current){
    if(analysis!==current||!current.count||current.cloud==='loading')return;
    if(!confirm(copy('Send only numeric evidence summaries (averages, peaks, valid counts and changes) and the selected latest readings to BBA and Groq for AI processing? No process names, files or account details.','توافق على إرسال ملخص القراءات الرقمية (المتوسطات والأعلى وعدد القراءات والتغيرات) وآخر قراءة محددة إلى BBA وGroq للتحليل؟ بدون أسماء عمليات أو ملفات أو معلومات الحساب.')))return;
    const controller=new AbortController();
    current.controller=controller;current.cloud='loading';paintAnalysis();
    const timer=setTimeout(()=>controller.abort(),25000);
    try{
      // Keep the existing, bounded server protocol. Summaries contain numbers only.
      const stats=current.stats.map(m=>[m.key,m.n,m.avg??'-',m.peak??'-',m.delta??'-'].join(':')).join(';');
      const question=copy(
        'Analyze BBA evidence in English. N='+current.count+'; metric:valid:avg:peak:change(second half vs first). '+stats+'. Missing=-. Explain pressure, uncertainty and safe checks; do not invent causes.',
        'حلّل قراءات BBA باللهجة النجدية السعودية. عدد القراءات='+current.count+'؛ المقياس:عدد القيم:المتوسط:الأعلى:التغير بين النصفين. '+stats+'؛ الشرطة تعني غير متاح. وضّح الضغط المحتمل والخطوات الآمنة بدون اختلاق أسباب.'
      );
      if(question.length>500)throw Error('summary_too_long');
      const result=await sendDesktopChat(question,current.telemetry,controller.signal);
      if(analysis!==current)return;
      current.cloudText=result;current.cloud='success';paintAnalysis();
    }catch{if(analysis===current){current.cloud='failed';paintAnalysis();}}
    finally{clearTimeout(timer);}
  }

  function showAnalysis(readings,trigger){
    if(analysis)dismissAnalysis(false);
    const selected=readings.slice(-120);
    const events=BbaLandingMvp.findEvents(selected).slice(-3).reverse();
    const toast=el('aside','','desktop-analysis-toast');toast.setAttribute('aria-labelledby','desktop-analysis-title');
    const source=el('p','','desktop-analysis-source'),title=el('h2');title.id='desktop-analysis-title';
    const summary=el('p'),findings=el('ul'),controls=el('div','','desktop-analysis-controls');
    const close=button('',()=>dismissAnalysis());
    const details=selected.length?button('',openAnalysisDetails):null;
    const cloudButton=button('',()=>analyzeEvidenceConnected(analysis));
    controls.append(cloudButton);if(details)controls.append(details);controls.append(close);
    toast.append(source,title,summary,findings,controls);
    const last=selected.at(-1)??{};
    const val=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max?v:null;
    const telemetry={cpu:val(last.cpu,100),ram:val(last.ram,100),gpu:val(last.gpu,100),storage:val(last.storage,100),
      cpu_temperature_c:val(last.cpuTempC,130),gpu_temperature_c:val(last.gpuTempC,130)};
    analysis={toast,source,title,summary,findings,close,details,trigger,events,count:selected.length,
      stats:evidenceStats(selected),cloud:'local',cloudButton,telemetry};
    $('#shell').append(toast);paintAnalysis();
    const live=$('#desktop-analysis-status');if(live)live.replaceChildren(el('span',title.textContent+' · '+summary.textContent));
  }

  function request(op, args = {}) {
    const invoke = window.__TAURI__?.core.invoke;
    const result = wire.then(() => {
      if (!invoke) throw new Error('collector_unavailable');
      return invoke('recorder', {request:{op,...args}});
    });
    wire = result.catch(() => {});
    return result;
  }

  const series = rows => rows.map(row => ({...row, disk:row.storage}));
  const rows = view => view === 'Incident replay' ? replay :
    view === 'SAKER AI' && replay.length ? replay : series(state?.recent ?? []);

  function notice() {
    const recording = state?.recording?.active_session != null;
    const titleState=$('[data-bba-window-status]');
    if(titleState){
      const tone=issue ? 'error' : !state?.recording ? 'waiting' : recording ? 'recording' : 'ready';
      const message=tone==='error'?copy('Check recorder','راجع المسجّل'):tone==='waiting'?copy('Connecting','جاري الاتصال'):tone==='recording'?copy('Recording','قيد التسجيل'):copy('Local ready','جاهز محلياً');
      if(titleState.textContent!==message)titleState.textContent=message;
      titleState.dataset.tone=tone;
    }
    const line = issue === 'storage_error'
      ? copy('Storage error. Recording stopped. Existing samples remain local.', 'صار خطأ بالتخزين وتوقّف التسجيل. القراءات السابقة تبقى محلياً.')
      : issue === 'collector_unavailable'
        ? copy('Local collector unavailable. Reconnecting; check recording status after recovery.', 'مجمّع القراءات غير متاح. نحاول إعادة الاتصال؛ راجع حالة التسجيل بعد الاستعادة.')
        : recording
          ? copy('Recording locally. Closing this window keeps recording in the system tray.',
                 'التسجيل محلي. يقعد شغّال في شريط النظام إذا سكّرت النافذة.')
          : copy('Live readings from this PC. Recording starts only when you choose Start recording.',
                 'القراءات من هالجهاز. يبدأ حفظها إذا اخترت بدء التسجيل.');
    const target = $('#l03-session-notice');
    if (target && lastNotice !== line) {
      lastNotice = line;
      target.hidden = false;
      target.textContent = line;
    }
    for (const start of document.querySelectorAll('#desktop-record,#desktop-recorder-toggle')) {
      start.disabled = busy || !state;
      start.textContent = recording ? copy('Stop recording','أوقف التسجيل') : copy('Start recording','ابدأ التسجيل');
      start.setAttribute('aria-pressed', String(recording));
    }
  }

  async function toggle() {
    if (busy || !state?.recording) return;
    busy = true;
    notice();
    try {
      const recording = await request(state?.recording?.active_session != null ? 'stop' : 'start');
      state = {...state, recording};
      issue = '';
    } catch (error) {
      issue = error === 'storage_error' ? error : 'collector_unavailable';
    } finally {
      busy = false;
      notice();
    }
    if (route.view === 'Incident replay') await loadSessions();
    if (route.view === 'Recorder') {
      recorderRefreshAt = 0;
      recorderRows = null;
      paintRecorder();
      await refreshRecorder();
    }
  }

  function makeGauges(host) {
    const wrap = el('div', '', 'desktop-gauges');
    gauges = [];
    for (const [key, name] of keys) {
      const face = el('div');
      face.dataset.gaugeMetric = key;
      face.setAttribute('role', 'img');
      const readout = el('span', '', 'bba-gauge-readout');
      const value = el('b', '—');
      value.dir = 'ltr';
      const title = key === 'storage' ? copy('Storage','التخزين') : name;
      readout.append(value, el('small', title));
      face.append(readout);
      face.setAttribute('aria-label', `${title}: —`);
      const gauge = BbaPublicGauges.mount(face);
      gauges.push(sample => {
        gauge.set(sample?.[key]);
        const reading = metric(sample?.[key], '%');
        if (value.textContent === reading) return;
        value.textContent = reading;
        face.setAttribute('aria-label', `${title}: ${value.textContent}`);
      });
      wrap.append(face);
    }
    host.append(wrap);
  }

  function displaySensors(host, s) {
    // Keep the disclosure itself mounted so live updates don't close it or steal focus.
    let summary = host.querySelector('.desktop-sensor-summary');
    let details = host.querySelector('.desktop-sensor-details');
    if (!summary || !details) {
      summary = el('div', '', 'desktop-sensor-summary');
      details = el('details', '', 'desktop-sensor-details');
      details.append(el('summary'), el('div', '', 'desktop-sensor-advanced'));
      host.replaceChildren(summary, details);
    }
    details.querySelector('summary').textContent = copy('Advanced technical details','التفاصيل التقنية المتقدمة');
    const cards = [];
    const card = (name, reading, description, status, tone = 'neutral') => {
      const item = el('section', '', 'desktop-sensor-card');
      const value = el('div', '', 'desktop-sensor-value');
      const isolated = el('bdi', reading);
      isolated.dir = /^[0-9]/.test(reading) ? 'ltr' : 'auto';
      value.append(isolated);
      const state = el('p', status, 'desktop-sensor-state');
      state.dataset.tone = tone;
      const note = el('p', '', 'desktop-sensor-note');
      if (Array.isArray(description)) {
        const amount = el('bdi', description[1]);
        amount.dir = 'ltr';
        note.append(el('span', description[0]), ' ', amount);
      } else {
        const detail = el('bdi', description);
        detail.dir = 'auto';
        note.append(detail);
      }
      const heading = el('h3');
      if (Array.isArray(name)) {
        const drive = el('bdi', name[1]);
        drive.dir = 'ltr';
        heading.append(name[0], ' ', drive);
      } else heading.textContent = name;
      item.append(heading, value, state, note);
      cards.push(item);
    };
    const usage = (value, high = 80) => !Number.isFinite(value)
      ? [unavailable(), 'neutral'] : value >= high
        ? [copy('High usage','استخدام مرتفع'), 'warning']
        : value < 20 ? [copy('Low usage','استخدام منخفض'), 'neutral']
          : [copy('Moderate usage','استخدام متوسط'), 'neutral'];
    const reading = (value, unit) => Number.isFinite(value) ? metric(value,unit) : unavailable();
    if (s) {
      const p = s.cpu_detail, m = s.memory;
      card(copy('Processor','المعالج'), reading(s.cpu,'%'), p.model ?? unavailable(), ...usage(s.cpu));
      card(copy('CPU temperature','حرارة المعالج'), reading(p.temperature_c,' °C'),
        Number.isFinite(p.temperature_c)
          ? copy('Measured by the hardware sensor','قراءة من حساس المعالج')
          : copy('Sensor unavailable. The hardware bridge may require additional privileges or hardware support.','قراءة الحساس غير متاحة. قد يتطلب جسر الحساسات صلاحيات إضافية؛ تحقق من دعم الجهاز.'),
        Number.isFinite(p.temperature_c) ? copy('Live sensor reading','قراءة مباشرة') : unavailable());
      card(copy('Memory','الذاكرة'), reading(s.ram,'%'),
        [copy('Available:','المتاح:'), bytes(m.available_bytes) + ' / ' + bytes(m.capacity_bytes)], ...usage(s.ram));
      card(copy('Graphics card','كرت الشاشة'), reading(s.gpu,'%'),
        s.gpus.map(g => g.model).filter(Boolean).join(' / ') || unavailable(), ...usage(s.gpu));
      for (const drive of s.storage_detail.volumes) {
        const low = Number.isFinite(drive.utilization_pct) && drive.utilization_pct >= 90;
        card([copy('Storage','التخزين'), drive.drive], reading(drive.utilization_pct,'%'),
          [copy('Available:','المتاح:'), bytes(drive.available_bytes) + ' / ' + bytes(drive.capacity_bytes)],
          low ? copy('Low free space','مساحة متبقية قليلة') : Number.isFinite(drive.utilization_pct)
            ? copy('Free space available','توجد مساحة متاحة') : unavailable(), low ? 'warning' : 'neutral');
      }
      if (!s.storage_detail.volumes.length) card(copy('Storage','التخزين'), unavailable(), '', unavailable());
      const links = s.network.filter(a => !/loopback/i.test(a.adapter ?? ''));
      const connected = links.some(a => a.connected);
      card(copy('Network','الشبكة'), connected ? copy('Link active','اتصال محلي نشط') :
        links.length ? copy('Disconnected','غير متصل') : unavailable(),
        copy('Adapter status, not an internet test','حالة المحولات، وليست اختباراً للإنترنت'),
        connected ? copy('Connected','متصل') : links.length ? copy('No active adapter','لا يوجد محول نشط') : unavailable());
    } else {
      cards.push(el('p',copy('No local reading yet','ما فيه قراءة محلية للحين')));
    }
    summary.replaceChildren(...cards);
    const list = el('dl', '', 'desktop-sensor-list');
    if (s) {
      const add = (name, value, status = null) => {
        const row = el('div', '', 'desktop-sensor-row');
        const label = el('dt');
        const labelText = el('bdi', name);
        labelText.dir = 'auto';
        label.append(labelText);
        const reading = el('dd');
        if (status !== null) {
          const stateText = el('bdi', status, 'desktop-sensor-status');
          stateText.dir = 'auto';
          reading.append(stateText);
        }
        const text = el('bdi', value ?? '—');
        text.dir = value === unavailable() ? 'auto' : 'ltr';
        reading.append(text);
        row.append(label, reading);
        list.append(row);
      };
      const p = s.cpu_detail;
      add(copy('Processor','المعالج'), p.model);
      add(copy('Physical cores / logical processors','الأنوية الفعلية / المعالجات المنطقية'),
        `${p.physical_cores ?? '—'} / ${p.logical_processors ?? '—'}`);
      add(copy('Per-core utilization','استخدام كل نواة'), p.per_core_pct.map(value => metric(value,'%')).join(' · ') || '—');
      add(copy('CPU frequency','تردد المعالج'), metric(p.frequency_mhz,' MHz'));
      if (p.per_core_mhz.length) add(copy('Per-core frequency','تردد كل نواة'),
        p.per_core_mhz.map(value=>metric(value,' MHz')).join(' · '));
      add(copy('CPU temperature / package power','حرارة المعالج / قدرة الحزمة'),
        `${metric(p.temperature_c,' °C')} / ${metric(p.package_w,' W')}`);
      const m = s.memory;
      add(copy('RAM total / used / available','الذاكرة الكلية / المستخدمة / المتاحة'),
        [m.capacity_bytes,m.used_bytes,m.available_bytes].map(value => bytes(value)).join(' / '));
      add(copy('Installed memory modules','شرائح الذاكرة المركبة'), m.modules.length
        ? m.modules.map(x => `${bytes(x.capacity_bytes)} · ${metric(x.speed_mt_s,' MT/s')}`).join(' / ') : unavailable());
      if (!s.gpus.length) add('GPU', unavailable());
      for (const gpu of s.gpus) {
        add(gpu.model || 'GPU', `${metric(gpu.utilization_pct,'%')} · ${metric(gpu.temperature_c,' °C')} · ${metric(gpu.power_w,' W')}`);
        add(copy('VRAM used / total','ذاكرة كرت الشاشة المستخدمة / الكلية'),
          `${metric(gpu.vram_used_mb,' MB')} / ${metric(gpu.vram_total_mb,' MB')}`);
        add(copy('GPU core / memory clock','تردد نواة كرت الشاشة / الذاكرة'),
          `${metric(gpu.core_mhz,' MHz')} / ${metric(gpu.memory_mhz,' MHz')}`);
      }
      for (const drive of s.storage_detail.volumes) {
        add(`${drive.drive} · ${copy('Free / total / used %','المتاح / الإجمالي / نسبة الاستخدام')}`, `${bytes(drive.available_bytes)} / ${bytes(drive.capacity_bytes)} · ${metric(drive.utilization_pct,'%')}`);
      }
      add(copy('Total disk read / write','إجمالي قراءة / كتابة الأقراص'),
        `${bytes(s.storage_detail.read_bytes_s,'MiB/s')} / ${bytes(s.storage_detail.write_bytes_s,'MiB/s')}`);
      for (const drive of s.storage_detail.devices) {
        add(drive.device ?? copy('Physical drive','قرص فعلي'),
          `↓ ${bytes(drive.read_bytes_s,'MiB/s')} · ↑ ${bytes(drive.write_bytes_s,'MiB/s')} · ${metric(drive.activity_pct,'%')}`);
      }
      for (const drive of s.storage_detail.sensors) {
        add(drive.model ?? copy('Drive sensor','حساس التخزين'), `${metric(drive.activity_pct,'%')} · ${metric(drive.temperature_c,' °C')}`);
      }
      for (const adapter of s.network) {
        add(adapter.adapter ?? copy('Network adapter','محول الشبكة'),
          `↑ ${bytes(adapter.upload_bytes_s,'MiB/s')} · ↓ ${bytes(adapter.download_bytes_s,'MiB/s')}`,
          adapter.connected ? copy('Connected','متصل') : copy('Offline','غير متصل'));
      }
      add(copy('Operating system / uptime','النظام / مدة التشغيل'),
        `${s.system.os ?? '—'} · ${metric(s.system.uptime_s,' s')}`);
      add(copy('Sample time','وقت القراءة'),timestamp(s.timestamp));
      add(copy('Sensor bridge / collection latency','جسر الحساسات / زمن القياس'),
        metric(s.health.latency_ms,' ms'),
        s.health.sensor_bridge === 'available' ? copy('Available','متاح') : unavailable());
    } else {
      const empty = el('div', '', 'desktop-sensor-row');
      empty.append(el('dt',copy('No local reading yet','ما فيه قراءة محلية للحين')),el('dd','—'));
      list.append(empty);
    }
    details.querySelector('.desktop-sensor-advanced').replaceChildren(list);
  }

  function paintRecorder() {
    const host = $('#desktop-recorder-panel');
    if (!host) return;
    let facts = host.querySelector('.desktop-recorder-facts');
    if (!facts) {
      const action = button('',toggle);
      action.id = 'desktop-recorder-toggle';
      const controls = el('div','','desktop-replay-controls');
      controls.append(action);
      const settingsLink = button(copy('Recording settings','إعدادات التسجيل'), () => $('#sidebar [data-view="Settings"]')?.click());
      controls.append(settingsLink);
      facts = el('dl','','desktop-sensor-list desktop-recorder-facts');
      host.append(facts,controls,el('p',copy('Recordings stay on this PC. Closing the window keeps recording in the system tray.',
        'التسجيلات تبقى على هالجهاز. إغلاق النافذة ما يوقف التسجيل في شريط النظام.'),'desktop-sensor-note'));
    }
    const config = state?.recording;
    const id = config?.active_session;
    const active = id != null ? recorderRows?.find(item=>item.id===id) : null;
    const collectorAvailable = Boolean(state?.latest && issue !== 'collector_unavailable');
    const recordingState = !config || !collectorAvailable || issue === 'storage_error' ? 'unavailable' : id != null ? 'recording' : 'stopped';
    host.dataset.recorderState = recordingState;
    const items = [];
    const add = (label, value, direction='auto', kind='') => {
      const row = el('div','','desktop-sensor-row' + (kind ? ' desktop-recorder-' + kind : ''));
      const amount = el('bdi',value);
      amount.dir = direction;
      const dd = el('dd');
      dd.append(amount);
      row.append(el('dt',label),dd);
      items.push(row);
    };
    add(copy('Recording status','حالة التسجيل'), issue === 'storage_error' ? copy('Storage error','خطأ تخزين') : recordingState === 'unavailable' ? unavailable() : recordingState === 'recording'
      ? copy('Recording','قيد التسجيل') : copy('Stopped','متوقف'),'auto','status');
    add(copy('Elapsed recording time','مدة التسجيل الحالية'),
      recordingState === 'recording' && active && state?.latest?.timestamp ? duration(active.started_at,state.latest.timestamp) : '—','ltr','timer');
    add(copy('Collector','محرك القراءات'), collectorAvailable ? copy('Available','متاح') : unavailable());
    add(copy('Saved samples in current recording','العينات المحفوظة في التسجيل الحالي'),
      recordingState === 'recording' && active ? String(active.samples) : '—','ltr');
    add(copy('Sample interval','الفاصل بين القراءات'),config ? metric(config.interval_ms/1000,' s') : '—','ltr');
    add(copy('Retention period','مدة الاحتفاظ'),config ? metric(config.retention_hours,' h') : '—','ltr');
    add(copy('Recent recordings (up to 40)','التسجيلات الأخيرة (حتى 40)'),recorderRows ? String(recorderRows.length) : '—','ltr');
    facts.replaceChildren(...items);
    notice();
  }

  async function refreshRecorder() {
    if (route.view !== 'Recorder' || !visible() || recorderRefreshBusy || Date.now() < recorderRefreshAt) return;
    const epoch = visibilityEpoch;
    recorderRefreshBusy = true;
    recorderRefreshAt = Date.now() + 5000;
    try {
      const result = await request('sessions');
      if (route.view === 'Recorder' && visible() && epoch === visibilityEpoch) {
        recorderRows = result;
        paintRecorder();
      }
    } catch (_) {
      if (route.view === 'Recorder' && visible() && epoch === visibilityEpoch) {
        recorderRows = null;
        paintRecorder();
      }
    } finally { recorderRefreshBusy = false; }
  }


  // Observed load assessment, not a synthetic benchmark or a hardware health score.
  function assessLoad(samples,key,limit,intervalMs){
    const recent=[];
    for(const row of [...samples].reverse()){
      const stamp=Date.parse(row.timestamp),value=row[key];
      if(!Number.isFinite(stamp)||!Number.isFinite(value)||value<0||value>100)break;
      if(recent.length && (recent[recent.length-1].stamp-stamp>Math.max(2500,intervalMs*2.5)||recent[0].stamp-stamp>30000||stamp>=recent[recent.length-1].stamp))break;
      recent.push({stamp,value});
    }
    const duration=recent.length>1?(recent[0].stamp-recent[recent.length-1].stamp)/1000:0;
    const average=recent.length?recent.reduce((sum,row)=>sum+row.value,0)/recent.length:null;
    const peak=recent.length?Math.max(...recent.map(row=>row.value)):null;
    const sustained=duration>=10&&recent.every(row=>row.value>=limit);
    return {average,peak,duration,sustained};
  }

  function paintPerformanceReview(host,sample){
    if(!host)return;
    if(!sample){host.replaceChildren(el('p',copy('Waiting for real hardware readings…','بانتظار قراءات القطع الفعلية…')));return;}
    const recent=state?.recent??[], interval=state?.recording?.interval_ms??1000;
    const wrap=el('div','','desktop-review-grid');
    const gpuTemps=(sample.gpus??[]).map(g=>g.temperature_c).filter(Number.isFinite);
    const gpuTemp=gpuTemps.length?Math.max(...gpuTemps):null;
    function makeCard(title,model,value,unit,stats,warning,description,extra){
      const card=el('section','','desktop-review-card');
      const top=el('div','','desktop-review-top');
      const status=el('span',!Number.isFinite(value)?copy('Unavailable','غير متاح'):warning?copy('Review recommended','يحتاج مراجعة'):stats&&stats.duration<10?copy('Collecting evidence','جاري جمع الأدلة'):copy('No flagged reading','لا يوجد تجاوز ظاهر'),'desktop-review-status');
      status.dataset.tone=Number.isFinite(value)&&warning?'warning':'neutral';
      top.append(el('h4',title),status);card.append(top);
      if(model){const label=el('bdi',model,'desktop-review-model');card.append(label);}
      card.append(el('bdi',metric(value,unit),'desktop-review-value'));
      if(Number.isFinite(value)&&unit==='%'){
        const bar=el('progress');bar.max=100;bar.value=Math.max(0,Math.min(100,value));bar.setAttribute('aria-label',title);card.append(bar);
      }
      if(stats)card.append(el('p',copy('Average','المتوسط')+' '+metric(stats.average,'%')+' · '+copy('Peak','الأعلى')+' '+metric(stats.peak,'%')+' · '+Math.round(stats.duration)+' s','desktop-review-meta'));
      if(extra)card.append(el('p',extra,'desktop-review-meta'));
      card.append(el('p',description,'desktop-review-description'));wrap.append(card);
    }
    const cpu=assessLoad(recent,'cpu',95,interval);
    const ram=assessLoad(recent,'ram',90,interval);
    const gpu=assessLoad(recent,'gpu',95,interval);
    const cpuTemp=sample.cpu_detail?.temperature_c;
    const cpuHot=Number.isFinite(cpuTemp)&&cpuTemp>=90;
    const gpuHot=Number.isFinite(gpuTemp)&&gpuTemp>=85;
    makeCard(copy('Processor','المعالج'),sample.cpu_detail?.model,sample.cpu,'%',cpu,cpu.sustained||cpuHot,
      cpuHot?copy('High temperature reading. Review cooling and load.','حرارة مرتفعة؛ راجع التبريد والحمل.'):cpu.sustained?copy('Sustained CPU load. Check the running workload in Processes.','حمل مستمر على المعالج؛ راجع البرامج في العمليات.'):copy('Observed CPU load; this does not measure processor speed or establish a bottleneck.','هذا حمل المعالج الحالي، وليس قياساً لسرعته أو إثباتاً للاختناق.'),
      copy('Temperature: ','الحرارة: ')+metric(cpuTemp,' °C')+' · '+copy('Clock: ','التردد: ')+metric(sample.cpu_detail?.frequency_mhz,' MHz'));
    makeCard(copy('Graphics card','كرت الشاشة'),(sample.gpus??[]).map(g=>g.model).filter(Boolean).join(' / '),sample.gpu,'%',gpu,gpu.sustained||gpuHot,
      gpuHot?copy('High temperature reading. Review GPU cooling.','حرارة مرتفعة؛ راجع تبريد الكرت.'):gpu.sustained?copy('Sustained high GPU load can be expected during gaming. Check frame rate before diagnosing a bottleneck.','استخدام مرتفع مستمر، وهذا قد يكون طبيعي بالألعاب. راجع الفريمات قبل تشخيص الاختناق.'):copy('Observed utilization, not a graphics benchmark.','الاستخدام الفعلي، وليس اختبار قوة كرت الشاشة.'),
      copy('Highest reported GPU temperature: ','أعلى حرارة متاحة للكرت: ')+metric(gpuTemp,' °C'));
    makeCard(copy('Memory','الرام'),bytes(sample.memory?.capacity_bytes),sample.ram,'%',ram,ram.sustained,
      ram.sustained?copy('Sustained memory pressure. Check memory-heavy processes.','ضغط مستمر على الذاكرة؛ راجع أكثر البرامج استهلاكاً.'):copy('Capacity usage only; speed and stability require separate testing.','نسبة إشغال الذاكرة؛ السرعة والاستقرار يحتاجون اختبار منفصل.'),
      copy('Available: ','المتاح: ')+bytes(sample.memory?.available_bytes));
    const volumes=sample.storage_detail?.volumes??[];
    const full=volumes.filter(v=>Number.isFinite(v.utilization_pct)&&v.utilization_pct>=90);
    makeCard(copy('Storage','التخزين'),volumes.map(v=>v.drive).filter(Boolean).join(' / '),sample.storage,'%',null,full.length>0,
      full.length?copy('Low free space: ','المساحة المتبقية قليلة: ')+full.map(v=>v.drive).join(', '):copy('Disk capacity usage is not disk speed or SMART health.','نسبة امتلاء القرص ليست سرعته أو حالة SMART.'),
      copy('Read / write: ','قراءة / كتابة: ')+bytes(sample.storage_detail?.read_bytes_s,'MiB/s')+' / '+bytes(sample.storage_detail?.write_bytes_s,'MiB/s'));
    host.replaceChildren(wrap);
  }

  function mountPerformanceReview(panel){
    if(!panel||$('#desktop-performance-review'))return;
    const section=el('section','','panel desktop-performance-review');
    section.id='desktop-performance-review';
    const header=el('div','','desktop-review-header');
    const titles=el('div');
    titles.append(el('h3',copy('Hardware performance review','تقييم أداء قطع الجهاز')),
      el('p',copy('Live measurements · recent load, temperature and available capacity','قراءات فعلية · الحمل الأخير والحرارة والسعة المتاحة')));
    const details=button(copy('Sensors →','الحساسات ←'),()=>$('#sidebar [data-view="Sensors"]')?.click());
    header.append(titles,details);
    const host=el('div');host.id='desktop-performance-cards';
    section.append(header,host,el('p',copy('Review flags are general diagnostic indicators. They are not benchmark scores, device-specific safe limits or proof of hardware health.','مؤشرات المراجعة عامة، وليست درجات بنشمارك أو حدود أمان خاصة بالقطع أو إثبات سلامتها.'),'desktop-review-disclaimer'));
    panel.after(section);
    paintPerformanceReview(host,state?.latest);
  }

  function paint() {
    const current = state?.latest;
    notice();
    const telemetry = $('[data-desktop-telemetry-state]');
    if (telemetry) telemetry.textContent = current ? copy('Live local readings','قراءات محلية مباشرة') : unavailable();
    if (route.view !== 'Incident replay') {
      for (const tile of document.querySelectorAll('#content [data-desktop-metric]')) {
        const key = tile.dataset.desktopMetric === 'disk' ? 'storage' : tile.dataset.desktopMetric;
        const readout = tile.querySelector('.value strong');
        if (readout) readout.textContent = metric(current?.[key], '%');
      }
      for (const setGauge of gauges) setGauge(current);
    }
    const sensors = $('#desktop-sensors');
    if (sensors) displaySensors(sensors,current);
    const review=$('#desktop-performance-cards');if(review)paintPerformanceReview(review,current);
    paintRecorder();
    if(route.view==='Overview'){mountOverviewProcesses();paintOverviewProcesses();}
  }

  // The worker samples independently, and the native watchdog probes every five
  // seconds. Do not request snapshots or repaint hidden WebView content.
  const visible = () => !trayHidden && !document.hidden;

  function schedulePoll(delay = 0) {
    clearTimeout(pollTimer);
    if (visible() && !pollInFlight) pollTimer = setTimeout(poll, delay);
  }

  function reconcileVisibility() {
    const nextPaused = !visible();
    if (paused !== nextPaused) {
      paused = nextPaused;
      visibilityEpoch++;
      resetAlertMeasurements();
      if(paused)dismissHealthAlert();
      if (!paused) {
        // A background interruption may have changed recording state.
        // Do not allow start/stop based on a stale snapshot.
        state = null;
        recorderRows = null;
        recorderRefreshAt = 0;
        lastTimestamp = undefined;
        notice();
      }
    }
    document.documentElement.classList.toggle('desktop-paused', paused);
    schedulePoll();
  }

  async function poll() {
    if (!visible() || pollInFlight) return;
    pollInFlight = true;
    const epoch = visibilityEpoch;
    try {
      const snapshot = await request('snapshot');
      if (!visible() || epoch !== visibilityEpoch) return;
      state = snapshot;
      issue = state.error ?? '';
      const next = state.latest?.timestamp;
      if (next !== lastTimestamp) {
        lastTimestamp = next;
        paint();
        evaluateHealth(state.latest,state.recording?.interval_ms??1000);
        document.dispatchEvent(new Event('bba:desktop-telemetry'));
      } else notice();
      if (route.view === 'Recorder') await refreshRecorder();
      if (processView()) await refreshProcesses();
    } catch (error) {
      if (!visible() || epoch !== visibilityEpoch) return;
      // Native watchdog contention does not invalidate a known recording state.
      if (error !== 'collector_busy') {
        state = null;
        resetAlertMeasurements();
        issue = 'collector_unavailable';
        paint();
      }
    } finally {
      pollInFlight = false;
      schedulePoll(epoch !== visibilityEpoch ? 0 : 1000);
    }
  }

  async function openReplay(id, previous = null) {
    if (!id) return;
    const list = $('#desktop-session');
    if (list) list.disabled = true;
    try {
      const page = await request('history',{session:id,before:previous,limit:120});
      session = id;
      replay = series(page.samples);
      replayIntegrity = page.integrity;
      before = page.before;
      document.dispatchEvent(new Event('bba:desktop-replay'));
    } catch (_) {
      replay = [];
      before = null;
      replayIntegrity = 'unavailable';
      issue = 'collector_unavailable';
      document.dispatchEvent(new Event('bba:desktop-replay'));
      notice();
    } finally {
      if (list?.isConnected) list.disabled = false;
    }
  }

  async function loadSessions() {
    try {
      sessions = await request('sessions');
      if (route.view !== 'Incident replay') return;
      if (sessions.length) {
        const selected = sessions.some(item => item.id === session) ? session : sessions[0].id;
        await openReplay(selected);
      } else {
        session = null;
        replay = [];
        before = null;
        replayIntegrity = 'empty';
        document.dispatchEvent(new Event('bba:desktop-replay'));
      }
    } catch (_) {
      issue = 'collector_unavailable';
      notice();
    }
  }

  let exportBusy = false;
  async function exportRecording(id, format, outcome) {
    if (!id || exportBusy) return;
    exportBusy = true;
    const controls = [...document.querySelectorAll('[data-desktop-export]')];
    controls.forEach(control => control.disabled = true);
    outcome.textContent = copy('Exporting retained readings…','جاري تصدير القراءات المحفوظة…');
    try {
      const result = await request('export_' + format,{session:id});
      outcome.textContent = copy('Saved in the local exports folder: ','تم الحفظ في مجلد التصدير المحلي: ') +
        result.filename + ' · ' + result.samples + copy(' samples',' عينة');
      if (result.integrity === 'legacy_unverified') outcome.textContent += copy(' · Legacy, unverified source',' · مصدر قديم غير متحقق منه');
    } catch(error) {
      outcome.textContent = error === 'recording_active' ? copy('Stop recording before exporting.','وقف التسجيل قبل التصدير.') :
        error === 'export_unverified' ? copy('No exportable verified readings, or integrity check failed.','ما فيه قراءات قابلة للتصدير أو فشل التحقق.') :
        copy('Export failed. Check local storage and retry.','فشل التصدير. تحقق من التخزين وحاول مرة ثانية.');
    } finally {
      exportBusy = false;
      controls.forEach(control => control.disabled = false);
    }
  }
  function displayReplay() {
    const host = $('#desktop-replay');
    if (!host) return;
    const select = el('select');
    select.id = 'desktop-session';
    const caption = el('label',copy('Local recording (local time)','التسجيل المحلي (بتوقيت الجهاز)'));
    caption.htmlFor = select.id;
    if (!sessions.length) select.append(el('option',copy('No recordings','ما فيه تسجيلات')));
    for (const item of sessions) {
      const isolate = value => '\u2066' + value + '\u2069';
      const option = el('option',`${isolate(localTime(item.started_at))} · ${sessionStatus(item)} · ${isolate(String(item.samples))} ${copy('samples','عينة')}`);
      option.value = item.id;
      select.append(option);
    }
    select.disabled = !sessions.length;
    if (session) select.value = session;
    select.addEventListener('change',()=>openReplay(Number(select.value)));
    const older = button(copy('Earlier readings','قراءات أقدم'),()=>openReplay(session,before));
    older.disabled = !before;
    const latest = button(copy('Latest readings','آخر القراءات'),()=>openReplay(session));
    latest.disabled = !session;
    const refresh = button(copy('Refresh recordings','حدّث التسجيلات'),loadSessions);
    const gaps = replay.filter(row => row.gap_ms);
    host.replaceChildren(caption,select,older,latest,refresh);
    const selected = sessions.find(item=>item.id===session);
    if (selected) {
      const exportBox = el('div','','desktop-export-box');
      const outcome = el('p');
      outcome.setAttribute('role','status');
      const path = el('code','%LOCALAPPDATA%\\com.bbasaker.desktop\\exports');
      path.dir='ltr';
      exportBox.append(el('p',copy('Export all retained samples from this session. Stop recording first. Exported files are ordinary copies, not independently authenticated evidence.','صدّر كل العينات الباقية من هالجلسة. وقف التسجيل أول. الملفات المصدّرة نسخ عادية وليست أدلة موثّقة بشكل مستقل.')),path);
      for (const format of ['json','csv','pdf']) {
        const control = button(copy('Export ','تصدير ') + format.toUpperCase(),()=>exportRecording(selected.id,format,outcome));
        control.dataset.desktopExport = format;
        control.disabled = exportBusy || !selected.samples;
        exportBox.append(control);
      }
      exportBox.append(outcome);
      host.append(exportBox);
      const details = el('div','','desktop-recording-summary');
      const status = el('strong',sessionStatus(selected));
      status.dataset.warning = String(['interrupted','storage-error'].includes(selected.end_reason));
      details.append(status);
      for (const [label, value] of [
        [copy('Started','البداية'),localTime(selected.started_at)],
        [copy('Duration','المدة'),selected.ended_at ? duration(selected.started_at,selected.ended_at) : '—'],
        [copy('Saved samples','العينات المحفوظة'),String(selected.samples)]
      ]) {
        const row = el('span');
        const amount = el('bdi',value);
        amount.dir='ltr';
        row.append(label+': ',amount);
        details.append(row);
      }
      host.append(details);
    }
    const integrityText = {
      authenticated_rows: copy('Displayed samples authenticated; archive completeness not verified.',
        'تم التحقق من العينات المعروضة؛ اكتمال الأرشيف غير متحقق منه.'),
      legacy_unverified: copy('Legacy recording — authenticity not verified.',
        'تسجيل قديم — أصالة البيانات غير متحقق منها.'),
      mismatch: copy('Evidence integrity failed. Readings on this page are blocked.',
        'فشل التحقق من سلامة الأدلة. تم حجب قراءات هذه الصفحة.'),
      key_unavailable: copy('Evidence key unavailable. Readings blocked.',
        'مفتاح التحقق غير متاح. تم حجب القراءات.'),
      unavailable: copy('Evidence verification unavailable. Reload recordings.',
        'التحقق من الأدلة غير متاح. حدّث التسجيلات.')
    }[replayIntegrity];
    if (integrityText) {
      const note = el('p',integrityText,'notice');
      note.setAttribute('role',replayIntegrity === 'mismatch' ? 'alert' : 'status');
      host.append(note);
    }
    if (gaps.length) {
      const gapDetails = el('ul','','desktop-gap');
      for (const row of gaps) {
        gapDetails.append(el('li',copy('Recorded gap','انقطاع في التسجيل') +
          ` · ${timestamp(row.timestamp)} · ${(row.gap_ms/1000).toFixed(1)} s`));
      }
      host.append(gapDetails);
    }
  }


  // Alert thresholds are review points, not hardware safety limits.
  const alertRules = [
    {key:'cpu', en:'CPU usage', ar:'استخدام المعالج', limit:95, seconds:10, unit:'%', read:s=>s.cpu},
    {key:'ram', en:'RAM usage', ar:'استخدام الرام', limit:90, seconds:10, unit:'%', read:s=>s.ram},
    {key:'gpu', en:'GPU usage', ar:'استخدام كرت الشاشة', limit:95, seconds:15, unit:'%', read:s=>s.gpu},
    {key:'cpuTemp', en:'CPU temperature', ar:'حرارة المعالج', limit:90, seconds:5, unit:'°C', read:s=>s.cpu_detail?.temperature_c},
    {key:'gpuTemp', en:'GPU temperature', ar:'حرارة كرت الشاشة', limit:85, seconds:5, unit:'°C', read:s=>{
      const values=(s.gpus??[]).map(g=>g.temperature_c).filter(Number.isFinite);
      return values.length?Math.max(...values):null;
    }}
  ];
  const alertKey='bba-desktop-alerts-v1';
  const alertPrefs={enabled:true,...Object.fromEntries(alertRules.map(r=>[r.key,true]))};
  try{
    const stored=JSON.parse(localStorage.getItem(alertKey)??'null');
    for(const key of Object.keys(alertPrefs))if(typeof stored?.[key]==='boolean')alertPrefs[key]=stored[key];
  }catch{}
  const alertState=new Map();
  const alertCooldown=120000;
  let alertLastStamp=null;
  let alertToastTimer;
  let alertToast=null;
  let alertDisplayed=[];
  function resetAlertMeasurements(){alertState.clear();alertLastStamp=null;}
  function dismissHealthAlert(){
    clearTimeout(alertToastTimer);
    alertToast?.remove();
    alertToast=null;alertDisplayed=[];
  }
  function alertHeading(rule){return copy(rule.en,rule.ar);}
  function showHealthAlerts(items){
    if(!alertPrefs.enabled||!visible()||!items.length)return;
    const combined=new Map(alertDisplayed.map(item=>[item.rule.key,item]));
    for(const item of items)combined.set(item.rule.key,item);
    const active=[...combined.values()].filter(item=>alertPrefs[item.rule.key]);
    dismissHealthAlert();
    if(!active.length)return;
    alertDisplayed=active;
    const toast=el('aside','','desktop-health-toast');
    toast.setAttribute('role','alert');
    const header=el('div','','desktop-health-head');
    const title=el('strong',copy('BBA · Device alert','BBA · تنبيه الجهاز'));
    const close=button('×',dismissHealthAlert);
    close.setAttribute('aria-label',copy('Dismiss alert','إغلاق التنبيه'));
    header.append(title,close);toast.append(header);
    const list=el('ul');
    for(const {rule,value} of active){
      const row=el('li');
      row.append(el('strong',alertHeading(rule)),el('bdi',metric(value,rule.unit)),el('small',copy(
        'Above '+rule.limit+rule.unit+' for at least '+rule.seconds+' seconds',
        'تجاوز '+rule.limit+rule.unit+' لمدة '+rule.seconds+' ثوانٍ على الأقل')));
      list.append(row);
    }
    toast.append(list,el('p',copy('High readings are not proof of a fault. Review the workload and cooling.','ارتفاع القراءات ما يثبت وجود عطل. راجع الحمل والتبريد.')));
    const actions=el('div','','desktop-health-actions');
    const open=button(copy('Notification settings','إعدادات الإشعارات'),()=>{dismissHealthAlert();$('#sidebar [data-view="Settings"]')?.click();queueMicrotask(()=>$('#desktop-open-notifications')?.click());});
    actions.append(open);toast.append(actions);
    document.body.append(toast);alertToast=toast;
    alertToastTimer=setTimeout(dismissHealthAlert,15000);
  }
  function evaluateHealth(sample,intervalMs=1000){
    if(!sample||!alertPrefs.enabled||!visible())return;
    const stamp=Date.parse(sample.timestamp);
    if(!Number.isFinite(stamp)||stamp===alertLastStamp)return;
    const maxGap=Math.max(3500,intervalMs*2.5);
    if(alertLastStamp!==null&&(stamp<alertLastStamp||stamp-alertLastStamp>maxGap))resetAlertMeasurements();
    alertLastStamp=stamp;
    const hits=[];
    for(const rule of alertRules){
      if(!alertPrefs[rule.key]){alertState.delete(rule.key);continue;}
      const value=rule.read(sample);
      const track=alertState.get(rule.key)??{since:null,lastFire:-Infinity,latched:false};
      if(!Number.isFinite(value)||value<0){track.since=null;alertState.set(rule.key,track);continue;}
      if(value<rule.limit){
        track.since=null;
        if(value<=rule.limit-5)track.latched=false;
      }else{
        if(track.since===null)track.since=stamp;
        if(!track.latched&&stamp-track.since>=rule.seconds*1000&&stamp-track.lastFire>=alertCooldown){
          track.latched=true;track.lastFire=stamp;hits.push({rule,value});
        }
      }
      alertState.set(rule.key,track);
    }
    if(hits.length)showHealthAlerts(hits);
  }
  function notificationSettings(host){
    if(!host)return;
    const panel=el('div','','desktop-notification-settings');
    const back=button(copy('← Back to Settings','الرجوع للإعدادات'),()=>$('#sidebar [data-view="Settings"]')?.click());
    panel.append(back,el('h3',copy('Notification Center','مركز الإشعارات')),
      el('p',copy('Choose which sustained hardware readings can trigger an in-app alert. Settings are saved on this PC.','حدد التنبيهات اللي تبيها عند استمرار ارتفاع القراءات. تُحفظ إعداداتك على هالجهاز.')));
    const status=el('p','','desktop-notification-status');status.setAttribute('role','status');
    const switches=[];
    function add(key,title,description){
      const row=el('label','','desktop-notification-row');
      const text=el('span');text.append(el('strong',title),el('small',description));
      const input=el('input');input.type='checkbox';input.checked=alertPrefs[key];input.setAttribute('role','switch');
      input.addEventListener('change',()=>{
        alertPrefs[key]=input.checked;
        if(key==='enabled')resetAlertMeasurements();else alertState.delete(key);
        if(!alertPrefs.enabled)dismissHealthAlert();
        else if(alertDisplayed.length) {
          const keep=alertDisplayed.filter(item=>alertPrefs[item.rule.key]);
          dismissHealthAlert();if(keep.length)showHealthAlerts(keep);
        }
        try{localStorage.setItem(alertKey,JSON.stringify(alertPrefs));status.textContent=copy('Saved on this PC','تم الحفظ على هالجهاز');}
        catch{status.textContent=copy('Applied for this session only; saving failed.','تم التطبيق للجلسة الحالية فقط؛ تعذر الحفظ.');}
        for(const child of switches)child.disabled=!alertPrefs.enabled;
      });
      if(key!=='enabled'){switches.push(input);input.disabled=!alertPrefs.enabled;}
      row.append(text,input);panel.append(row);
    }
    add('enabled',copy('Enable notifications','تفعيل الإشعارات'),copy('Turn all automatic hardware alerts on or off.','شغّل أو وقف كل تنبيهات العتاد التلقائية.'));
    for(const rule of alertRules)add(rule.key,alertHeading(rule),copy(
      'At or above '+rule.limit+rule.unit+' for '+rule.seconds+' seconds',
      'عند '+rule.limit+rule.unit+' أو أعلى لمدة '+rule.seconds+' ثوانٍ'));
    panel.append(status,el('p',copy('Alerts appear while BBA is visible. Missing sensor readings never trigger alerts. These are review thresholds, not device-specific safety limits.','التنبيهات تظهر إذا كان BBA ظاهر. القراءات المفقودة ما تسبب تنبيه. الحدود للمراجعة وليست حدود أمان خاصة بجهازك.'),'desktop-notification-note'));
    host.append(panel);
  }

  let advancedSensorTimer;
  function mountAdvancedSensors(host){
    const section=el('section','','desktop-advanced-sensors desktop-settings-link');
    const info=el('div');
    info.append(el('strong',copy('Advanced Hardware Sensors','الحساسات المتقدمة للعتاد')),
      el('p',copy('Read CPU temperature and package power through a separate local helper. Windows will ask for administrator approval. The rest of BBA stays unprivileged.','قراءة حرارة المعالج وطاقته من جسر محلي مستقل. ويندوز بيطلب موافقة المسؤول؛ باقي BBA يشتغل بصلاحيات عادية.')));
    const status=el('p');status.setAttribute('role','status');
    const actions=el('div','','desktop-replay-controls');
    const enable=button(copy('Enable advanced sensors','تفعيل الحساسات المتقدمة'),async()=>{
      if(!confirm(copy('Allow the installed CPU sensor helper to request administrator privileges?','توافق على طلب صلاحيات المسؤول لجسر حساسات المعالج المثبت؟')))return;
      enable.disabled=true;
      try{paintStatus(await request('advanced_sensors_enable'));}catch{paintStatus({state:'failed'});}
    });
    const disable=button(copy('Disable','إيقاف'),async()=>{
      try{paintStatus(await request('advanced_sensors_disable'));}catch{paintStatus({state:'failed'});}
    });
    function paintStatus(data){
      if(!section.isConnected)return;
      const labels={
        off:copy('Off','متوقف'),starting:copy('Waiting for Windows approval or sensor readings…','بانتظار موافقة ويندوز أو قراءة الحساسات…'),
        active:copy('Active — hardware readings received','شغال — وصلت قراءات الحساسات'),
        unavailable:copy('Helper connected, sensor reading unavailable','الجسر متصل، لكن القراءة غير متاحة'),
        not_installed:copy('Protected sensor helper is not installed. Use the official installer.','جسر الحساسات المحمي غير مثبت. استخدم المثبت الرسمي.'),
        unprotected:copy('Helper files are not protected. Elevation blocked.','ملفات الجسر غير محمية؛ تم منع رفع الصلاحيات.'),
        denied:copy('Administrator approval declined.','تم رفض صلاحيات المسؤول.'),
        failed:copy('Sensor helper unavailable. Retry if needed.','جسر الحساسات غير متاح؛ جرّب مرة ثانية.')
      };
      status.textContent=labels[data?.state]??labels.failed;
      enable.disabled=['starting','active','unavailable'].includes(data?.state);
      disable.disabled=!['starting','active','unavailable'].includes(data?.state);
    }
    actions.append(enable,disable);section.append(info,status,actions);host.append(section);
    paintStatus({state:'off'});
    clearInterval(advancedSensorTimer);
    const refresh=async()=>{
      if(!section.isConnected){clearInterval(advancedSensorTimer);return;}
      if(!visible())return;
      try{paintStatus(await request('advanced_sensors_status'));}catch{}
    };
    refresh();advancedSensorTimer=setInterval(refresh,2000);
  }

  function settings(host) {
    const configuration = state?.recording;
    const interval = el('input');
    const retention = el('input');
    interval.id = 'desktop-interval';
    retention.id = 'desktop-retention';
    const group = el('div','','desktop-replay-controls');
    function field(input, value, min, max, title) {
      Object.assign(input, {type:'number',min,max,value,step:1});
      const label = el('label',title);
      label.htmlFor = input.id;
      group.append(label,input);
    }
    field(interval,(configuration?.interval_ms ?? 1000)/1000,1,10,copy('Sample interval (seconds)','الفاصل بين القراءات (ثواني)'));
    field(retention,configuration?.retention_hours ?? 2,1,168,copy('Retention (hours)','مدة الاحتفاظ (ساعات)'));
    const outcome = el('span');
    outcome.setAttribute('role','status');
    group.append(button(copy('Save local recording settings','احفظ إعدادات التسجيل المحلي'),async () => {
      if (!interval.reportValidity() || !retention.reportValidity()) return;
      try {
        const config = await request('configure', {interval_ms:Number(interval.value)*1000,retention_hours:Number(retention.value)});
        state = {...state,recording:config};
        outcome.textContent = copy('Saved','تم الحفظ');
      } catch (error) {
        outcome.textContent = error === 'recording_active' ? copy('Stop recording before you change settings.','وقف التسجيل قبل تغيير الإعدادات.')
          : copy('Could not save settings.','ما قدرنا نحفظ الإعدادات.');
      }
    }),outcome);
    const notifications=button(copy('Notification Center →','مركز الإشعارات ←'),()=>{});
    notifications.id='desktop-open-notifications';notifications.dataset.view='Notifications';
    const section=el('div','','desktop-settings-link');section.append(el('strong',copy('Notifications','الإشعارات')),notifications);
    host.append(group,section);
    mountAdvancedSensors(host);
  }

  let groupProcesses=true, overviewProcessSort='cpu', processBusy=false;
  const processView=()=>['Overview','Processes'].includes(route.view);
  function processDisplayRows(rows,grouped){
    const clean=rows.filter(row=>row.pid!==0);
    if(!grouped)return clean.map(row=>({...row,pids:[row.pid],count:1}));
    const groups=new Map();
    for(const row of clean){
      const key=row.name.toLowerCase();
      if(!groups.has(key))groups.set(key,{name:row.name,pid:row.pid,pids:[],count:0,cpu:0,ram_bytes:0,cpuKnown:0,ramKnown:0});
      const group=groups.get(key);
      group.count++;group.pids.push(row.pid);group.pid=Math.min(group.pid,row.pid);
      if(Number.isFinite(row.cpu)){group.cpu+=row.cpu;group.cpuKnown++;}
      if(Number.isFinite(row.ram_bytes)){group.ram_bytes+=row.ram_bytes;group.ramKnown++;}
    }
    return [...groups.values()].map(g=>({...g,cpu:g.cpuKnown?Math.min(100,g.cpu):null,ram_bytes:g.ramKnown?g.ram_bytes:null,
      cpuPartial:g.cpuKnown>0&&g.cpuKnown<g.count,ramPartial:g.ramKnown>0&&g.ramKnown<g.count}));
  }

  function topConsumers(rows, key){
    return processDisplayRows(rows,true)
      .filter(row=>Number.isFinite(row[key])&&row[key]>0)
      .sort((a,b)=>b[key]-a[key]||a.name.localeCompare(b.name)||a.pid-b.pid)
      .slice(0,5);
  }

  function mountOverviewProcesses(){
    const content=$('#content');
    if(!content||$('#desktop-top-consumers'))return;
    // Keep the existing panel heading and navigation arrow.
    const panels=[...content.querySelectorAll('.panel')];
    const panel=panels.find(p=>p.querySelector('table')&&p.querySelector('[data-view="Processes"]'))
      ??panels.find(p=>p.querySelector('table')&&[...p.querySelectorAll('h2,h3,h4')].some(h=>/active processes|العمليات النشطة/i.test(h.textContent)));
    if(!panel)return;
    const table=panel.querySelector('table');
    if(!table)return;
    const host=el('div','','desktop-top-consumers');host.id='desktop-top-consumers';
    const controls=el('div','','desktop-top-consumer-tabs');
    controls.setAttribute('role','group');controls.setAttribute('aria-label',copy('Rank applications by','ترتيب التطبيقات حسب'));
    for(const [key,label] of [['cpu',copy('Top CPU','أعلى CPU')],['ram_bytes',copy('Top RAM','أعلى RAM')]]){
      const tab=button(label,()=>{overviewProcessSort=key;paintOverviewProcesses();});
      tab.dataset.rank=key;controls.append(tab);
    }
    const list=el('div','','desktop-top-consumer-list');list.id='desktop-top-consumer-list';
    const status=el('p','','desktop-process-note');status.id='desktop-top-consumer-status';status.setAttribute('role','status');
    host.append(controls,list,status);
    table.replaceWith(host);
    paintOverviewProcesses();
  }

  function paintOverviewProcesses(){
    const host=$('#desktop-top-consumers');
    if(!host)return;
    for(const tab of host.querySelectorAll('[data-rank]')){
      tab.setAttribute('aria-pressed',String(tab.dataset.rank===overviewProcessSort));
    }
    const list=host.querySelector('#desktop-top-consumer-list'),status=host.querySelector('#desktop-top-consumer-status');
    const data=processData;
    const fresh=data?.timestamp&&Math.abs(Date.now()-Date.parse(data.timestamp))<12000;
    const rows=fresh?topConsumers(data.rows,overviewProcessSort):[];
    const items=rows.map(row=>{
      const item=el('div','','desktop-top-consumer');
      const name=el('bdi',row.name+(row.count>1?' ('+row.count+')':''));
      name.title=row.name;
      const cpu=metric(row.cpu,'%')+(row.cpuPartial?' *':'');
      const ram=Number.isFinite(row.ram_bytes)?(row.ram_bytes/1048576).toFixed(1)+' MiB'+(row.ramPartial?' *':''):'—';
      item.append(name,el('bdi',cpu),el('bdi',ram));
      return item;
    });
    if(items.length){
      const head=el('div','','desktop-top-consumer desktop-top-consumer-head');
      head.append(el('span',copy('Application','التطبيق')),el('span','CPU'),el('span','RAM'));
      list.replaceChildren(head,...items);
    }else list.replaceChildren(el('p',processError?copy('Process readings unavailable','قراءات العمليات غير متاحة'):fresh?copy('No positive readings yet','ما فيه قراءات استهلاك موجبة للحين'):copy('Collecting process readings…','جاري جمع قراءات العمليات…')));
    status.textContent=fresh?copy('Live local · grouped by executable · RAM working set (shared memory may overlap).','قراءات محلية مباشرة · تجميع حسب الملف التنفيذي · الذاكرة المقيمة قد تشمل ذاكرة مشتركة.'):copy('Process names stay on this PC.','أسماء العمليات تبقى على جهازك.');
  }

  function paintProcesses(){
    const host=$('#desktop-processes');
    if(!host)return;
    if(!host.querySelector('tbody')){
      const tools=el('div','','desktop-process-tools');
      const search=el('input');search.type='search';search.placeholder=copy('Search name or PID','ابحث بالاسم أو رقم العملية');search.setAttribute('aria-label',search.placeholder);search.value=processQuery;
      search.addEventListener('input',()=>{processQuery=search.value;paintProcesses();});
      const sort=el('select');sort.setAttribute('aria-label',copy('Sort processes','ترتيب العمليات'));
      for(const [key,text] of [['cpu','CPU'],['ram_bytes','RAM'],['name',copy('Name','الاسم')],['pid','PID']]){
        const option=el('option',text);option.value=key;sort.append(option);
      }
      sort.value=processSort;sort.addEventListener('change',()=>{processSort=sort.value;paintProcesses();});
      const mode=el('select');mode.setAttribute('aria-label',copy('Process display mode','طريقة عرض العمليات'));
      for(const [key,label] of [['grouped',copy('Group by executable','تجميع حسب اسم البرنامج')],['individual',copy('Individual processes','كل عملية لحالها')]]){
        const option=el('option',label);option.value=key;mode.append(option);
      }
      mode.value=groupProcesses?'grouped':'individual';
      mode.addEventListener('change',()=>{groupProcesses=mode.value==='grouped';paintProcesses();});
      tools.append(search,sort,mode);
      const status=el('p','','desktop-process-status');status.id='desktop-process-status';
      const scroller=el('div','','desktop-process-scroll');
      const table=el('table','','desktop-process-table');const head=el('thead'),tr=el('tr');
      for(const label of [copy('Name','الاسم'),'PID','CPU',copy('Working set (MiB)','الذاكرة المقيمة (MiB)')]){const cell=el('th',label);cell.scope='col';tr.append(cell);}
      head.append(tr);table.append(head,el('tbody'));scroller.append(table);
      host.append(tools,status,scroller,el('p',copy('Live local view only. CPU is normalized across logical processors; idle time is excluded. Groups combine executable names, not application trees. Working set includes shared memory, so group sums may double-count it. * = partial reading. Process names are not saved or uploaded.','عرض محلي مباشر. نسبة المعالج محسوبة على إجمالي الأنوية المنطقية بدون وقت الخمول. التجميع حسب اسم الملف التنفيذي، وليس شجرة التطبيق. الذاكرة المقيمة تشمل الذاكرة المشتركة وقد يتكرر حسابها عند التجميع. النجمة تعني قراءة جزئية. أسماء العمليات ما تنحفظ ولا تُرفع.'),'desktop-process-note'));
    }
    const status=$('#desktop-process-status'),body=host.querySelector('tbody');
    const data=processData;
    const query=processQuery.trim().toLowerCase();
    const rows=processDisplayRows(data?.rows??[],groupProcesses).filter(row=>row.name.toLowerCase().includes(query)||row.pids.some(pid=>String(pid).includes(query))).sort((a,b)=>{
      if(processSort==='name')return a.name.localeCompare(b.name)||a.pid-b.pid;
      if(processSort==='pid')return a.pid-b.pid;
      return (b[processSort]??-1)-(a[processSort]??-1)||a.pid-b.pid;
    });
    status.textContent=processError?copy('Process readings unavailable. Retrying…','قراءات العمليات غير متاحة، نحاول مرة ثانية…'):!data?.timestamp?copy('Collecting process readings…','جاري جمع قراءات العمليات…'):copy(`${rows.length} ${groupProcesses?'groups':'rows'} · ${data.rows.length} of ${data.total} readable processes · ${localTime(data.timestamp)}`,`${rows.length} ${groupProcesses?'مجموعة':'صف'} · ${data.rows.length} من ${data.total} عملية قابلة للقراءة · ${localTime(data.timestamp)}`);
    const fragments=rows.map(row=>{
      const tr=el('tr');
      for(const value of [row.name+(groupProcesses&&row.count>1?' ('+row.count+')':''),row.count>1?copy(row.count+' PIDs',row.count+' عمليات'):String(row.pid),metric(row.cpu,'%')+(row.cpuPartial?' *':''),Number.isFinite(row.ram_bytes)?(row.ram_bytes/1048576).toFixed(1)+(row.ramPartial?' *':''):'—']){
        const td=el('td');td.append(el('bdi',value));tr.append(td);
      }
      return tr;
    });
    if(!fragments.length){const tr=el('tr'),td=el('td',data?.timestamp?copy('No matching processes','ما فيه عمليات مطابقة'):copy('Waiting for local readings','بانتظار القراءات المحلية'));td.colSpan=4;tr.append(td);fragments.push(tr);}
    body.replaceChildren(...fragments);
  }

  async function refreshProcesses(){
    if(!visible()||!processView()||processBusy||performance.now()-processAt<2000)return;
    processBusy=true;processAt=performance.now();
    const epoch=visibilityEpoch;
    try{
      const result=await request('processes');
      if(!visible()||!processView()||epoch!==visibilityEpoch)return;
      processData=result;processError=false;
    }catch(error){
      if(error==='collector_busy'||!visible()||!processView()||epoch!==visibilityEpoch)return;
      processData=null;processError=true;
    }finally{processBusy=false;}
    paintProcesses();paintOverviewProcesses();
  }

  function render(detail) {
    const enteringProcesses = !processView() && ['Overview','Processes'].includes(detail.view);
    const enteringReplay = route.view !== 'Incident replay' && detail.view === 'Incident replay';
    const enteringRecorder = route.view !== 'Recorder' && detail.view === 'Recorder';
    route = detail;
    if (!$('#desktop-analysis-status')) {
      for (const role of ['status','alert']) {
        const live = el('div','','desktop-analysis-live');
        live.id = `desktop-analysis-${role}`;
        live.setAttribute('role',role);
        $('#shell').append(live);
      }
    }
    if (analysis) paintAnalysis();
    lastNotice = '';
    gauges = [];
    const bar = $('#product .appbar');
    if (bar && !$('#desktop-controls')) {
      const controls = el('div');
      controls.id = 'desktop-controls';
      const start = button('',toggle);
      start.id = 'desktop-record';
      controls.append(start);
      bar.append(controls);
    }
    const panel = $('#l03-mvp');
    const source = panel?.querySelector('.l03-mvp-source');
    if (source) source.textContent = detail.view === 'Incident replay' ? copy('Local SQLite archive','أرشيف SQLite المحلي')
      : copy('Local Windows telemetry','قراءات Windows المحلية');
    if (panel && ['Overview','Performance'].includes(detail.view)) {
      for (const item of panel.querySelectorAll('p:not(.l03-mvp-source)')) item.remove();
      makeGauges(panel);
      if(detail.view==='Performance')mountPerformanceReview(panel);
    }
    if (detail.view === 'Sensors') {
      const frame = $('#content .fullpanel');
      makeGauges(frame);
      const sensors = el('div');
      sensors.id = 'desktop-sensors';
      frame.append(sensors);
    }
    if (detail.view === 'Incident replay') {
      const group = el('div','','desktop-replay-controls');
      group.id = 'desktop-replay';
      panel.after(group);
      displayReplay();
      if (enteringReplay) loadSessions();
    }
    if(enteringProcesses){processData=null;processAt=-3000;processError=false;}
    if(detail.view==='Overview')mountOverviewProcesses();
    if(detail.view==='Processes')paintProcesses();
    if(enteringProcesses)refreshProcesses();
    if (detail.view === 'Settings') settings($('#content .fullpanel'));
    if (detail.view === 'Notifications') {
      const title=$('#content .dashheader h2');if(title)title.textContent=copy('Notification Center','مركز الإشعارات');
      notificationSettings($('#desktop-notifications'));
    }
    if (enteringRecorder) { recorderRows = null; recorderRefreshAt = 0; }
    paint();
    if (enteringRecorder) refreshRecorder();
  }

  async function cloudAnswer(question, signal) {
    const sample=state?.latest;
    const fresh=sample && Math.abs(Date.now()-Date.parse(sample.timestamp)) <= Math.max(15000,(state?.recording?.interval_ms??1000)*3);
    const reading=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max?v:null;
    const gpus=fresh?(sample.gpus??[]).map(g=>reading(g.temperature_c,130)).filter(v=>v!==null):[];
    const telemetry={
      cpu:reading(fresh?sample.cpu:null,100),ram:reading(fresh?sample.ram:null,100),
      gpu:reading(fresh?sample.gpu:null,100),storage:reading(fresh?sample.storage:null,100),
      cpu_temperature_c:reading(fresh?sample.cpu_detail?.temperature_c:null,130),
      gpu_temperature_c:gpus.length?Math.max(...gpus):null
    };
    return sendDesktopChat(question,telemetry,signal);
  }

  async function sendDesktopChat(question,telemetry,signal){
    const response=await fetch('https://bbasaker.com/api/desktop/chat',{
      method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json'},signal,
      body:JSON.stringify({question,language:document.documentElement.lang==='ar'?'ar':'en',consent:true,telemetry})
    });
    if(!response.ok)throw Error('model_unavailable');
    const data=await response.json();
    if(data.scope==='denied'||typeof data.answer!=='string'||!data.answer.trim()||data.answer.length>3500)throw Error('model_unavailable');
    return data.answer;
  }

  function answer(question) {
    if (/privacy|access|security|خصوص|ملف|صلاح/i.test(question)) {
      return copy('The recorder stores readings on this PC. Connected SAKER sends your question and selected numeric readings only with your explicit consent; local help makes no network request.',
                  'المسجّل يحفظ القراءات على جهازك. الحُرّ المتصل يرسل سؤالك والقراءات الرقمية المحددة فقط بموافقتك؛ المساعدة المحلية ما ترسل طلباً للشبكة.');
    }
    if (!state?.latest) return copy('No local readings are available yet.','ما فيه قراءات محلية متاحة للحين.');
    const s = state.latest;
    return copy('Local reading','قراءة محلية') + ` · ${timestamp(s.timestamp)}\n` +
      keys.map(([key,label])=>`${label}: ${metric(s[key],'%')}`).join(' · ') + '\n' +
      copy('CPU temperature: ','حرارة المعالج: ')+metric(s.cpu_detail?.temperature_c,' °C')+' · '+
      copy('GPU temperature: ','حرارة كرت الشاشة: ')+
      metric((s.gpus??[]).map(g=>g.temperature_c).filter(Number.isFinite).reduce((a,b)=>Math.max(a,b),-Infinity),' °C')+'\n' +
      copy('This reading can help you investigate. It does not establish the cause of an incident.',
        'القراءة تساعدك في المراجعة، والسبب يحتاج أدلة إضافية.');
  }

  document.addEventListener('bba:cockpit-render', ({detail}) => queueMicrotask(()=>render(detail)));
  document.addEventListener('visibilitychange', reconcileVisibility);
  document.addEventListener('bba:desktop-hidden', () => {
    trayHidden = true;
    reconcileVisibility();
  });
  document.addEventListener('bba:desktop-shown', () => {
    trayHidden = false;
    reconcileVisibility();
  });
  // Only remove the native frame once the replacement controls are installed.
  async function mountWindowChrome(){
    const win=window.__TAURI__?.window?.getCurrentWindow?.();
    const nav=$('.sr-header .nav');
    const right=nav?.querySelector('.navright');
    if(!win||!right)return;
    const controls=[];
    const stateLabel=el('span','','bba-window-status');
    stateLabel.dataset.bbaWindowStatus='';
    const version=el('span','v0.1.0','bba-window-version');
    version.dir='ltr';
    const drag=el('div','','bba-window-drag');
    drag.dataset.tauriDragRegion='';
    drag.setAttribute('aria-hidden','true');
    function makeControls(dialog=null){
      const group=el('div','','bba-window-controls');
      group.dir='ltr';
      const dismiss=()=>{
        if(!dialog) return win.close();
        if(!dialog.open) return;
        if(dialog.id==='l03-intro') $('#l03-intro-skip').click();
        else if(dialog.id==='l03-welcome') $('#l03-welcome-enter').click();
        else if(dialog.id==='desktop-entry') $('#desktop-local-enter').click();
      };
      const close=button('×',()=>run(dismiss));
      close.className='bba-window-close';
      // Account entry is a dialog, not an independent OS window.
      if(dialog?.id==='desktop-entry'){
        group.append(close);
        controls.push({close,dialog});
        return group;
      }
      const minimize=button('−',()=>run(()=>win.minimize()));
      const maximize=button('□',()=>run(async()=>{await win.toggleMaximize();await sync();}));
      minimize.className='bba-window-minimize';
      maximize.className='bba-window-maximize';
      group.append(minimize,maximize,close);
      controls.push({minimize,maximize,close,dialog});
      return group;
    }
    function label(node,text){node.setAttribute('aria-label',text);node.title=text;}
    function run(fn){Promise.resolve().then(fn).catch(()=>{const status=$('#bba-window-feedback');if(status)status.textContent=copy('Window action unavailable','تعذر تنفيذ أمر النافذة');});}
    async function sync(){
      let maximized=false;try{maximized=await win.isMaximized();}catch{}
      for(const {minimize,maximize,close,dialog} of controls){
        if(minimize)label(minimize,copy('Minimize','تصغير'));
        if(maximize){
          label(maximize,maximized?copy('Restore window','استعادة حجم النافذة'):copy('Maximize','تكبير'));
          maximize.textContent=maximized?'❐':'□';
        }
        label(close,dialog?.id==='desktop-entry'?copy('Close sign-in and continue locally','إغلاق تسجيل الدخول والمتابعة محلياً'):
          dialog?.id==='l03-intro'?copy('Skip intro','تخطي المقدمة'):
          dialog?.id==='l03-welcome'?copy('Continue to sign-in','المتابعة لتسجيل الدخول'):
          copy('Hide to system tray','إخفاء إلى شريط النظام'));
      }
    }
    right.prepend(version,stateLabel);
    const account=$('#desktop-account-reopen');
    if(account)right.append(account);
    nav.insertBefore(drag,right);
    right.append(makeControls());
    const feedback=el('span','','desktop-analysis-live');feedback.id='bba-window-feedback';feedback.setAttribute('role','status');right.append(feedback);
    // Modal startup screens need their own controls because the top layer
    // makes controls in the normal header inert.
    for(const id of ['l03-intro','l03-welcome','desktop-entry']){
      const dialog=document.getElementById(id);if(!dialog)continue;
      const bar=el('div','','bba-modal-chrome');
      const region=el('div','','bba-window-drag');
      if(id!=='desktop-entry')region.dataset.tauriDragRegion='';
      region.setAttribute('aria-hidden','true');
      bar.append(region,makeControls(dialog));dialog.prepend(bar);
    }
    await sync();
    await win.setDecorations(false);
    document.body.classList.add('bba-custom-chrome');
    notice();
    window.addEventListener('resize',()=>run(sync));
    new MutationObserver(()=>{run(sync);notice();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  function mountAccountEntry(){
    const right=$('.sr-header .navright');
    if(!right||$('#desktop-account-reopen'))return;
    const account=button(copy('Sign in','تسجيل الدخول'),()=>{
      const entry=$('#desktop-entry');
      if(entry&&!entry.open)entry.showModal();
    });
    account.id='desktop-account-reopen';
    account.dataset.en='Sign in';account.dataset.ar='تسجيل الدخول';
    right.append(account);
    new MutationObserver(()=>{account.textContent=copy('Sign in','تسجيل الدخول');}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  document.addEventListener('DOMContentLoaded',()=>{mountAccountEntry();mountWindowChrome().catch(()=>{});},{once:true});
  document.addEventListener('DOMContentLoaded', reconcileVisibility, {once:true});
  document.addEventListener('DOMContentLoaded', async () => {
    const intro=$('#l03-intro'),welcome=$('#l03-welcome'),entry=$('#desktop-entry');
    if(!intro||!welcome||!entry)return;
    let timer;
    const finish=()=>{clearTimeout(timer);if(intro.open)intro.close();if(!welcome.open)welcome.showModal();};
    const enter=()=>{if(welcome.open)welcome.close();if(!entry.open)entry.showModal();};
    $('#l03-intro-skip').addEventListener('click',finish);
    intro.addEventListener('cancel',e=>{e.preventDefault();finish();});
    $('#l03-welcome-enter').addEventListener('click',enter);
    welcome.addEventListener('cancel',e=>{e.preventDefault();enter();});
    $('#l03-welcome-lang').addEventListener('click',()=>{$('#lang').click();$('#l03-welcome-lang').textContent=copy('العربية','English');});
    $('#desktop-local-enter').addEventListener('click',()=>entry.close());
    $('#desktop-web-signin').addEventListener('click',async()=>{
      const status=$('#desktop-entry-status');
      try{await window.__TAURI__.core.invoke('open_bba_account');
        status.textContent=copy('Complete sign-in in your browser. This PC is not linked yet.','كمّل تسجيل الدخول في المتصفح. الجهاز ما ارتبط للحين.');
      }catch{status.textContent=copy('Could not open browser. Visit bbasaker.com manually.','ما قدرنا نفتح المتصفح. افتح bbasaker.com بنفسك.');}
    });
    const theme=document.documentElement.dataset.bbaAccent==='amethyst'?'amethyst':'ocean';
    const images=[...document.querySelectorAll('.l03-intro-brand,.l03-intro-emblem,.l03-welcome-brand')];
    const ready=Promise.allSettled(images.map(async box=>{
      const img=box.querySelector('.bba-logo-'+theme);
      if(img){await img.decode();box.setAttribute('data-brand-ready','');}
    }));
    intro.showModal();
    await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,700))]);
    if(!intro.open)return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();
    else timer=setTimeout(finish,4600);
  },{once:true});
  return Object.freeze({copy, rows, answer, cloudAnswer, showAnalysis});
})();
