# تقرير Phase 0 لـ BBA V24

مرجع التطبيق `7736c862a3acf1af9c338bcfe7162e4d19247a7d`. فرع التطوير `v24-nextgen` وفرع العمل `v24-phase-0-foundation`. قناة المشرف [MOA-5](https://linear.app/moayadalmihmadi/issue/MOA-5/phase-0-tasys-v24-wmrajah-aljahzyh).

## التغييرات

- ثبّتنا عنوان V23.4 الحالي ورجّعنا Open Graph ببيانات BBA ورابط HTTPS رسمي وصورة الطيران الموجودة. اختبار metadata يتحقق من القيم، ويقرأ صورة JPEG من نفس تطبيق WSGI. أضفنا فحصين لحدود الـ origin والجلسة قبل استدعاء AI.
- عدّلنا نصوص السجل والخصوصية في اللغتين. الحفظ المحلي متاح حسب المتصفح، وسجل المحاكاة يبقى بعد إعادة التحميل وتسجيل الخروج إلى أن يُستبدل أو يُمسح. الحفظ السحابي اختيار من المستخدم. وصفنا معالجة السؤال والسياق والقراءات المختارة لدى Groq.
- CI مخصص لـ PRs على `v24-nextgen` ويستخدم `contents: read`، ولا يبقي checkout credentials، وثبتنا SHAs للإجراءات وإصدارات Python وNode المستخدمة فيه. الاختبارات تستخدم mocks وما تثبت حزم الإنتاج أو تستخدم أسراره.
- مقترحات فصل حدود AI وحل OAuth ضمن [المعمارية](ARCHITECTURE.md). التصميم ومعايناته في [UI-UX](UI-UX.md)، والمخاطر والبوابات في [السجل](SECURITY-RISK-REGISTER.md) و[الخريطة](ROADMAP.md).

## الأدلة المنفذة

| الفحص | النتيجة |
|---|---|
| baseline، Python 3.11.9 | 18 ناجح من 19. `test_brand_title` وقف عند العنوان القديم. فحص المصدر أثبت أن `og:image` غائب أيضًا، والاختبار القديم توقف قبل الوصول له. |
| فرع Phase 0، Python 3.11.9 | 21 من 21 ناجحة محليًا، تشمل exact-origin ورفض مسارات AI الخاصة بدون جلسة. |
| Node 24.22.3 | syntax check ناجح لـ `app.js` و`account.js` وسكربت المعاينة وفاحص schema. |
| CI محليًا | YAML صالح. التحقق فحص هدف الـ PR والصلاحية وimmutability للـ SHA وغياب secret inputs. نتيجة runner الفعلية تتابع في الـ Draft PR وMOA-5. |
| مرجع الكتالوج، PGlite 0.6.1، PostgreSQL 19.0 | نجاح إنشاء قاعدة نظيفة بالذاكرة بمرجع Git موثّق. تأكدنا من 6 جداول مع RLS، 18 policy، 28 constraint مُصرح بها في الملف، 7 indexes إضافية، دالتين invoker وtriggerين للتطبيق، وACL للحقول. نجح رفض anon وغياب هوية المستخدم، وعزل حسابين في RPC وقراءات الجداول، save/retry والتراجع التلقائي، حماية الجهاز المرتبط، cascade delete، والحصص التسلسلية. فحص الكتالوج استبعد قيود `NOT NULL` الضمنية من رقم 28 حتى يطابق تعريفات المرجع. |
| تزامن حقيقي، PostgreSQL 17.12 على loopback | نجحت حالتا أجهزة وحوادث عبر اتصالين مستقلين. أثبت الفحص انتظار الاتصال الثاني لقفل advisory داخل `pg_locks` قبل نجاح الأول، ثم رفض الثاني عند الحصة. القيمة النهائية 20 جهازًا و10 حوادث. قاعدة مؤقتة وبيانات اصطناعية. |
| معاينات الواجهة، Playwright 1.62.1 وChromium | 6 حالات ناجحة للصفحة العامة وPersonal على desktop/tablet/mobile. فحص تبديل اللغة والاتجاه وبدء Tab والـ layout وعدم الاتصال بمواقع خارجية. تمت مراجعة صور سطح المكتب والجوال بصريًا. |
| تخزين الواجهة الحالية، Playwright | نجح دخول ضيف وتسجيل حادثة ثم إعادة التحميل وفتح نفس الحادثة من التخزين المحلي. نص السجل مطابق بالعربي والإنجليزي. طلب الحساب كان fixture محلي وما اتصل بخدمة. |

## الأوامر وبيئة الفحص

الأوامر من جذر المستودع إلا أوامر اختبارات التطبيق من داخل `BBA_V25_Deploy`. كان `node` و`git` من runtime سطح المكتب.

```text
git ls-remote --exit-code https://github.com/i54N7/PC-Black-Box-AI.git refs/heads/v24-nextgen
git clone --no-tags --single-branch --branch v24-phase-0-foundation https://github.com/i54N7/PC-Black-Box-AI.git work/checkout
git rev-parse HEAD
python -B -m unittest -v test_public
python -B -m unittest discover -v
node --check web/app.js
node --check web/account.js
node --check docs/v24/previews/preview.js
node --check docs/v24/validate-schema.mjs
git diff --check
node docs/v24/validate-schema.mjs <v23_4_schema_reference.sql> <pglite/dist/index.js>
python -B docs/v24/validate-concurrency.py <v23_4_schema_reference.sql> <postgres-bin>
```

قُرئ [مرجع schema](https://github.com/i54N7/PC-Black-Box-AI/blob/e359ab55629f2546ee111f75612bb06d25da647e/BBA_V25_Deploy/sql/v23_4_schema_reference.sql) من commit المشرف وأُعيد التحقق من Git blob `453335fca0b538631f8d358dab2d5d4005016986` في الفاحصين. رُكّبت أدوار و`auth.uid()` اصطناعية في بيئات الفحص. لم نعد تشغيل `v22_cloud_memory.sql` فوق المرجع.

- جلبنا PGlite 0.6.1 من npm وفحصنا SHA-512. استخدمنا حزمة Zonky PostgreSQL Windows 17.12.0 بعد مطابقة SHA-256 من Maven؛ فحص التزامن بدأ `initdb` و`postgres` محليًا ووقف الخدمة بـ `pg_ctl stop` في نهاية الفحص.
- استخدمنا `python -m pip install --disable-pip-version-check --only-binary=:all: --target work/tools PyYAML==6.0.3` للتحقق من YAML، و`psycopg[binary]==3.3.4` في نفس مجلد أدوات الفحص. لا تدخل هالحزم في بناء التطبيق أو CI. أمر التزامن في هالبيئة استدعى الملف عن طريق `runpy` بعد إضافة `work/tools` إلى `sys.path`.
- شغّلنا `playwright install chromium --only-shell` داخل مجلد العمل بعد ما تعذر تشغيل Edge Headless. تولدت المعاينات بأداة Playwright مؤقتة `work/verify-previews.cjs`. شغّلنا اختبار التخزين عبر `node work/verify-storage.cjs <playwright> work/checkout` بعد تصحيح محدد زر الضيف في سكربت الاختبار. ملفات الصور للتسليم خارج مستودع الإنتاج.

## متطلبات إعادة إنتاج البناء

حاليًا `requirements.txt` يحدد مجالات لـ Groq وGunicorn. قبل اعتماد إصدار التشغيل اختر Python patch مدعومًا وثبته مع target OS ومعمارية التشغيل. ولّد lock بمخرجات محددة للـ direct وtransitive dependencies مع hashes. ثبّت في CI المعزول بـ `pip install --require-hashes` وشغّل `pip check` وSCA ومجموعة الاختبارات. أعد بناء الصورة أو الخدمة في بيئة نظيفة وتحقق من النسخ الفعلية وentrypoint. وثّق سياسة تحديثات security patches وإعادة الاختبار. لا يُستخدم تثبيت CI الحالي كدليل لنسخة Python أو الحزم في الإنتاج.

## ما يحتاج موافقة أو فحص لاحق

- اختبار Supabase/PostgREST الحقيقي في staging، وسلسلة migration معتمدة مع اختبار upgrade وrollback. الفاحصان المحليان يقيسان PostgreSQL، وAuth فيها fixture مستقل.
- إحضار نص تحذير `rls_auto_enable` وmetadata منقحة تشمل owner وsearch path وACL والـ event trigger. تأكيد حالة leaked-password protection وخطة Supabase بدون أسرار. [تفاصيل المخاطر](SECURITY-RISK-REGISTER.md)
- تشغيل Google وSMTP وGroq وإجبار حدود التكلفة من خلال بيئة مصرح بها. نحتاج أرقام ميزانية معتمدة وقرارًا على تصميم OAuth وخطة الفروع قبل التنفيذ.
- اعتماد التصاميم ومراجعة نتائج Draft PR. Phase 0 يوقف عند العرض للمشرف. الدمج والنشر يحتاجان موافقة منفصلة.
