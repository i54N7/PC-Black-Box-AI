# BBA V24 — Desktop Foundation

معاينة تطوير لـ Windows x64 مبنية على واجهة BBA المعتمدة في `bfb38cad255248995e704a65101def72ee3a1420`. يستخدم البناء مكوّنات Aero وReplay وSAKER والأصول والخطوط من الواجهة المعتمدة، ويضيف عناصر التحكم بالتسجيل وقراءة الحساسات في نسخة Desktop.

## التشغيل

1. فك ضغط الحزمة كاملة. خلك محافظ على مجلد `engine` بجوار الملف التنفيذي.
2. شغّل `Open BBA.cmd` بحساب Windows عادي. تحتاج Microsoft Edge WebView2 Runtime.
3. في **BBA Personal**، اختر **Start recording** من الشريط العلوي ثم **Stop recording** عند الانتهاء. من مجموعة **Local recording** في الشريط الجانبي افتح **Incident replay** واختر جلسة محلية.
4. افتح **Sensors** من نفس الشريط لمراجعة تفاصيل الحساسات. يرمز `—` إلى قراءة غير متاحة. ظهور بعض القراءات يعتمد على العتاد والتعريفات والصلاحيات.
5. زر إغلاق النافذة يخفيها ويستمر التسجيل في شريط النظام. اختر **Open BBA** من أيقونة BBA للرجوع، أو **Stop recording and quit** لإقفال قاعدة البيانات والخروج.

## تسجيل محلي

- يبدأ الحفظ بإجراء صريح. العرض اللحظي يبدأ من دون حفظ. التسجيل بحد أقصى 16,000 عينة ضمن مدة الاحتفاظ، مع قاعدة SQLite بسقف صفحات 256 MiB ووضع WAL. مدة الاحتفاظ الافتراضية ساعتان. يمكن تعديلها من Settings من ساعة إلى 168 ساعة، والفاصل من 1 إلى 10 ثوانٍ. حد العينات قد يسبق مدة الاحتفاظ.
- البيانات في `%LOCALAPPDATA%\com.bbasaker.desktop\recordings.sqlite3`. تسترجع SQLite المعاملات المكتملة بعد الانقطاع. يوسم التسجيل السابق **Interrupted** ويظل إيقاف التسجيل هو الحالة الأولية بعد تشغيل جديد. يتطلب بدء جلسة ثانية إجراء جديد.
- تُرتّب العينات بمفتاح متزايد وتواريخ UTC. الانقطاع بين عينتين يظهر إذا تجاوز الفرق 1.75 من الفاصل المضبوط. حدود العرض ترشد للمراجعة ولا تثبت سبب حادث. آخر عينة بعد انقطاع الطاقة هي عينة حُفظت قبل الانقطاع.
- يعمل SAKER هنا كمساعدة محلية قائمة على القراءات وتحليل العتبات. **Enterprise** غير متاح في Desktop حتى ربط جلسة حساب وصلاحية وعضوية مؤسسة متحقّق منها على الخادم. Benchmark ومشاركة القراءات وإدارة أجهزة مؤسسات فعلية خارج هذا الإصدار.

## إعادة البناء

يلزم Windows x64 مع WebView2 وMSVC Build Tools وWindows SDK، وRust كما في `rust-toolchain.toml`، و.NET SDK كما في `global.json`، وPython مع pip للبناء. خذ `approved-baseline.zip` من حزمة واجهة BBA المعتمدة. يعيد البناء التحقق من SHA-256 لهذه الأصول ومن أرشيف CPython المضمّن. ثبّت التبعيات باستخدام `Cargo.lock` و`packages.lock.json` وتحقق pip من بصمة psutil.

```powershell
python -B .\desktop\build.py --approved-archive .\approved-baseline.zip --python-embeddable-zip .\python-3.13.12-embed-amd64.zip
```

حزمة [CPython 3.13.12 المضمّنة](https://www.python.org/ftp/python/3.13.12/python-3.13.12-embed-amd64.zip). متطلبات [Tauri على Windows](https://v2.tauri.app/start/prerequisites/).

## الحدود المحلية

- نافذة Tauri تملك أمر IPC واحد محدد العمليات. العمليات والأعداد وحجم الرسائل تُراجع قبل إرسال الطلب للمجمّع. Python وHardwareBridge يتواصلان عبر stdin/stdout مع ملفات تنفيذية بمسارات ثابتة. يسجل SQLite من عملية مستقلة عن WebView2.
- القياس يقتصر على مؤشرات العتاد وحالة الوصلات ومعلومات النظام المذكورة. حالة الشبكة تشير إلى واجهة الشبكة المحلية، وتُجمع معدلات النقل من العدادات. لا تُقرأ حركة الشبكة أو عناوين الشبكة أو بيانات العمليات الشخصية. خدمة الويب والحساب والسحابة خارج اتصالات تطبيق Desktop.
- التطبيق وجسر الحساسات يشتغلان بصلاحيات مستخدم عادي. الحساسات التي تتطلب صلاحية إضافية تبقى غير متاحة. ما فيه مهمة مجدولة أو رفع تلقائي للصلاحيات.

اختيار حساس المعالج مستند إلى [PC Black Box V7.1](https://github.com/i54N7/PC-Black-Box/tree/297487b55ffcb983e809aa426fe6e2a2c7a4f961) وترخيصه ضمن `HardwareBridge/LICENSE-original.txt`. مصدر LibreHardwareMonitor 0.9.6 متاح تحت [MPL-2.0](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/tree/3d331e3370efb858411f19511373eff65a218701).

## Collector recovery — lab follow-up (pending Windows validation)

- A native watchdog probes the private collector stream if the UI has not requested a snapshot recently. Transport timeouts and invalid responses discard the worker and its reply stream, with a five-second relaunch cooldown. Application/storage errors do not trigger relaunch. No mutating request is automatically replayed.
- A replacement worker closes the interrupted session using the existing database recovery rules. Recording remains stopped until explicitly started again. No automatic continuation or claim of continuous coverage. The latest transport/launch fault is recorded in `collector-last-fault.txt` under the local app data directory, without sensor values or raw messages.
- Lab acceptance: start recording, terminate the collector in the VM, observe unavailable state, recover live metrics without restarting the UI, confirm old session is interrupted and its samples remain readable, explicitly start a new session. Repeat hidden in tray, and test storage failure and late responses. Verify no additional listening ports and no repeated child processes. Native build and these tests are required before packaging.
