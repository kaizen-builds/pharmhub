// Inline SVG icons. One stroke style (2px, round) so they read as a family.
const s = (body, extra = '') =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICONS = {
  morning: s('<path d="M3 18h18"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M12 6v3"/><path d="m5.6 10.6 1.6 1.6"/><path d="m18.4 10.6-1.6 1.6"/><path d="M8 21h8"/>'),
  afternoon: s('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m4.9 19.1 1.4-1.4"/><path d="m17.7 6.3 1.4-1.4"/>'),
  night: s('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M17 3.5v2"/><path d="M16 4.5h2"/>'),
  food: s('<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M9 3.5c0 1.5 1 1.5 1 3"/><path d="M14 3.5c0 1.5 1 1.5 1 3"/>'),
  calendar: s('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>'),
  play: s('<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>'),
  pause: s('<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/>'),
  speaker: s('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/>'),
  bell: s('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>'),
  alert: s('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4"/><path d="M12 17h.01"/>'),
  check: s('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  share: s('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4"/><path d="m8.2 13.2 7.6 4"/>'),
  print: s('<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>'),
  copy: s('<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>'),
  plus: s('<path d="M12 5v14"/><path d="M5 12h14"/>'),
  trash: s('<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6 7l1 13h10l1-13"/>'),
  mic: s('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>'),
  stop: s('<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/>'),
  download: s('<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M4.5 19.5h15"/>'),
  open: s('<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>'),
  chat: s('<path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.3A7.5 7.5 0 1 1 20 11.5z"/>'),
};

// Filled dose glyphs drawn inside the day strip: one per tablet, capsule or spoon.
export function doseGlyph(unit, half = false) {
  if (unit === 'cap') {
    return `<svg class="dose dose-cap" viewBox="0 0 28 28" aria-hidden="true"><g transform="rotate(-38 14 14)"><rect x="2.5" y="8.5" width="23" height="11" rx="5.5" fill="currentColor" opacity=".42"/><path d="M8 8.5h6v11H8a5.5 5.5 0 0 1 0-11z" fill="currentColor"/><path d="M6 12a2.6 2.6 0 0 1 2.2-1.5" stroke="var(--sheet)" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></g></svg>`;
  }
  if (unit === 'spn') {
    return `<svg class="dose dose-spn" viewBox="0 0 32 16" aria-hidden="true"><ellipse cx="9" cy="8" rx="7.5" ry="6" fill="currentColor"/><path d="M16 8h14" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`;
  }
  if (half) {
    return `<svg class="dose dose-tab" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.5 2.5"/><path d="M10 1.5a8.5 8.5 0 0 0 0 17z" fill="currentColor"/></svg>`;
  }
  return `<svg class="dose dose-tab" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="currentColor"/><path d="M5.6 8.2a5 5 0 0 1 3.3-3" stroke="var(--sheet)" stroke-width="1.7" stroke-linecap="round" fill="none" opacity=".75"/></svg>`;
}

// The PharmHub mark: a glossy coral-and-white capsule.
let markCount = 0;
export function pillSVG(cls = 'logo-mark') {
  markCount += 1;
  const n = markCount;
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">
  <defs>
    <linearGradient id="ph-h${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8A66"/><stop offset="1" stop-color="#EE3B32"/></linearGradient>
    <linearGradient id="ph-w${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DDE5F0"/></linearGradient>
    <clipPath id="ph-c${n}"><rect x="7" y="20" width="50" height="24" rx="12"/></clipPath>
    <filter id="ph-s${n}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0B2A66" flood-opacity=".28"/></filter>
  </defs>
  <g transform="rotate(-45 32 32)" filter="url(#ph-s${n})">
    <g clip-path="url(#ph-c${n})">
      <rect x="7" y="20" width="25" height="24" fill="url(#ph-h${n})"/>
      <rect x="32" y="20" width="25" height="24" fill="url(#ph-w${n})"/>
      <rect x="31.2" y="20" width="1.6" height="24" fill="#0B2A66" opacity=".12"/>
    </g>
    <rect x="12" y="23.5" width="40" height="5" rx="2.5" fill="#fff" opacity=".5"/>
  </g>
</svg>`;
}
export const logoMark = () => pillSVG('logo-mark');
