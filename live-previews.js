(() => {
  const grid = document.querySelector('.nowg__grid');
  const works = document.querySelector('[data-works]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const previews = new Map();

  function update(preview, activeWorks) {
    const shouldPlay = preview.visible && (preview.inGrid ? grid.classList.contains('is-open') : preview === activeWorks) &&
      !document.hidden && !motion.matches;
    if (!shouldPlay) {
      preview.video?.pause();
      preview.video?.classList.remove('is-playing');
      return;
    }
    if (!preview.video) {
      const video = document.createElement('video');
      if (!preview.inGrid) video.classList.add('works__face');
      if (!preview.inGrid) video.defaultPlaybackRate = .8;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      video.addEventListener('playing', () => video.classList.add('is-playing'));
      video.src = preview.card.dataset.livePreview;
      preview.card.append(video);
      preview.video = video;
    }
    preview.video.play().catch(() => {});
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
    let activeWorks;
    for (const preview of previews.values()) {
      if (preview.inGrid || !preview.visible) continue;
      if (flat ? !activeWorks || preview.ratio > activeWorks.ratio :
          preview.card.dataset.livePreview === works.dataset.activePreview) activeWorks = preview;
    }
    previews.forEach(preview => {
      if (preview !== activeWorks) update(preview, activeWorks);
    });
    if (activeWorks) update(activeWorks, activeWorks);
  };
  new MutationObserver(sync).observe(works, { attributes: true, attributeFilter: ['class', 'data-active-preview'] });
  new MutationObserver(sync).observe(grid, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
})();
