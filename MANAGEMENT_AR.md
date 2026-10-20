# صيانة Disha Pro Studio

مصدر GitHub: https://github.com/Disha-Galal/disha-pro-studio

مسار الإنتاج: Sites/Vinext Worker من dist/server مع أصول dist/client، ومعرّف الموقع الثابت في .openai/hosting.json. CI verify-only. اختبر pnpm check وpnpm test:browser وpnpm build قبل نشر نسخة جديدة. لا ترفع أسرارًا أو node_modules أو مخازن التشغيل المحلية.

حدّث أصول PDF عند تحديث pdfjs-dist من الإصدار نفسه مع تراخيصها. أصول OCR موثقة بـpublic/ocr/PROVENANCE.json. حافظ على توافق DPRO1/TPPF1 وschema1 للجلسات. راجع قرارات التبعيات والتنبيهات المتبقية عند كل ترقية.

للرجوع اتبع ROLLBACK_PLAN.md. لا تستخدم force push أو reset لإزالة عمل أحدث.
