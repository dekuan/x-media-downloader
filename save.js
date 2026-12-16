const encoder = new TextEncoder();
const graphemes = new Intl.Segmenter(undefined, {granularity: 'grapheme'});

function filename({text, fallback, index}, format) {
  const number = Number.isSafeInteger(index) && index > 0 ? ' - ' + index : '';
  const suffix = number + '.' + format;
  const clean = value => String(value || '').normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\p{Cc}\p{Bidi_Control}\u200b\ufeff]/gu, '')
    .replace(/[<>:"/\\|?*]+/g, '_')
    .replace(/^[. ]+|[. ]+$/g, '');
  const backup = clean(fallback).slice(0, 64) || 'X';
  let title = clean(text) || backup;
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9]) *(?:\.|$)/i.test(title)) title = '_' + title;
  // Keep the extension and attachment number intact, even for emoji sequences.
  let remaining = 255 - encoder.encode(suffix).length;
  let stem = '';
  for (const {segment} of graphemes.segment(title)) {
    remaining -= encoder.encode(segment).length;
    if (remaining < 0) break;
    stem += segment;
  }
  return (stem.replace(/[. ]+$/g, '') || backup) + suffix;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !/^https:\/\/(www\.)?(x|twitter)\.com\//.test(sender.url)) return;
  let url;
  try { url = new URL(message.url); } catch { return; }
  if (url.protocol !== 'https:' || url.username || url.password) return;
  const image = url.origin === 'https://pbs.twimg.com' && /^\/media\/[\w.-]+$/.test(url.pathname);
  const video = url.origin === 'https://video.twimg.com' && url.pathname.endsWith('.mp4');
  if (!image && !video) return;
  const format = image ? url.searchParams.get('format') : 'mp4';
  if (image && !/^(jpg|jpeg|png|webp|gif)$/.test(format)) return;
  chrome.downloads.download({url: url.href, filename: filename(message, format), conflictAction: 'uniquify'})
    .then(() => reply(true), () => reply(false));
  return true;
});
