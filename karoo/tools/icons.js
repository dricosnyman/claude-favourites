#!/usr/bin/env node
// Renders the app icons (icon-192.png, icon-512.png) from the game's own pixel art.
// node karoo/tools/icons.js [built.html]   (default: karoo/index.html)
const path = require('path'), fs = require('fs');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
const root = path.join(__dirname, '..'), html = path.resolve(process.argv[2] || path.join(root, 'index.html'));
(async () => {
  const b = await pw.chromium.launch(); const p = await b.newPage();
  await p.addInitScript(() => { window.KN_TEST = { autopick: true }; });
  await p.goto('file://' + html); await p.waitForFunction(() => window.KN_READY);
  for (const size of [512, 192]) {
    const data = await p.evaluate(size => {
      const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      // night sky bands
      const bands = ['#0b0716', '#120a26', '#1a1034', '#251442', '#34184c', '#4a1d50'];
      x.fillStyle = '#4a1d50'; x.fillRect(0, 0, N, N);
      bands.forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * 13, N, 14); });
      // stars
      let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 40; i++) { x.fillStyle = r() < 0.2 ? '#ffe9a8' : '#cfd6ff'; x.fillRect((r() * N) | 0, (r() * 70) | 0, 1, 1); }
      // moon with halo
      x.fillStyle = 'rgba(255,230,170,.10)'; x.beginPath(); x.arc(88, 36, 22, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,230,170,.16)'; x.beginPath(); x.arc(88, 36, 16, 0, 7); x.fill();
      x.fillStyle = '#fff2cf'; x.beginPath(); x.arc(88, 36, 11, 0, 7); x.fill();
      x.fillStyle = '#e9d6a6'; x.fillRect(84, 33, 3, 2); x.fillRect(90, 39, 2, 2);
      // koppie hills
      x.fillStyle = '#21122f'; x.beginPath(); x.moveTo(0, 92); x.lineTo(18, 78); x.lineTo(30, 76); x.lineTo(44, 86); x.lineTo(70, 84); x.lineTo(84, 74); x.lineTo(98, 73); x.lineTo(112, 84); x.lineTo(128, 82); x.lineTo(128, 128); x.lineTo(0, 128); x.fill();
      x.fillStyle = '#170c22'; x.fillRect(0, 96, N, 32);
      // windpump and hero from the game's own sprites
      const wp = Art.get('prop_windpump', 1); x.globalAlpha = 0.9; x.drawImage(wp, 14, 96 - wp.height * 1.5, wp.width * 1.5, wp.height * 1.5); x.globalAlpha = 1;
      const h = Art.get('hero_riaan', 0), k = 4; const hx = 64 - h.width * k / 2, hy = 104 - h.height * k;
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(64, 104, h.width * k * 0.4, 4, 0, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,200,120,.12)'; x.beginPath(); x.arc(64, 88, 30, 0, 7); x.fill();
      x.drawImage(h, hx, hy, h.width * k, h.height * k);
      const o = document.createElement('canvas'); o.width = o.height = size; const ox = o.getContext('2d'); ox.imageSmoothingEnabled = false; ox.drawImage(c, 0, 0, size, size);
      return o.toDataURL('image/png');
    }, size);
    fs.writeFileSync(path.join(root, 'icon-' + size + '.png'), Buffer.from(data.split(',')[1], 'base64'));
  }
  await b.close(); console.log('wrote icon-192.png and icon-512.png');
})();
