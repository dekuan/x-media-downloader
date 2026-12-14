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

  const arrow = 'M11.99 16l-5.7-5.7L7.7 8.88l3.29 3.3V2.59h2v9.59l3.3-3.3 1.41 1.42-5.71 5.7zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z';
  function makeButton(group) {
    const size = group.querySelector('svg')?.getBoundingClientRect().width || 18;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'x-local-save';
    button.style.cssText = 'display:flex;align-self:center;order:1;flex:none;position:relative;margin:0 0 0 8px;padding:0;border:0;background:transparent;color:#77ba99;cursor:pointer';
    const halo = document.createElement('span');
    halo.style.cssText = 'position:absolute;inset:-8px;border-radius:50%;transition:background-color .2s';
    button.onmouseenter = () => halo.style.backgroundColor = 'rgba(119,186,153,.2)';
    button.onmouseleave = () => halo.style.backgroundColor = '';
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', arrow);
    svg.append(path);
    button.append(halo, svg);
    button.onclick = async e => {
      e.preventDefault();
      e.stopPropagation();
      if (!e.isTrusted || button.disabled) return;
      button.disabled = true;
      button.style.opacity = '0.5';
      const urls = button.urls;
      const results = await Promise.allSettled(urls.map(async url => chrome.runtime.sendMessage({url})));
      const ok = results.every(result => result.status === 'fulfilled' && result.value);
      button.style.opacity = '1';
      path.setAttribute('d', ok ? 'M9 16 4 11l-2 2 7 7L22 6l-2-2Z' : 'M11 4h2v11h-2zM11 18h2v2h-2z');
      button.title = ok ? '已开始下载' : '下载未全部启动，请刷新重试';
      setTimeout(() => {
        path.setAttribute('d', arrow);
        button.title = button.getAttribute('aria-label');
        button.disabled = false;
      }, 1800);
    };
    group.append(button);
    return button;
  }

  function render() {
    if (/\/(?:dm|messages|chat|i\/chat)(?:\/|$)/i.test(location.pathname)) {
      videos.clear();
      document.querySelectorAll('.x-local-save').forEach(row => row.remove());
      return;
    }
    for (const tweet of document.querySelectorAll('article[data-testid="tweet"]')) {
      const group = tweet.querySelector('[data-testid="reply"]')?.closest('[role="group"]')
        || tweet.querySelector('[role="group"]');
      let button = tweet.querySelector('.x-local-save');
      if (button && button.parentElement !== group) {
        button.remove();
        button = null;
      }
      if (!group) continue;
      const urls = media(tweet);
      if (!urls.length) { button?.remove(); continue; }
      button ??= makeButton(group);
      if (button.urls?.join('\n') === urls.join('\n')) continue;
      button.urls = urls;
      const label = urls.length > 1 ? `下载全部媒体（${urls.length}）`
        : urls[0].startsWith('https://video.') ? '下载视频' : '下载原图';
      button.title = label;
      button.setAttribute('aria-label', label);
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
