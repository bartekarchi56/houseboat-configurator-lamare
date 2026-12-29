/* Addresses of data files with their version (src/versions.js, written by scripts/preload.mjs), so a browser never mixes
   a file kept from an earlier visit with newer code. Code files get theirs from the import map in index.html. */
import versions from './versions.js';

const ROOT = new URL('../', import.meta.url).href;
export function fresh(url) {
  const full = new URL(url, document.baseURI).href, v = full.startsWith(ROOT) ? versions[full.slice(ROOT.length)] : null;
  return v ? `${full}?v=${v}` : url;
}
