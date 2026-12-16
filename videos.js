(() => {
  // Only inspect media metadata in timeline responses already requested by X.
  function timeline(url) {
    try {
      const u = new URL(url, location.href);
      return /^https:\/\/(?:(?:www|api)\.)?(?:x|twitter)\.com$/.test(u.origin)
        && /\/(?:graphql|timeline)\//.test(u.pathname)
        && !/\/(?:dm|messages|chat|i\/chat)(?:\/|$)/i.test(location.pathname)
        && !/\/(?:dm|chat|messages|directmessage)/i.test(u.pathname);
    } catch { return false; }
  }

  // New X players use a blob URL for playback but expose a progressive
  // file on the player component. Inspect only this media element's ancestors.
  document.addEventListener('x-local-player', event => {
    const el = event.target;
    if (!(el instanceof HTMLVideoElement || el instanceof HTMLImageElement) ||
        /\/(?:dm|messages|chat)(?:\/|$)/i.test(location.pathname)) return;
    const poster = el.poster || el.src;
    if (!/^https:\/\/pbs\.twimg\.com\/(?:ext_tw_video|amplify_video|tweet_video)_thumb\//.test(poster)) return;
    const id = new URL(poster).pathname.split('/')[2].split('.')[0];
    let node;
    // A player may insert the video directly into a React-managed wrapper.
    for (let host = el; host && !node && host !== document.body; host = host.parentElement) {
      const key = Object.keys(host).find(k => k.startsWith('__reactFiber$'));
      if (key) node = host[key];
    }
    for (let depth = 0; node && depth < 24; depth++, node = node.return) {
      const props = node.memoizedProps;
      const media = props?.media || props?.controlBarTopContent?.props?.media;
      const candidates = [props?.progressiveSrc, props?.downloadUrl, media?.video_download_url];
      if (Array.isArray(media?.video_info?.variants)) {
        candidates.push(...media.video_info.variants.filter(v => v.content_type === 'video/mp4')
          .sort((a,b) => (b.bitrate || 0) - (a.bitrate || 0)).map(v => v.url));
      }
      for (const url of candidates) {
        if (typeof url !== 'string' || !/^https:\/\/video\.twimg\.com\/[^?#]+\.mp4(?:\?|$)/.test(url)) continue;
        if (!url.includes('/' + id + '/') && !url.includes('/' + id + '.mp4')) continue;
        document.dispatchEvent(new CustomEvent('x-local-mp4', {detail: JSON.stringify([poster, url])}));
        return;
      }
    }
  }, true);

  function inspect(data) {
    const queue = [data];
    while (queue.length) {
      const item = queue.pop();
      if (!item || typeof item !== 'object') continue;
      const variants = item.video_info?.variants;
      if (item.media_url_https && Array.isArray(variants)) {
        const best = variants.filter(v => v.content_type === 'video/mp4'
          && /^https:\/\/video\.twimg\.com\/[^?#]+\.mp4(?:\?|$)/.test(v.url))
          .sort((a,b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
        if (best) {
          document.dispatchEvent(new CustomEvent('x-local-mp4', {
            detail: JSON.stringify([item.media_url_https, best.url])
          }));
        }
      }
      for (const value of Object.values(item)) {
        if (value && typeof value === 'object') queue.push(value);
      }
    }
  }

  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', function () {
      if (!timeline(this.responseURL)) return;
      try {
        if (this.responseType === 'json') inspect(this.response);
        else if (!this.responseType || this.responseType === 'text') inspect(JSON.parse(this.responseText));
      } catch { /* Non-JSON response */ }
    }, {once: true});
    return send.apply(this, args);
  };

  const original = window.fetch;
  window.fetch = function (...args) {
    const pending = original.apply(this, args);
    pending.then(response => {
      if (timeline(response.url)) return response.clone().json().then(inspect);
    }).catch(() => {});
    return pending;
  };
})();
