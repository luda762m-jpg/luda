/* Адаптация Depth Scroll Effects 04 (Codrops), MIT. См. LICENSE-CODROPS.txt. */
(() => {
  const track = document.querySelector('.depth-track');
  const frame = track.querySelector('.composition');
  const originals = [...frame.querySelectorAll('.work')];
  const textBlocks = [...frame.querySelectorAll('.headline, .caption')];
  const desktop = matchMedia('(min-width: 861px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => desktop.matches && !reduced.matches;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smooth = (value) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };

  // Периферийные плоскости перекрывают промежутки, когда ближние работы уходят за край.
  const margins = [
    { x: .14, y: .16, size: .44 }, { x: .87, y: .18, size: .45 },
    { x: .10, y: .55, size: .36 }, { x: .91, y: .57, size: .36 },
    { x: .15, y: .86, size: .58 }, { x: .86, y: .86, size: .67 },
    { x: .96, y: .79, size: .37 }, { x: .31, y: .91, size: .42 },
  ];
  const tunnelCount = 16;
  const echoes = Array.from({ length: tunnelCount + margins.length }, (_, i) => {
    const image = originals[i % originals.length].cloneNode();
    image.classList.add('depth-echo');
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    return image;
  });
  const images = originals.concat(echoes);
  let cards = [], safeZones = [];
  let raf = 0, last = 0, pointerId = null, holdAt = 0;
  let travel = 0, target = 0, speed = 0, wheelSpeed = 0, elapsed = 0;
  let width = 0, height = 0;
  let pointerX = 0, pointerY = 0, bendX = 0, bendY = 0;
  let visible = false, measuring = true;

  const mobileDots = document.createElement('div');
  mobileDots.className = 'mobile-work-dots';
  mobileDots.setAttribute('role', 'group');
  mobileDots.setAttribute('aria-label', 'Работы');
  frame.append(mobileDots);
  frame.classList.add('is-paginated');

  const mobileAnimations = () => originals.map(image =>
    image.getAnimations().find(animation => animation.animationName === 'mobile-depth'));

  let activeDot = -1;
  let dotsTimer;
  const setDot = index => {
    if (activeDot === index) return;
    if (activeDot >= 0) dots[activeDot].removeAttribute('aria-current');
    dots[index].setAttribute('aria-current', 'true');
    activeDot = index;
  };
  const slotLength = animation => animation.effect.getTiming().duration / originals.length;
  const dots = originals.map((image, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', image.alt);
    button.addEventListener('click', () => {
      const animations = mobileAnimations();
      if (!animations[0]) return;
      const length = slotLength(animations[0]);
      const time = (index + .5) * length;
      animations.forEach(animation => { if (animation) animation.currentTime = time; });
      setDot(index);
    });
    mobileDots.append(button);
    return button;
  });
  const syncDot = () => {
    const animation = mobileAnimations()[0];
    if (animation?.currentTime == null) return;
    setDot(Math.floor(animation.currentTime / slotLength(animation)) % dots.length);
  };
  const configureDots = () => {
    clearInterval(dotsTimer);
    if (!desktop.matches && !reduced.matches && visible && !document.hidden) {
      syncDot();
      dotsTimer = setInterval(syncDot, 120);
    }
  };
  setDot(0);

  function measure() {
    width = frame.clientWidth;
    height = frame.clientHeight;
    const frameBox = frame.getBoundingClientRect();
    const gutter = clamp(width * .012, 12, 24);
    safeZones = textBlocks.map(block => {
      const box = block.getBoundingClientRect();
      return {
        left: box.left - frameBox.left - gutter,
        right: box.right - frameBox.left + gutter,
        top: box.top - frameBox.top - gutter,
        bottom: box.bottom - frameBox.top + gutter,
      };
    });
    cards = images.map((image, i) => {
      const w = image.offsetWidth, h = image.offsetHeight;
      const x = image.offsetLeft + w / 2 - width / 2;
      const y = image.offsetTop + h / 2 - height / 2;
      if (i < originals.length) return { image, x, y, depth: 1.05 + i * .11, w, h };
      const j = i - originals.length;
      const margin = margins[j - tunnelCount];
      if (margin) return { image, x, y, margin, phase: (j - tunnelCount) * 1.7 };
      const angle = j * 2.39996323;
      const radius = .72 + .26 * (j % 4) / 3;
      return {
        image, x, y, w, h, depth: 2.05 + j * .23,
        aroundX: Math.cos(angle) * width * .59 * radius,
        aroundY: Math.sin(angle) * height * .64 * radius,
      };
    });
  }

  // Карточка растворяется до входа в охранную зону текста.
  function clearance(card, dx, dy, scale, stretch = 1) {
    const cx = width / 2 + card.x + dx;
    const cy = height / 2 + card.y + dy;
    const halfWidth = card.w * scale / 2;
    const halfHeight = card.h * scale * stretch / 2;
    let opacity = 1;
    for (const zone of safeZones) {
      const distance = Math.max(zone.left - (cx + halfWidth), cx - halfWidth - zone.right,
        zone.top - (cy + halfHeight), cy - halfHeight - zone.bottom);
      opacity = Math.min(opacity, smooth(distance / 34));
    }
    return opacity;
  }

  function wake() {
    if (enabled() && visible && !document.hidden && !raf) raf = requestAnimationFrame(draw);
  }

  function draw(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, .04) : 1 / 60;
    last = now;
    if (measuring) { measure(); measuring = false; }
    elapsed += dt;
    wheelSpeed *= Math.exp(-dt * 3.5);
    const heldFor = pointerId === null ? 0 : (now - holdAt) / 1000;
    const desiredSpeed = heldFor > .48 ? 1.8 : heldFor > .2 ? -.38 : 0;
    speed += (desiredSpeed - speed) * (1 - Math.exp(-dt * (desiredSpeed ? 8 : 5)));
    const pace = .26 + .045 * Math.sin(elapsed * .8);
    target += (pace + speed + wheelSpeed) * dt;
    travel += (target - travel) * (1 - Math.exp(-dt * 6));
    bendX += (pointerX - bendX) * (1 - Math.exp(-dt * 5));
    bendY += (pointerY - bendY) * (1 - Math.exp(-dt * 5));

    const mix = smooth(elapsed / 1.8);
    for (const card of cards) {
      const { image, x, y, depth, aroundX, aroundY, margin, phase } = card;
      if (margin) {
        const wave = Math.sin(elapsed * .6 + phase);
        const dx = (margin.x - .5 + bendX * .035 + wave * .015) * width - x;
        const dy = (margin.y - .5 + bendY * .035 + wave * .012) * height - y;
        const scale = margin.size + wave * .06;
        const opacity = mix * (.56 + .09 * wave) * clearance(card, dx, dy, scale);
        image.style.visibility = opacity > .015 ? 'visible' : 'hidden';
        image.style.opacity = opacity.toFixed(3);
        image.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0) scale(' + scale.toFixed(4) + ')';
        continue;
      }
      let d = depth - travel;
      // После прохода у камеры плоскость снова появляется в глубине тоннеля.
      const period = 5.85;
      if (d < .32 || d >= .32 + period) d = .32 + ((d - .32) % period + period) % period;

      const echo = aroundX !== undefined;
      const scale = echo ? 1.25 / d : depth / d;
      const bend = mix * (d / period) * .19;
      const fromX = echo ? aroundX / d : x * scale;
      const fromY = echo ? aroundY / d : y * scale;
      const dx = fromX - x + bendX * width * bend;
      const dy = fromY - y + bendY * height * bend;
      const stretch = 1 + .11 * Math.abs(speed) * mix;
      const opacity = (echo ? mix * .72 : 1)
        * smooth((d - .32) / .31) * (1 - smooth((d - 4.65) / 1.5))
        * clearance(card, dx, dy, scale, stretch);
      image.style.visibility = opacity > .015 ? 'visible' : 'hidden';
      image.style.opacity = opacity.toFixed(3);
      image.style.zIndex = echo ? String(d > 1.7 ? 0 : 1) : '';
      image.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0) '
        + 'rotateY(' + (-bendX * bend * 29).toFixed(2) + 'deg) '
        + 'rotateX(' + (bendY * bend * 23).toFixed(2) + 'deg) '
        + 'scale(' + scale.toFixed(4) + ',' + (scale * stretch).toFixed(4) + ')';
    }
    wake();
  }

  function release() { pointerId = null; wake(); }

  function configure() {
    track.classList.toggle('is-enabled', enabled());
    if (enabled()) {
      frame.prepend(...echoes);
      measuring = true;
      visible = true;
      wake();
    } else {
      cancelAnimationFrame(raf);
      raf = last = 0;
      pointerId = null;
      travel = target = speed = wheelSpeed = elapsed = 0;
      pointerX = pointerY = bendX = bendY = 0;
      echoes.forEach(image => image.remove());
      for (const image of originals) image.removeAttribute('style');
    }
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; track.classList.toggle("is-visible", visible); if (!visible) last = 0; configureDots(); wake(); }).observe(track);
  const resize = new ResizeObserver(() => { measuring = true; wake(); });
  resize.observe(frame);
  textBlocks.forEach(block => resize.observe(block));
  frame.addEventListener('wheel', (event) => {
    wheelSpeed = clamp(wheelSpeed + Math.sign(event.deltaY) * .32, -.7, 1.15);
    wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => { configureDots(); last = 0; if (document.hidden) release(); else wake(); });
  frame.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const rect = frame.getBoundingClientRect();
    pointerX = clamp(2 * (event.clientX - rect.x) / rect.width - 1, -1, 1);
    pointerY = clamp(2 * (event.clientY - rect.y) / rect.height - 1, -1, 1);
    wake();
  });
  frame.addEventListener('pointerleave', () => { pointerX = pointerY = 0; wake(); });
  frame.addEventListener('pointerdown', (event) => {
    if (!enabled() || event.pointerType === 'touch' || event.button !== 0 || event.target.closest('a, button')) return;
    pointerId = event.pointerId;
    holdAt = performance.now();
    wake();
  });
  addEventListener('pointerup', (event) => { if (event.pointerId === pointerId) release(); });
  addEventListener('pointercancel', release);
  addEventListener('blur', release);
  desktop.addEventListener('change', configureDots);
  reduced.addEventListener('change', configureDots);
  desktop.addEventListener('change', configure);
  reduced.addEventListener('change', configure);
  configure();
})();
