import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../resources/tray');

// Marks sit inside the 96-unit canvas, so the menu bar item keeps its width
// whether they show or not: the dot in the empty upper right corner, the
// warning sign over the arc's lower right, with the arc cut away around it.
const DOT = '<circle cx="84" cy="12" r="11" fill="COLOR"/>';
const TRIANGLE = 'M75 57 L95 93 L55 93 Z';
const BANG =
  '<rect x="72.5" y="68" width="5" height="15" rx="2.5" fill="COLOR"/><circle cx="75" cy="88" r="2.8" fill="COLOR"/>';

const inner = (file) => {
  const svg = readFileSync(join(DIR, file), 'utf8');
  return svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'));
};

/** `bang` null cuts the exclamation mark out (a template image is one colour). */
function svg(glyph, { dot, warn }, { mark, sign, bang }) {
  const defs = warn
    ? `<defs><mask id="gap" maskUnits="userSpaceOnUse" x="0" y="0" width="96" height="96"><rect width="96" height="96" fill="#fff"/><path d="${TRIANGLE}" fill="#000" stroke="#000" stroke-width="14" stroke-linejoin="round"/></mask>` +
      `<mask id="bang" maskUnits="userSpaceOnUse" x="0" y="0" width="96" height="96"><rect width="96" height="96" fill="#fff"/>${BANG.replaceAll('COLOR', '#000')}</mask></defs>`
    : '';
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">',
    defs,
    warn ? `<g mask="url(#gap)">${glyph}</g>` : glyph,
    dot ? DOT.replace('COLOR', mark) : '',
    warn
      ? `<path d="${TRIANGLE}" fill="${sign}" stroke="${sign}" stroke-width="4" stroke-linejoin="round"${bang ? '' : ' mask="url(#bang)"'}/>` +
        (bang ? BANG.replaceAll('COLOR', bang) : '')
      : '',
    '</svg>',
  ].join('');
}

const png = (source, px) =>
  new Resvg(source, { fitTo: { mode: 'width', value: px } }).render().asPng();

const VARIANTS = [
  { dot: false, warn: false, mac: '', win: '' },
  { dot: true, warn: false, mac: 'Dot', win: '-dot' },
  { dot: false, warn: true, mac: 'Warn', win: '-warn' },
  { dot: true, warn: true, mac: 'DotWarn', win: '-dot-warn' },
];

const mac = inner('trayTemplate.svg');
const win = inner('tray-win.svg');
for (const v of VARIANTS) {
  const template = svg(mac, v, { mark: '#000000', sign: '#000000', bang: null });
  writeFileSync(join(DIR, `tray${v.mac}Template.png`), png(template, 16));
  writeFileSync(join(DIR, `tray${v.mac}Template@2x.png`), png(template, 32));
  const colour = svg(win, v, { mark: '#FF8A2A', sign: '#FFCC00', bang: '#1A1A1A' });
  writeFileSync(join(DIR, `tray-win${v.win}.png`), png(colour, 32));
}
