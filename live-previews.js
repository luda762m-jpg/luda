(() => {
  const grid = document.querySelector('.nowg__grid');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const previews = new Map();

  function update(preview) {
    const shouldPlay = preview.visible && (!preview.inGrid || grid.classList.contains('is-open')) &&
      !document.hidden && !motion.matches;
    if (!shouldPlay) {
      preview.video?.pause();
      preview.video?.classList.remove('is-playing');
      return;
    }
    if (!preview.video) {
      const video = document.createElement('video');
      if (!preview.inGrid) video.classList.add('works__face');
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
      update(preview);
    }
  }, { threshold: .12 });

  for (const card of document.querySelectorAll('[data-live-preview]')) {
    const image = card.querySelector('img');
    previews.set(image, { card, inGrid: grid.contains(card), visible: false, video: null });
    observer.observe(image);
  }

  const sync = () => previews.forEach(update);
  new MutationObserver(sync).observe(grid, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
})();
