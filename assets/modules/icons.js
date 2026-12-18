const paths = {
  players:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 6 0 0 1 14 0m-.7-15.4a3.5 3.5 0 0 1 0 6.8m2 3A6 6 0 0 1 22 20"/>',
  ticket:'<path d="M4 5h16a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 1 2-2zm10 0v2m0 4v2m0 4v2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  gamepad: '<path d="M7 7h10q3 0 4 5l1 5q0 4-3 2l-4-3H9l-4 3q-3 2-3-2l1-5q1-5 4-5zM6 11v4m-2-2h4m8-1h.1m2 2h.1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2"/>',
  analytics: '<path d="M3 3v18h18M6 15l4-5 4 2 6-7"/>',
  focus:
    '<circle cx="12" cy="12" r="7.3"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
  network:
    '<circle cx="6" cy="16" r="3"/><circle cx="12" cy="5" r="2.5"/><circle cx="19" cy="16" r="2.5"/><path d="m7 13 4-6m3 0 4 6m-9 4h7"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  waves:
    '<path d="M2 8q4-5 8 0t8 0l3-2M2 13q4-5 8 0t8 0l3-2M2 18q4-5 8 0t8 0l3-2"/>',
  assessment:
    '<path d="M9 4H6a2 2 0 0 0-2 2v14h16V6a2 2 0 0 0-2-2h-3"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m7 13 3 3 6-7"/>',
  book: '<path d="M12 6Q8 3 3 5v14q5-2 9 1 4-3 9-1V5q-5-2-9 1zM12 6v14"/>',
  history: '<path d="M3.5 10a8.6 8.6 0 1 1 1 8M2 4v6h6m4-4v6l4 2"/>',
  settings:
    '<path d="m9 3 1-1h4l.7 3 2 .9 2.6-.8 2 3.4-2 2v2.6l2 1.9-2 3.4-2.8-.8-2 1-.7 2.4h-3.6L9 19l-2-1-2.5.9-2-3.4 2.1-2v-2.6l-2-1.9 2-3.4 2.5.8 2-1z"/><circle cx="12" cy="12" r="3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  home: '<path d="m3 10 9-7 9 7v10h-7v-7h-4v7H3z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  up: '<path d="M6 18 18 6m-10 0h10v10"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  flask: '<path d="M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10"/>',
  atom: '<ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(35 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-35 12 12)"/><circle cx="12" cy="12" r="1"/>',
  activity: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',
  headphones:
    '<path d="M4 15v-4a8 8 0 0 1 16 0v4"/><rect x="3" y="12" width="4" height="8" rx="1.5"/><rect x="17" y="12" width="4" height="8" rx="1.5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  sliders:
    '<path d="M3 6h6m4 0h8M3 12h12m4 0h2M3 18h2m4 0h12"/><circle cx="11" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="7" cy="18" r="2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  signal: '<path d="M3 19v-3m5 3v-7m5 7V8m5 11V4"/>',
  volume: '<path d="m3 9 5 0 5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  star: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  bars: '<path d="M4 20v-5m5 5V9m5 11V4m5 16V8"/>',
  repeat:
    '<path d="M3 9a7 7 0 0 1 12-4l3 3m0-5v5h-5m8 7a7 7 0 0 1-12 4l-3-3m0 5v-5h5"/>',
};
export const icon = (name, size = 18) =>
  '<svg class="icon" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (paths[name] || paths.atom) +
  "</svg>";
