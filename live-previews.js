(() => {
  const grid = document.querySelector('.nowg__grid');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewportWidth = 1440;
  const previews = new Map();

  const resize = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      const frame = target.querySelector('iframe');
      if (!frame || !contentRect.width) continue;
      const scale = contentRect.width / viewportWidth;
      frame.style.setProperty('--live-preview-scale', scale);
      frame.style.height = Math.ceil(contentRect.height / scale) + 'px';
    }
  });

  function update(preview) {
    const shouldPlay = preview.visible && grid.classList.contains('is-open') &&
      !document.hidden && !motion.matches;
    if (!shouldPlay) {
      preview.frame?.remove();
      preview.frame = null;
      return;
    }
    if (preview.frame) return;

    const frame = document.createElement('iframe');
    frame.title = preview.image.alt;
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('inert', '');
    frame.width = viewportWidth;
    const { width, height } = preview.media.getBoundingClientRect();
    const scale = width / viewportWidth;
    if (!scale) return;
    frame.style.height = Math.ceil(height / scale) + 'px';
    frame.style.setProperty('--live-preview-scale', scale);
    frame.addEventListener('load', () => frame.classList.add('is-loaded'), { once: true });
    frame.src = preview.url;
    preview.frame = frame;
    preview.media.append(frame);
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const preview = previews.get(entry.target);
      preview.visible = entry.isIntersecting;
      update(preview);
    }
  }, { threshold: .12 });

  for (const card of grid.querySelectorAll('[data-live-preview]')) {
    const image = card.querySelector('img');
    const media = document.createElement('div');
    media.className = 'nowg-live-preview';
    image.before(media);
    media.append(image);
    previews.set(media, { media, image, url: card.dataset.livePreview, visible: false, frame: null });
    observer.observe(media);
    resize.observe(media);
  }

  const sync = () => previews.forEach(update);
  new MutationObserver(sync).observe(grid, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
})();
