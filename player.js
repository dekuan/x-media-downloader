(() => {
  const playerSelector = '[data-testid="videoPlayer"], [data-testid="videoComponent"], [role="group"]:has(video)';
  const controls = 'button, input, select, a[href], [role="slider"], [role="menu"], [role="menuitem"], [role="switch"], [contenteditable="true"]';
  const pending = new WeakMap();
  const firstClicks = new WeakMap();

  const privatePage = () => /^\/(?:messages|i\/chat|chat|dm)(?:\/|$)/i.test(location.pathname);
  const buttonSelector = 'button, [role="button"], [data-testid="playButton"], [data-testid="pauseButton"], [data-testid="videoPlayButton"], [data-testid="videoPauseButton"]';

  function action(button) {
    const id = button.dataset.testid || '';
    if (/^(video)?play(button)?$/i.test(id)) return 'play';
    if (/^(video)?pause(button)?$/i.test(id)) return 'pause';
    const label = (button.getAttribute('aria-label') || button.title || '').trim()
      .replace(/\s*[(（][^()（）]+[)）]$/, '').trim();
    if (/^(play|resume|replay)( video)?$|^(继续|繼續|重新)?播放(视频|影片)?$/i.test(label)) return 'play';
    if (/^pause( video)?$|^暫停(影片)?$|^暂停(视频)?$/i.test(label)) return 'pause';
    return null;
  }

  // The control bar can be a sibling of the video surface. X can replace
  // its buttons on each state change, so resolve them again on every click.
  function playerFor(element) {
    const inner = element.closest(playerSelector);
    const outer = inner?.parentElement?.closest(playerSelector);
    return outer?.matches('[data-testid="videoComponent"], [data-testid="videoPlayer"]') &&
      outer.querySelectorAll('video').length === 1 ? outer : inner;
  }

  function isControl(button, video) {
    return !button.contains(video) && button.getClientRects().length &&
      button.getBoundingClientRect().height < video.getBoundingClientRect().height * 0.9;
  }

  function findControl(video, kind = 'playback') {
    const bounds = video.getBoundingClientRect();
    // The controls can live outside the video wrapper. Match the bottom
    // control by its accessible name and position within this video.
    for (let root = video.parentElement; root && root !== document.body; root = root.parentElement) {
      const candidates = [...root.querySelectorAll(buttonSelector)].filter(button => {
        if (button.disabled || button.getAttribute('aria-disabled') === 'true' ||
            !isControl(button, video)) return false;
        if (kind === 'unmute') {
          const label = button.getAttribute('aria-label') || button.title || '';
          if (!/^(unmute|取消静音|解除静音|取消靜音|解除靜音|開啟音效|打开声音)(?:\s|$)/i.test(label)) return false;
        } else if (kind === 'fullscreen') {
          const label = button.getAttribute('aria-label') || button.title || '';
          if (!/^(?:exit )?full ?screen$|^(?:退出)?全[屏螢幕]+$/i.test(label)) return false;
        } else if (!action(button)) return false;
        const r = button.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom + 8;
      });
      if (candidates.length) return candidates.sort((a, b) =>
        b.getBoundingClientRect().top - a.getBoundingClientRect().top)[0];
      if (root.matches('article, [role="dialog"], main')) break;
    }
  }

  let current = null;

  function visible(video) {
    if (!video.isConnected || document.hidden || privatePage() || video.ended || video.error ||
        (document.fullscreenElement && !document.fullscreenElement.contains(video))) return false;
    const r = video.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight &&
      r.right > 0 && r.left < innerWidth && video.checkVisibility({visibilityProperty: true});
  }

  function release(stop = false) {
    if (!current) return;
    const {video, guard, observer} = current;
    current = null;
    observer.disconnect();
    if (video.pause === guard) delete video.pause;
    if (stop && !video.paused && video.isConnected) video.pause();
  }

  // Only the current player gets a temporary override in the page's JS world.
  // Ignore automatic pause requests before they interrupt playback or audio.
  function protect(video) {
    if (document.fullscreenElement || !visible(video) || video.controls || !video.closest(playerSelector)) return;
    if (current?.video === video) return;
    release(true);
    if (Object.hasOwn(video, 'pause') || !Object.isExtensible(video)) return;
    const pause = video.pause;
    const source = video.currentSrc;
    function guard() {
      if (this === video && current?.guard === guard) {
        if (!video.paused && !video.seeking && (!source || source === video.currentSrc) && visible(video)) return;
        release();
      }
      return pause.call(this);
    }
    const observer = new IntersectionObserver(entries => {
      if (current?.guard === guard && !entries.at(-1).isIntersecting) {
        release(true);
      }
    });
    Object.defineProperty(video, 'pause', {value: guard, configurable: true, writable: true});
    current = {video, guard, observer};
    observer.observe(video);
  }

  function toggle(video, {wantPlay, silent}) {
    const source = video.poster || video.currentSrc;
    const first = firstClicks.get(video) !== source;
    firstClicks.set(video, source);
    if (first && silent) {
      if (video.muted || video.volume === 0) {
        const unmute = findControl(video, 'unmute');
        if (unmute) unmute.click();
        else video.muted = false;
        if (video.volume === 0) video.volume = 0.25;
      }
      if (!wantPlay) return;
    }
    const control = findControl(video);
    if (!control || action(control) !== (wantPlay ? 'play' : 'pause')) return;
    release(current?.video !== video);
    control.click();
  }

  document.addEventListener('play', event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement) || video.paused) return;
    if (!current || !visible(current.video)) protect(video);
  }, true);
  for (const type of ['pause', 'ended', 'emptied', 'error']) {
    document.addEventListener(type, event => {
      if (current?.video === event.target && (type !== 'pause' || event.target.paused)) release();
    }, true);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  window.addEventListener('pagehide', () => release());
  window.addEventListener('keydown', event => {
    if (['Space', 'KeyK', 'MediaPlayPause', 'MediaPause'].includes(event.code)) release();
  }, true);

  // X sometimes targets a transparent layer above the seek bar. Reserve
  // the entire strip, including the hit area above the visible track.
  function inControlBar(video, y) {
    const bounds = video.getBoundingClientRect();
    let top = bounds.bottom - Math.min(80, bounds.height * 0.4);
    const player = playerFor(video);
    for (const slider of player?.querySelectorAll('[role="slider"], input[type="range"]') || []) {
      const track = slider.getBoundingClientRect();
      if (track.width >= bounds.width * 0.4 && track.top > bounds.top + bounds.height / 2) {
        top = Math.min(top, track.top - 14);
      }
    }
    return y >= top;
  }

  function videoAt(event, down = false) {
    const target = event.target;
    if (!(target instanceof Element) || event.button !== 0 || (!down && event.detail === 0) ||
        event.altKey || event.ctrlKey || event.shiftKey || event.metaKey ||
        event.pointerType === 'touch' || privatePage()) return;

    const player = target.closest(playerSelector);
    const video = target.closest('video') || player?.querySelector('video');
    if (!video || video.controls || video.error) return;
    const bounds = video.getBoundingClientRect();
    const {clientX: x, clientY: y} = event;
    if (x < bounds.left || x >= bounds.right || y < bounds.top || y >= bounds.bottom) return;
    // X now covers the picture with a "View media" button. Its default
    // click opens the media viewer. Only pass actual controls through.
    const overlay = target.closest('button, [role="button"]');
    const viewMedia = overlay && /^(view media|查看媒体|查看媒體)$/i.test(overlay.ariaLabel || '');
    if (inControlBar(video, y)) return;

    // X can put a transparent click surface over the entire video.
    for (let node = target; node && node !== player && node !== video; node = node.parentElement) {
      if (node.matches('button, [role="button"]')) {
        if (node === overlay && viewMedia) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width < bounds.width * 0.9 || rect.height < bounds.height * 0.9) return;
      } else if (node.matches(controls)) return;
    }
    return video;
  }

  // X responds to press/release before click. Keep a surface gesture from
  // toggling playback twice while leaving its native control bar untouched.
  let press;
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) release();
    else if (press?.video && !press.video.paused) protect(press.video);
  });
  function intercept(event) {
    if (!event.isTrusted) return;
    if (event.type === 'pointerdown') {
      const video = videoAt(event, true);
      press = video && {video, wantPlay: video.paused, silent: video.muted || video.volume === 0};
      if (!press && event.target instanceof Element) {
        const native = playerFor(event.target)?.querySelector('video');
        if (native) {
          clearTimeout(pending.get(native)?.timer);
          pending.delete(native);
          if (current?.video === native && inControlBar(native, event.clientY)) release();
        }
      }
    }
    if (press && videoAt(event, true) === press.video) event.stopImmediatePropagation();
  }
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
    window.addEventListener(type, intercept, true);
  }

  function handle(event) {
    if (!event.isTrusted) return;
    const button = event.target instanceof Element && event.target.closest(buttonSelector);
    if (button && action(button)) {
      const chosen = playerFor(button)?.querySelector('video');
      if (chosen && isControl(button, chosen)) {
        if (event.type === 'click') {
          clearTimeout(pending.get(chosen)?.timer);
          pending.delete(chosen);
          release(current?.video !== chosen);
        }
        return;
      }
    }
    const video = videoAt(event);
    // A drag that started on the timeline can end over the picture.
    if (!video || press?.video !== video) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === 'dblclick') return;

    const first = pending.get(video);
    if (event.detail === 2 && first && Math.hypot(event.clientX - first.x, event.clientY - first.y) <= 8) {
      clearTimeout(first.timer);
      pending.delete(video);
      release();
      const fullscreen = findControl(video, 'fullscreen');
      if (fullscreen) {
        fullscreen.click();
        return;
      }
      // Keep the fullscreen request inside the user gesture.
      const active = document.fullscreenElement;
      const player = video.closest('[data-testid="videoPlayer"]') || video.closest(playerSelector) || video;
      const change = active?.contains(video) ? document.exitFullscreen() : player.requestFullscreen();
      change.catch(error => console.warn('Video fullscreen unavailable', error));
      return;
    }
    if (first) clearTimeout(first.timer);
    const gesture = press;
    const point = {bubbles: true, clientX: event.clientX, clientY: event.clientY};
    event.target.dispatchEvent(new PointerEvent('pointermove', {...point, pointerType: 'mouse'}));
    event.target.dispatchEvent(new MouseEvent('mousemove', point));
    const source = video.currentSrc;
    const timer = setTimeout(() => {
      pending.delete(video);
      if (!video.isConnected || (source && video.currentSrc !== source)) return;
      toggle(video, gesture);
    }, 320);
    pending.set(video, {timer, x: event.clientX, y: event.clientY});
  }

  window.addEventListener('click', handle, true);
  window.addEventListener('dblclick', handle, true);
})();
