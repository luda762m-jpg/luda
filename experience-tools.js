(() => {
  const section = document.querySelector('#experience');
  const layer = section?.querySelector('.experience-tools');
  if (!layer) return;

  const icons = Array.from(layer.querySelectorAll('svg'));
  const mobile = matchMedia('(max-width: 760px)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const obstacles = Array.from(section.querySelectorAll('.experience-intro, .experience-metric dt, .experience-metric-label, .experience-metric small'));

  icons.forEach((icon, index) => {
    icon.style.setProperty('--tool-period', (12 + index * 1.15) + 's');
    icon.style.setProperty('--tool-delay', (-index * 2.31) + 's');
  });

  function placeMobileIcons() {
    const sectionRect = layer.getBoundingClientRect();
    const gaps = [-.15, -.10, -.065, -.032, 0, .032, .065, .10, .15];
        const occupied = obstacles.flatMap(element => {
      if (element.matches('.experience-intro')) return [element.getBoundingClientRect()];
      const range = document.createRange();
      range.selectNodeContents(element);
      return Array.from(range.getClientRects());
    });
    for (const icon of icons) {
      icon.style.removeProperty('--tool-placed-x');
      icon.style.removeProperty('--tool-placed-y');
      icon.removeAttribute('data-tool-obscured');
      if (!mobile.matches) continue;

      const style = icon.style;
      const x = parseFloat(style.getPropertyValue('--tool-mobile-x')) / 100;
      const y = parseFloat(style.getPropertyValue('--tool-mobile-y')) / 100;
      const radius = parseFloat(getComputedStyle(icon).width) * .59 + 5;
      const positions = gaps.flatMap(dx => gaps.map(dy => ({x: x + dx, y: y + dy, cost: dx * dx + dy * dy})))
        .sort((a, b) => a.cost - b.cost);
      const position = positions.find(point => {
        if (point.x < .08 || point.x > .92 || point.y < .16 || point.y > .95) return false;
        if (point.y > .24 && point.x > .54) return false;
        const cx = sectionRect.left + point.x * sectionRect.width;
        const cy = sectionRect.top + point.y * sectionRect.height;
        return !occupied.some(rect => cx + radius > rect.left && cx - radius < rect.right &&
          cy + radius > rect.top && cy - radius < rect.bottom);
      });
      if (!position) {
        icon.setAttribute('data-tool-obscured', '');
        continue;
      }
      style.setProperty('--tool-placed-x', (position.x * 100) + '%');
      style.setProperty('--tool-placed-y', (position.y * 100) + '%');
      const cx = sectionRect.left + position.x * sectionRect.width;
      const cy = sectionRect.top + position.y * sectionRect.height;
      occupied.push({left: cx - radius, right: cx + radius, top: cy - radius, bottom: cy + radius});
    }
  }

  let pending = 0;
  let mouseX = 0;
  let mouseY = 0;
  function followPointer() {
    pending = 0;
    const rect = layer.getBoundingClientRect();
    for (const icon of icons) {
      const x = parseFloat(icon.style.getPropertyValue('--tool-x')) / 100;
      const y = parseFloat(icon.style.getPropertyValue('--tool-y')) / 100;
      const dx = mouseX - (rect.left + rect.width * x);
      const dy = mouseY - (rect.top + rect.height * y);
      const weight = Math.exp(-(dx * dx + dy * dy) / (320 * 320));
      icon.style.setProperty('--tool-dx', clamp(dx * weight * .20, -32, 32) + 'px');
      icon.style.setProperty('--tool-dy', clamp(dy * weight * .20, -32, 32) + 'px');
    }
  }

  section.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !pointer.matches || mobile.matches || reduce.matches) return;
    mouseX = event.clientX;
    mouseY = event.clientY;
    if (!pending) pending = requestAnimationFrame(followPointer);
  });
  function resetPointer() {
    cancelAnimationFrame(pending);
    pending = 0;
    for (const icon of icons) {
      icon.style.removeProperty('--tool-dx');
      icon.style.removeProperty('--tool-dy');
    }
  }
  section.addEventListener('pointerleave', resetPointer);
  reduce.addEventListener('change', resetPointer);
  mobile.addEventListener('change', resetPointer);

  new ResizeObserver(placeMobileIcons).observe(section);
  document.fonts.ready.then(placeMobileIcons);
  new IntersectionObserver(([entry]) => {
    section.classList.toggle('is-tools-visible', entry.isIntersecting);
  }).observe(section);
})();

