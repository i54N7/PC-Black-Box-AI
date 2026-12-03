# تصحيحات مراجعة Phase 0

التصحيحات على نفس [Draft PR #1](https://github.com/i54N7/PC-Black-Box-AI/pull/1) ضمن توجيهات [MOA-5](https://linear.app/moayadalmihmadi/issue/MOA-5/phase-0-tasys-v24-wmrajah-aljahzyh). التقرير الأصلي يصف تشغيلات النسخة `5e4bbaa`.

## أدلة التصحيح

- **23 اختبار Python نجحت محليًا.** اختبرنا المسارات الفعلية باستخدام mock مباشر لـ `agent.answer` و`incident_answer`. غياب cookie، رفض المصادقة، انتهاء Access وRefresh، وتعطل مزود الجلسة ما وصلت إلى أي مسار تحليل وما استهلكت حصة. فشل مزود AI بعد جلسة سليمة أرجع 503 وسجّل الطلب في الحصة حسب السلوك الحالي. شملت الاختبارات عنوانَي BBA وبيئة fixture وتطابق host/origin. ما تغير منطق الخادم.
- **7 حالات Playwright نجحت محليًا.** ست للمعاينة على desktop/tablet/mobile بالعربي والإنجليزي، وحالة للتخزين في التطبيق الحقيقي مع حساب ضيف ومحاكاة لطلب الحساب. تأكدنا أن مسح القراءات يبقي الحوادث وأن مسح الحوادث يبقي القراءات. فصلنا في النص بين تشخيص قواعد المتصفح وSAKER المتصل، ووضّحنا الحصص والاستبدال وإعادة التحميل وتفضيلات الحساب.
- **فاحص PostgreSQL المعزول نجح.** أضفنا فحص رفض كتابة صف لمستخدم آخر وفحص أن RLS يخفي تقرير الحساب الآخر من عملية حذف. راجعنا ACL للكتابة على الأرشيف من الكتالوج. المنح الحالية قائمة للعميل الموثق، لذلك invariant الأرشيف عبر RPC ما زال مخاطرة مفتوحة. نتيجة فحص الملكية ما تثبت سلامة invariant للحساب المالك أو مرور PostgREST. مقترح حدود الكتابة في [المعمارية](ARCHITECTURE.md#قرار-مطلوب-لكتابة-الأرشيف).
- حدّثنا [سجل مخاطر Supabase](SECURITY-RISK-REGISTER.md) بمعلومات الكتالوج المقدمة من المشرف. ثبّتنا الفرق بين تحذير grants وبين قابلية استدعاء `event_trigger` من PostgREST، وخيار سحب المنح واختبار الـ trigger في staging فقط. التصميم يقترح `local_only` بميزانية مزوّد صفر وسلوك fail-closed. الموازنات المدفوعة تحتاج موافقة.

## إعادة إنتاج الفحوص

أوامر الأمثلة من جذر المستودع في bash. Python `3.11.9` وNode `24.22.3` نفس نسخ CI. تثبيت الأدوات في مجلد مؤقت، وما يحتاج أسرار.

```bash
python -B -m unittest discover -s BBA_V25_Deploy -v
node --check BBA_V25_Deploy/web/app.js
node --check BBA_V25_Deploy/web/account.js

bba_checks="$(mktemp -d)"
npm install --prefix "$bba_checks" --no-audit --no-fund --ignore-scripts --no-package-lock playwright@1.62.1 @electric-sql/pglite@0.6.1
export PLAYWRIGHT_BROWSERS_PATH="$bba_checks/chromium"
engine="$bba_checks/node_modules/playwright"
node "$engine/cli.js" install chromium --only-shell
node docs/v24/checks/verify-previews.cjs "$engine"
node docs/v24/checks/verify-storage.cjs "$engine"

schema="$bba_checks/v23_4_schema_reference.sql"
curl --fail --silent --show-error --location --max-time 30 \
  https://raw.githubusercontent.com/i54N7/PC-Black-Box-AI/e359ab55629f2546ee111f75612bb06d25da647e/BBA_V25_Deploy/sql/v23_4_schema_reference.sql \
  --output "$schema"
git hash-object "$schema"
node docs/v24/validate-schema.mjs "$schema" "$bba_checks/node_modules/@electric-sql/pglite/dist/index.js"
```

الـ Git blob المطلوب `453335fca0b538631f8d358dab2d5d4005016986`. الفاحص يرفض أي ملف مختلف. يشغّل schema النهائية في fixture نظيف مرة واحدة. لا يعيد تطبيق `v22_cloud_memory.sql`. يمكن تمرير مجلد كوسيط ثالث لـ `verify-previews.cjs` لو تبي حفظ صور desktop والجوال.

## حدود CI وstaging

- `offline-checks` لا يزال يغطي Python وJavaScript. أضفنا `browser-fixtures` و`database-fixture` كوظيفتين منفصلتين على PRs إلى `v24-nextgen`. الأولى تحتاج تنزيل Playwright ومتصفح Chromium واعتماديات Linux. الثانية تحتاج حزمة PGlite ومرجع GitHub العام المثبت. لا تتصلان بـ Supabase أو Render أو Groq، وما ترفعان صورًا أو سجلات مستخدمين.
- في أول تشغيل Actions للتصحيحات نجح فحصا التطبيق والمتصفح، وتوقف فحص قاعدة البيانات عند `curl: (3)` قبل تشغيل SQL بسبب وسيط إضافي في سطر التنزيل. فصلنا عنوان المرجع في متغير ثابت وصححنا الاستدعاء؛ نتيجة التشغيل اللاحق مرتبطة بالـ commit في MOA-5.
- فحص الاتصالين في PostgreSQL 17.12 يبقى محليًا عبر `validate-concurrency.py`. تشغيل PGlite يختبر قاعدة معزولة وعدّ الحصص بشكل تسلسلي. نتائج CI لهذا التعديل تُسجل في نفس PR وMOA-5 بعد اكتمالها.
- بوابة staging مفتوحة لاختبار PostgREST وAuth وترحيل ترقية وتراجع وأثر سحب منح `rls_auto_enable`. ما تغيرت schema الحية أو Supabase Auth أو إعدادات الفوترة أو النشر.
