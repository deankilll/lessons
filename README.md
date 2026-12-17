# lessons
דפי תלמיד מוצפנים לשיעורי גיטרה עם דין קילשטיין.
התוכן בתיקיות data ו-files מוצפן (AES-GCM, מפתח שנגזר מהסיסמה של כל תלמיד).

## הוספת תלמיד (גרסה 2 של קובץ המורה)
`data/teacher.json` בגרסה 2 שומר מפתח ציבורי. כך אפשר להוסיף או לעדכן תלמיד בלי קוד המורה, ורק דף המורה עם הקוד יכול לקרוא את הרשימה.
- קוד לתלמיד חדש: 8 ספרות, `node tools/index-v2.mjs code`
- קובץ תלמיד מוצפן: `node tools/index-v2.mjs student plain.json CODE data/ID.json` (מדפיס את מפתח הנתונים)
- קובץ שיעור: `node tools/index-v2.mjs file in.pdf KEY files/FID.bin`
- רשומה ברשימת המורה: `node tools/index-v2.mjs entry data/teacher.json entry.json`
