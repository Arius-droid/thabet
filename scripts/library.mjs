#!/usr/bin/env node
// أدوات المكتبة الموحّدة: seal (تثبيت البصمات) · index (توليد الواجهة و llms.txt) · add (التقاط خلال 45 ثانية)
// node scripts/library.mjs <seal|index|add> [خيارات]
// المنطق مقسّم إلى وحدات scripts/lib/ (حد حجم الرفع) — السلوك مطابق للنسخة الأحادية
import { seal } from './lib/library-seal.mjs';
import { add } from './lib/library-add.mjs';
import { index } from './lib/library-index.mjs';

const cmd = process.argv[2];
if (cmd === 'seal') seal();
else if (cmd === 'add') add();
else if (cmd === 'index') index();
else console.log(`node scripts/library.mjs <seal|add|index>\n  seal   تثبيت بصمات كل ملف (منع التعديل الصامت)\n  add    التقاط أصل جديد خلال ثوانٍ (--file ملف --type prompt|component)\n  index  توليد site/index.html و llms.txt و INDEX.md`);
