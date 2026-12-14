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
