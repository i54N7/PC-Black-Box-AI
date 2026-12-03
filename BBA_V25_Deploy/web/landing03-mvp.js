/* Read-only review of demo readings or a file the signed-in user opens. */
const BbaLandingMvp = (() => {
  'use strict';

  const checks = [['cpu', 'CPU', 80, '%'], ['gpu', 'GPU', 90, '%'],
    ['ram', 'RAM', 90, '%'], ['cpuTempC', 'CPU °C', 90, '°C']];
  const stages = ['Overview', 'Performance', 'Incident replay', 'SAKER AI'];

  function addTemperature(input, row) {
    if (input.cpuTempC == null) return;
    if (!Number.isFinite(input.cpuTempC) || input.cpuTempC < -50 || input.cpuTempC > 130) {
      throw new Error('Invalid cpuTempC');
    }
    row.cpuTempC = input.cpuTempC;
  }

  function findEvents(rows) {
    return checks.flatMap(([key, label, limit, unit]) => rows.flatMap((row, i) => {
      if (!(row[key] >= limit) || rows[i-1]?.[key] >= limit) return [];
      return [{ timestamp: row.timestamp, value: row[key], label, limit, unit }];
    })).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function exportFile(rows) {
    const file = new Blob([JSON.stringify({ readings: rows }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = element('a');
    link.href = url;
    link.download = 'bba-recorded-readings.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render({ lang, mode, view, workspace, rows, demo, imported, signedIn }) {
    if (!workspace || mode !== 'personal' || !stages.includes(view)) return;
    const t = (ar, en) => lang === 'ar' ? ar : en;
    const content = document.getElementById('content');
    const title = [t('الرئيسية', 'Home'), t('القراءات', 'Readings'), t('سجل الأعطال', 'Incident log'), 'SAKER AI'];
    const nav = element('nav', '', 'l03-mvp-nav');
    nav.setAttribute('aria-label', t('رحلة المنتج', 'Product journey'));
    stages.forEach((stage, i) => {
      const button = element('button', title[i], 'outline');
      button.type = 'button';
      button.dataset.view = stage;
      button.dataset.journey = stage;
      if (view === stage) button.setAttribute('aria-current', 'step');
      nav.append(button);
    });
    content.firstElementChild.after(nav);

    const panel = element('section', '', 'panel l03-mvp-panel');
    panel.id = 'l03-mvp';
    const heading = element('h3', title[stages.indexOf(view)]);
    heading.id = 'l03-mvp-title';
    panel.setAttribute('aria-labelledby', heading.id);
    const source = demo ? t('عينة توضيحية ثابتة', 'Fixed demo sample') : imported
      ? t('قراءات مسجلة من ملف محلي', 'Recorded readings from a local file')
      : t('ما فيه مصدر قراءات', 'No readings source');
    panel.append(heading, element('p', source, 'l03-mvp-source'));
    nav.after(panel);

    const latest = rows.at(-1);
    const formatTime = (value) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-GB', {
      dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC',
    }).format(new Date(value)) + ' UTC';
    if (view === 'Overview' || view === 'Performance') {
      panel.append(element('p', t('وحدة التسجيل الخارجية غير متصلة.', 'External recorder disconnected.')));
      if (view === 'Overview') return;
      const temp = latest?.cpuTempC;
      panel.append(element('p', t('حرارة المعالج', 'CPU temperature') + ' · ' +
        (Number.isFinite(temp) ? `${temp} °C` : t('غير متاحة', 'Unavailable'))));
      if (latest) panel.append(element('p', t('آخر قراءة مسجلة', 'Last recorded reading') + ' · ' + formatTime(latest.timestamp)));
      if (signedIn && imported && rows.length) {
        const save = element('button', t('احفظ نسخة JSON محلية', 'Save local JSON copy'), 'outline');
        save.type = 'button';
        save.id = 'l03-save-readings';
        save.addEventListener('click', () => exportFile(rows));
        panel.append(save, element('p', t('تقدر ترجع تفتحها من زر استيراد سجل.', 'Reopen it from Import log.')));
      }
      return;
    }

    const events = findEvents(rows);
    if (!events.length) {
      panel.append(element('p', rows.length ? t('ما فيه تجاوز للحدود في القراءات المتاحة.', 'No thresholds crossed in the available readings.')
        : t('التحليل يحتاج قراءات مسجلة. تقدر تستورد ملف من جهازك.', 'Import recorded readings to review the evidence.')));
      return;
    }
    panel.append(element('p', t('تنبيهات قواعد العرض. حدود الاستخدام والحرارة مؤشرات للمراجعة فقط.',
      'Review alerts from fixed thresholds. Utilization and temperature limits indicate where to investigate.')));
    const list = element('ol', '', 'l03-event-list');
    events.slice(-8).reverse().forEach((event) => {
      list.append(element('li', `${formatTime(event.timestamp)} · ${event.label} ${event.value}${event.unit} / ${t('حد المراجعة', 'Review threshold')} ${event.limit}${event.unit}`));
    });
    panel.append(list);
    if (view === 'SAKER AI') {
      panel.append(element('p', t('هذا ملخص قواعد محلي. خدمة SAKER AI غير متصلة والسبب غير محدد.',
        'This is a local rules summary. The SAKER AI service is disconnected and the cause is undetermined.')));
      panel.append(element('p', t('قارن وقت التنبيه بالقراءات القريبة وسجل الجهاز قبل تحديد السبب.',
        'Compare the alert time with adjacent readings and the device log before attributing a cause.')));
    }
  }

  return { render, addTemperature };
})();
