(() => {
  const grid = document.querySelector('.nowg__grid');
  const works = document.querySelector('[data-works]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const previews = new Map();

  function update(preview, activeWorks) {
    const shouldPlay = preview.visible && (preview.inGrid ? grid.classList.contains('is-open') : activeWorks.has(preview)) &&
      !document.hidden && !motion.matches;
    if (!shouldPlay) {
      preview.video?.pause();
      if (preview.inGrid) preview.video?.classList.remove('is-playing');
      return;
    }
    const video = prepare(preview);
    if (video.paused) video.play().catch(() => {});
  }

  function prepare(preview) {
    if (preview.video) return preview.video;
    const video = document.createElement('video');
    if (!preview.inGrid) video.classList.add('works__face');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = preview.card.hasAttribute('data-preview-side') ? 'auto' : 'metadata';
    video.defaultPlaybackRate = Number(preview.card.dataset.previewRate || 1);
    video.playbackRate = video.defaultPlaybackRate;
    video.setAttribute('aria-hidden', 'true');
    video.addEventListener('playing', () => video.classList.add('is-playing'));
    video.src = preview.card.dataset.livePreview;
    preview.card.append(video);
    preview.video = video;
    return video;
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const preview = previews.get(entry.target);
      preview.visible = entry.isIntersecting;
      preview.ratio = entry.intersectionRatio;
    }
    sync();
  }, { threshold: [0, .12, .5, .85, 1] });

  for (const card of document.querySelectorAll('[data-live-preview]')) {
    const image = card.querySelector('img');
    previews.set(image, { card, inGrid: grid.contains(card), visible: false, ratio: 0, video: null });
    observer.observe(image);
  }

  const sync = () => {
    const flat = works.classList.contains('is-flat');
    let best;
    const activeWorks = new Set();
    const sources = (works.dataset.activePreview || '').split(' ');
    for (const preview of previews.values()) {
      if (preview.inGrid || !preview.visible) continue;
      if (flat) {
        if (!best || preview.ratio > best.ratio) best = preview;
      } else if (sources.includes(preview.card.dataset.livePreview)) {
        activeWorks.add(preview);
      }
    }
    if (best) activeWorks.add(best);
    previews.forEach(preview => {
      if (!activeWorks.has(preview)) update(preview, activeWorks);
    });
    activeWorks.forEach(preview => update(preview, activeWorks));
  };

  const warmup = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || motion.matches) return;
    for (const preview of previews.values()) {
      if (!preview.inGrid) prepare(preview);
    }
    warmup.disconnect();
  }, { rootMargin: '200px 0px' });
  warmup.observe(works);

  new MutationObserver(sync).observe(works, { attributes: true, attributeFilter: ['class', 'data-active-preview'] });
  new MutationObserver(sync).observe(grid, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
})();
