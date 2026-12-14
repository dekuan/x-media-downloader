(() => {
  const videos = new Map();
  const key = src => src.split('?')[0];
  document.addEventListener('x-local-mp4', event => {
    try {
      const [poster, url] = JSON.parse(event.detail);
      if (!/^https:\/\/pbs\.twimg\.com\//.test(poster) || typeof url !== 'string') return;
      videos.set(key(poster), url);
      if (videos.size > 1500) videos.delete(videos.keys().next().value);
      schedule();
    } catch { /* Ignore invalid events */ }
  });

  function media(tweet) {
    const urls = new Set();
    for (const el of tweet.querySelectorAll('img[src],video')) {
      const src = el.poster || el.src || '';
      if (videos.has(key(src))) urls.add(videos.get(key(src)));
      if (/^https:\/\/video\.twimg\.com\/[^?]+\.mp4(\?|$)/.test(el.src)) urls.add(el.src);
      if (!/^https:\/\/pbs\.twimg\.com\/media\//.test(src)) continue;
      const u = new URL(src);
      const ext = u.pathname.match(/\.(jpg|jpeg|gif|png|webp)$/i)?.[1];
      if (ext) u.pathname = u.pathname.slice(0,-ext.length-1);
      u.searchParams.set('format', u.searchParams.get('format') || ext || 'jpg');
      u.searchParams.set('name', 'orig');
      urls.add(u.href);
    }
    return [...urls];
  }

  function render() {
    if (/\/(?:dm|messages|chat|i\/chat)(?:\/|$)/i.test(location.pathname)) {
      videos.clear();
      document.querySelectorAll('.x-local-save').forEach(row => row.remove());
      return;
    }
    for (const tweet of document.querySelectorAll('article[data-testid="tweet"]')) {
      const group = tweet.querySelector('[role="group"]');
      if (!group) continue;
      const urls = media(tweet);
      let row = tweet.querySelector('.x-local-save');
      if (!urls.length) { row?.remove(); continue; }
      if (row && row.signature === urls.join('\n')) continue;
      if (!row) {
        row = document.createElement('div');
        row.className = 'x-local-save';
        row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;padding:5px 0';
        group.after(row);
      }
      row.signature = urls.join('\n');
      row.replaceChildren();
      urls.forEach((url, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const label = '↓ ' + (url.startsWith('https://video.') ? '视频' : '原图') + (urls.length > 1 ? ' ' + (i+1) : '');
        button.textContent = label;
        button.style.cssText = 'font:600 13px system-ui;color:#1d9bf0;border:1px solid currentColor;background:transparent;border-radius:16px;padding:4px 12px;cursor:pointer';
        button.onclick = async e => {
          e.preventDefault();
          e.stopPropagation();
          if (!e.isTrusted) return;
          button.disabled = true;
          try {
            button.textContent = await chrome.runtime.sendMessage({url}) ? '已开始下载' : '下载失败';
          } catch { button.textContent = '请刷新页面'; }
          setTimeout(() => {button.textContent = label; button.disabled = false;}, 2000);
        };
        row.append(button);
      });
    }
  }
  let timer;
  function schedule() {
    if (!timer) timer = setTimeout(() => {timer = null; render();}, 150);
  }
  new MutationObserver(schedule).observe(document, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'poster']
  });
  schedule();
})();
