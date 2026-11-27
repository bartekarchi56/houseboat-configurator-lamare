/* abit. — engine wordmark (same paths as assets/brand/abit-wordmark.svg), follows text colour */
export const abitLogo = `<svg class="abit-logo" viewBox="460 785 1012 362" fill="currentColor" role="img" aria-label="abit.">
<path fill-rule="evenodd" d="M596 888a128 128 0 1 0 0 256a128 128 0 1 0 0-256zM596 955a58 62 0 1 1 0 124a58 62 0 1 1 0-124z"/>
<rect x="660" y="1016" width="67" height="119"/><rect x="776" y="795" width="72" height="250"/>
<path fill-rule="evenodd" d="M904 888a130 128 0 1 0 0 256a130 128 0 1 0 0-256zM903 955a58 62 0 1 1 0 124a58 62 0 1 1 0-124z"/>
<rect x="1083" y="900" width="73" height="235"/><ellipse cx="1119" cy="830" rx="42" ry="40"/>
<path d="M1227 850H1299V900H1352V955H1299V1048Q1299 1080 1330 1080Q1342 1080 1354 1077V1137Q1326 1144 1296 1143Q1227 1140 1227 1052V955H1194V900H1227Z"/>
<circle cx="1424" cy="1101" r="42"/></svg>`;

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const icons = {
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  auto: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'),
  share: svg('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  doc: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  pano: svg('<ellipse cx="12" cy="12" rx="9" ry="4"/><path d="M3 12v0a9 9 0 0 0 18 0"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'),
};
