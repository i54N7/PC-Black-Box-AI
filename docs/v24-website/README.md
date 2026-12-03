# BBA V24 | Website First

معاينة تصميم معزولة للمراجعة في `MOA-5`. الصفحات تستخدم HTML وCSS وJavaScript وفيها عينات اصطناعية محلية فقط. نسخة Windows في Landing B تصوّر بصري. العرض التفاعلي الموجود هنا هو إعادة حادثة اصطناعية وفحص سجلات اصطناعية للقراءة داخل الـEnterprise. قدرات Process Intelligence وSmart Device Assessment وBenchmark موضّحة كخصائص ضمن الخطة. رد SAKER مثال ثابت على عرض الدليل.

## التشغيل

بعد فك الحزمة، افتح `docs/v24-website/index.html` لعرض Landing B أو `docs/v24-website/enterprise.html` لعرض لوحة Enterprise. خلّ مجلدي `docs` و`BBA_V25_Deploy` بجانب بعض عشان تشتغل أصول الهوية المحلية. المعاينة ما تحتاج بيانات اعتماد أو اتصال بخدمة خارجية. المسار البديل من جذر المجلد هو `python -m http.server 4174 --bind 127.0.0.1` ثم `http://127.0.0.1:4174/docs/v24-website/`.

- `?lang=ar` يختار العربية وRTL، و`?lang=en` يختار الإنجليزية وLTR.
- `?theme=light` يختار الواجهة الفاتحة. الافتتاحية تحافظ على خلفيتها الداكنة في الوضعين.
- زر وضع القياس يختبر إيقاف المؤثرات. ما يشغّل حمل Benchmark أو يحسب نتيجة.

## عينات واجهات المنتج

`workspace.html` يعرض Dashboard، و`?view=performance` يعرض Performance Analysis، و`?view=windows` يعرض تصور Windows App. لوحة Enterprise لها مسار مستقل. تصاميم العينات تستخدم مكوّنات مشتركة للـnavigation والحدود والحالات والجداول والرسوم. أخضر للقراءات الأساسية، أزرق للسلسلة الثانية، بنفسجي لوقت الإطار ومساحة Enterprise، وكهرماني لمؤشرات المتابعة. الرسم يستخدم Canvas ويعرض وسيلة إيضاح ووصفًا وتسميات للأرقام. الإحصاءات في Performance محسوبة من عينات محلية ثابتة.

لوحة الجهاز فيها حالات `Loading / Empty / Error` قابلة للمعاينة والرجوع منها. تبويبات التحليل تدعم مفاتيح الأسهم وHome وEnd. تبويب Benchmark يشرح مسار تجربة مخططًا له، وتصور Windows يبدّل بين تسجيلات محلية اصطناعية داخل المعاينة.

## الخلفية والمؤثرات

`aircraft-scene.js` يحدد واجهة `AircraftScene` بصورة مستقلة. العرض الحالي يستخدم خلفية `night-flight.jpg` الأصلية للمشروع. لاحقًا يقدر منفّذ WebGL معتمد يوصل renderer داخل جذر المشهد عبر `attachRenderer(adapter)` بواجهات `setActive(boolean)` و`setProgress(0..1)` و`dispose()`. العرض الحالي يعمل بالخلفية حتى عند غياب أي renderer. شعار SAKER المعتمد `saker-official.jpg` من المستودع. نماذج الطائرة ومصادرها الخاصة تبقى خارج حزمة الموقع.

المؤثرات تُحدّث عند حدوث scroll أو resize. `prefers-reduced-motion` وزر الإيقاف وإخفاء الصفحة وحدث `bba:benchmark-state` (مع `detail.active` من نوع boolean) توقف الحركة. الصفحة ما تشغّل حلقة رندر مستمرة.

## التحقق

```text
node docs/v24-website/verify.cjs <path-to-playwright> <output-folder>
```

`BBA_CHROMIUM` يحدد Chromium موجودًا محليًا عند الحاجة. `BBA_RECORD=1` يشغّل تسجيل WebM بعد الاختبارات وقياس frame times، ويحتاج FFmpeg الخاص بـPlaywright. شغّل تحويل الفيديو إلى MP4 بشكل مستقل. الفاحص يستخدم origin اصطناعي داخل Chromium، ويمنع الاتصالات الخارجية. لقطات `390px` تستخدم محاكاة viewport جوال داخل Windows. الاختبارات محلية وتشمل التبديل بين اللغتين والثيمين وبيانات الحادثة وفلاتر الـEnterprise ومستوى reduced motion. `metrics.json` في حزمة المراجعة يسجل بيئة الاختبار والقياسات.

`BBA_PRODUCT=1` يضيف فحص عينات المنتج ولقطات بدقة مضاعفة. `BBA_RECORD_PRODUCT=1` يسجل فيديو التنقل من Dashboard إلى Performance وWindows وEnterprise.

المراجعة المطلوبة من المؤسس والمشرف تخص واجهة العرض. التطبيق الأصلي وخدمات المؤسسة والقياسات الفعلية لها مراحل اعتماد مستقلة.
