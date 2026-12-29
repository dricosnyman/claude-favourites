#!/usr/bin/env node
// Builds Mistlecroft into dist/ (index.html + vendor/supabase.js), ready for static hosting.
//   node mistlecroft/tools/build.js [--out dir] [--art dir]   (--art copies painted art into dist/art for local runs)
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), src = path.join(root, 'src');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const out = path.resolve(opt('--out') || path.join(root, 'dist'));
const files = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort();
let ok = true;
for (const f of files) { try { new vm.Script(fs.readFileSync(path.join(src, f), 'utf8'), { filename: f }); } catch (e) { ok = false; console.error('SYNTAX ERROR in ' + f + ': ' + e.message); } }
const js = files.map(f => '/* ===== ' + f + ' ===== */\n' + fs.readFileSync(path.join(src, f), 'utf8')).join('\n;\n');
try { new vm.Script(js, { filename: 'combined.js' }); } catch (e) { ok = false; console.error('COMBINED SCRIPT ERROR: ' + e.message); }
if (js.includes('</script')) { ok = false; console.error('A source file contains "</script" — escape it.'); }
let shell = fs.readFileSync(path.join(src, 'shell.html'), 'utf8');
// src/*.css is added to the end of the shell's <style>, in filename order
const css = fs.readdirSync(src).filter(f => f.endsWith('.css')).sort().map(f => '/* ===== ' + f + ' ===== */\n' + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
if (css) { const i = shell.lastIndexOf('</style>'); if (i < 0 || css.includes('</')) { ok = false; console.error('Cannot add src/*.css: no </style> in shell.html, or a "</" in the CSS'); } else shell = shell.slice(0, i) + css + '\n' + shell.slice(i); }
const html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#0b0a14">\n' +
  '<title>Mistlecroft</title>\n<meta name="description" content="A magic-school party game for one unforgettable evening.">\n</head>\n<body>\n' +
  shell + '\n<script src="vendor/supabase.js"></script>\n<script>\n' + js + '\n</script>\n</body>\n</html>\n';
fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.copyFileSync(path.join(root, 'vendor', 'supabase.js'), path.join(out, 'vendor', 'supabase.js'));
const art = opt('--art'); if (art) fs.cpSync(path.resolve(art), path.join(out, 'art'), { recursive: true });
console.log((ok ? 'built ' : 'built WITH ERRORS ') + out + '/index.html (' + (html.length / 1024).toFixed(0) + ' KB, ' + files.length + ' scripts)');
process.exit(ok ? 0 : 1);
