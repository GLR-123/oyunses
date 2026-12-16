'use strict';
/* OyunSes simgeleri (OyunSes için çizildi). data-icon="ad" olan öğelere yerleştirilir. */
const ICON_PATHS = {
  mic: '<path d="M12 2.5a3.5 3.5 0 0 0-3.5 3.5v5.5a3.5 3.5 0 0 0 7 0V6A3.5 3.5 0 0 0 12 2.5z"/><path class="st" d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1M12 18v3.5M8.5 21.5h7"/><path class="sl" d="M3.5 3.5l17 17"/>',
  head: '<path class="st" d="M4 15.5V12a8 8 0 0 1 16 0v3.5"/><rect x="2.5" y="13.5" width="5" height="7.5" rx="2"/><rect x="16.5" y="13.5" width="5" height="7.5" rx="2"/><path class="sl" d="M3.5 3.5l17 17"/>',
  cam: '<rect x="2" y="6" width="13.5" height="12" rx="3"/><path d="M16.5 10.2l5.5-3.2v10l-5.5-3.2z"/><path class="sl" d="M3.5 3.5l17 17"/>',
  screen: '<rect class="st" x="2.5" y="4" width="19" height="13" rx="2"/><path class="st" d="M8 21h8M12 17v4"/><path d="M12 7.2l-3.6 3.6h2.4v3.2h2.4v-3.2h2.4z"/>',
  activity: '<rect class="st" x="2.5" y="4.5" width="19" height="13" rx="2.5"/><path d="M10 8v6l5-3z"/><circle cx="7" cy="20.5" r="1.4"/><circle cx="12" cy="20.5" r="1.4"/><circle cx="17" cy="20.5" r="1.4"/>',
  soundboard: '<path d="M3 9.5v5h3.8l4.7 4V5.5L6.8 9.5z"/><path class="st" d="M14.8 9.6a3.4 3.4 0 0 1 0 4.8"/><path d="M18.6 2.8l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/><path d="M18.2 13.4l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>',
  more: '<circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/>',
  hangup: '<path d="M2.6 13.6c5.2-4.8 13.6-4.8 18.8 0 .5.5.5 1.2 0 1.7l-1.7 1.6c-.4.4-1 .4-1.5.1l-2.6-1.6c-.4-.2-.6-.6-.6-1.1v-1.6a11 11 0 0 0-6 0v1.6c0 .5-.2.9-.6 1.1l-2.6 1.6c-.5.3-1.1.3-1.5-.1l-1.7-1.6c-.5-.5-.5-1.2 0-1.7z"/>',
  caret: '<path class="st" d="M7.5 10l4.5 4.5 4.5-4.5"/>',
  gear: '<path d="M10.3 2.5h3.4l.5 2.6c.6.2 1.2.5 1.7.9l2.5-.9 1.7 2.9-2 1.7a6.6 6.6 0 0 1 0 2l2 1.7-1.7 2.9-2.5-.9c-.5.4-1.1.7-1.7.9l-.5 2.6h-3.4l-.5-2.6c-.6-.2-1.2-.5-1.7-.9l-2.5.9-1.7-2.9 2-1.7a6.6 6.6 0 0 1 0-2l-2-1.7 1.7-2.9 2.5.9c.5-.4 1.1-.7 1.7-.9zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/>',
  wave: '<path class="st" d="M3.5 10v4M7.5 7v10M11.5 4v16M15.5 7.5v9M19.5 10v4"/>',
  chat: '<path d="M4 4h16a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 17H9l-5 4v-4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 4z"/>',
  full: '<path class="st" d="M3.5 9V4.5a1 1 0 0 1 1-1H9M15 3.5h4.5a1 1 0 0 1 1 1V9M20.5 15v4.5a1 1 0 0 1-1 1H15M9 20.5H4.5a1 1 0 0 1-1-1V15"/>',
  invite: '<circle cx="9.5" cy="8" r="3.8"/><path d="M2.5 20c.6-3.8 3.4-5.8 7-5.8s6.4 2 7 5.8z"/><path class="st" d="M18.5 7v6M15.5 10h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-4 4-6 8-6s7.2 2 8 6z"/>',
  msg: '<path d="M4 4h16a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 17H9l-5 4v-4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 4z"/>',
  sparkle: '<path d="M12 2.5l1.8 5.2 5.2 1.8-5.2 1.8L12 16.5l-1.8-5.2L5 9.5l5.2-1.8zM18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>',
};
function iconSvg(name) {
  const p = ICON_PATHS[name]; if (!p) return '';
  return `<svg class="ico ico-${name}" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
}
function applyIcons(root) {
  (root || document).querySelectorAll('[data-icon]').forEach((el) => {
    if (el.querySelector(':scope > svg.ico')) return;
    el.insertAdjacentHTML('afterbegin', iconSvg(el.dataset.icon));
  });
}
applyIcons();
