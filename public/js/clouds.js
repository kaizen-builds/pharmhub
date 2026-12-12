// Soft 3D "plush" clouds drawn in SVG: overlapping puffs, each shaded with its own
// radial gradient, edges roughened with a little turbulence.

const LAYOUTS = {
  big: {
    vb: '0 0 600 300',
    base: [300, 225, 220, 48],
    puffs: [[150, 200, 56], [440, 196, 60], [230, 160, 78], [360, 150, 92], [290, 110, 64], [200, 215, 48], [300, 222, 58], [400, 226, 50], [490, 222, 36], [110, 228, 30]],
  },
  small: {
    vb: '0 0 360 200',
    base: [180, 150, 130, 32],
    puffs: [[110, 128, 44], [190, 100, 62], [260, 128, 46], [150, 150, 36], [220, 150, 40], [300, 150, 26], [70, 152, 24]],
  },
  long: {
    vb: '0 0 700 220',
    base: [350, 165, 300, 34],
    puffs: [[110, 150, 40], [190, 128, 56], [280, 110, 66], [380, 118, 60], [470, 132, 50], [560, 148, 38], [240, 160, 40], [330, 162, 44], [430, 162, 40], [620, 160, 26], [60, 162, 24]],
  },
};

let n = 0;
export function cloudSVG(kind = 'big', cls = 'cloud') {
  n += 1;
  const L = LAYOUTS[kind];
  const id = `cl${n}`;
  const [bx, by, brx, bry] = L.base;
  return `<svg class="${cls}" viewBox="${L.vb}" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="${id}p" cx="38%" cy="30%" r="72%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#F6F9FF"/><stop offset=".78" stop-color="#DCE6F4"/><stop offset="1" stop-color="#B9C9E0"/></radialGradient>
    <radialGradient id="${id}b" cx="45%" cy="20%" r="80%"><stop offset="0" stop-color="#EEF3FB"/><stop offset=".7" stop-color="#C9D6EA"/><stop offset="1" stop-color="#A8BAD6"/></radialGradient>
    <filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="${(n % 9) + 2}" result="t"/>
      <feDisplacementMap in="SourceGraphic" in2="t" scale="12" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation=".7"/>
    </filter>
    <filter id="${id}s" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>
  <ellipse cx="${bx}" cy="${by + bry + 10}" rx="${brx * 0.95}" ry="${bry * 0.45}" fill="#0A4FB8" opacity=".16" filter="url(#${id}s)"/>
  <g filter="url(#${id}f)">
    <ellipse cx="${bx}" cy="${by}" rx="${brx}" ry="${bry}" fill="url(#${id}b)"/>
    ${L.puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}p)"/>`).join('')}
  </g>
</svg>`;
}
