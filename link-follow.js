(() => {
  const selector = '.header-cta, .site-menu__cta, .link-more, .cta-arrow, .site-footer__grid a:not(.site-footer__logo), .site-footer__bottom a';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 360;
  const replaying = new WeakSet();

  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link?.matches(selector) || replaying.has(link) || reducedMotion.matches ||
        event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download')) return;

    event.preventDefault();
    event.stopPropagation();
    if (link.classList.contains('is-following')) return;

    let fallback;
    const complete = () => {
      clearTimeout(fallback);
      link.removeEventListener('animationend', onAnimationEnd);
      link.classList.remove('is-following');
      if (link.target === '_blank') {
        const tab = window.open('about:blank', '_blank');
        if (tab) {
          tab.opener = null;
          tab.location.replace(link.href);
        } else {
          window.location.assign(link.href);
        }
        return;
      }
      replaying.add(link);
      try {
        link.click();
      } finally {
        replaying.delete(link);
      }
    };
    const onAnimationEnd = event => {
      if (event.animationName === 'follow-underline') complete();
    };
    link.style.setProperty('--follow-duration', duration + 'ms');
    link.addEventListener('animationend', onAnimationEnd);
    link.classList.add('is-following');
    fallback = setTimeout(complete, duration + 120);
  }, true);
})();
