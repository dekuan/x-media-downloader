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
  const name = url.pathname.split('/').pop().replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]/gi, '_').slice(0,90);
  chrome.downloads.download({url: url.href, filename: 'X-' + name + '.' + format})
    .then(() => reply(true), () => reply(false));
  return true;
});
