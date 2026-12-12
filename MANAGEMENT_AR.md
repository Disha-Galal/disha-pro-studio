# صيانة Disha Pro Studio

مصدر GitHub: https://github.com/Disha-Galal/disha-pro-studio

مسار الإنتاج: Cloudflare Worker مستقل مبني بـVinext/Vite و`@cloudflare/vite-plugin`، من dist/server مع أصول dist/client. لا يعتمد النشر على ChatGPT Sites أو معرّف المشروع القديم؛ يظل التاريخ محفوظًا في Git. تحقق CI من التغييرات، والنشر يتم يدويًا من `main` عبر Workflow محمي ببيئة `cloudflare-production`. يلزم من المالك إنشاء Cloudflare API Token محدود الصلاحيات وتخزينه كـGitHub Environment Secret، مع إضافة `CLOUDFLARE_ACCOUNT_ID` إلى البيئة. لا ترفع أسرارًا أو node_modules أو مخازن التشغيل المحلية.

لا تضف رابط الإنتاج إلى Homepage أو Disha Labs قبل نجاح النشر واختبار الرابط العام دون تسجيل دخول. رابط الإنتاج الحالي: بانتظار تفويض حساب Cloudflare والنشر الأول.

حدّث أصول PDF عند تحديث pdfjs-dist من الإصدار نفسه مع تراخيصها. أصول OCR موثقة بـpublic/ocr/PROVENANCE.json. حافظ على توافق DPRO1/TPPF1 وschema1 للجلسات. راجع قرارات التبعيات والتنبيهات المتبقية عند كل ترقية.

للرجوع اتبع ROLLBACK_PLAN.md. لا تستخدم force push أو reset لإزالة عمل أحدث.
