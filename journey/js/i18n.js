// This project is English only. The engine was written bilingual, so these stubs keep its call sites working.
export const lang = { code: 'en', rtl: false };
export const setLang = () => { };
export const place = (id, name) => name;
export const missing = new Set();
export const tr = (s, ...a) => { let t = String(s).split('|')[0]; a.forEach((v, i) => { t = t.replaceAll(`{${i}}`, v); }); return t; };
