/* Сайт всегда открывается с главного экрана: без восстановления прокрутки и без перехода по #якорю из адреса */
(function () {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  /* тяжёлая подготовка других блоков (3D, блокнот) ждёт, пока на первом экране допишется надпись, — иначе она дёргается */
  var heroAt = performance.now() + 5200;
  window.afterHero = function (fn) { setTimeout(fn, Math.max(0, heroAt - performance.now())); };
  /* ScrollTrigger при обновлении возвращает браузеру прежнее «восстанавливать прокрутку» — закрепляем «вручную» и у него */
  var keepManual = function () { try { if (window.gsap && window.ScrollTrigger) { window.gsap.registerPlugin(window.ScrollTrigger); window.ScrollTrigger.clearScrollMemory('manual'); } } catch (e) {} history.scrollRestoration = 'manual'; };
  keepManual(); window.addEventListener('load', keepManual);
  /* идёт ли сейчас прокрутка: фоновые анимации на это время замирают — прокрутка остаётся плавной */
  window.__scrollT = 0;
  window.addEventListener('scroll', function () { window.__scrollT = performance.now(); }, { passive: true });
  window.isScrolling = function () { return performance.now() - window.__scrollT < 200; };
  var toTop = function () { if (location.hash) return; window.scrollTo(0, 0); if (window.lenis) window.lenis.scrollTo(0, { immediate: true, force: true }); };
  toTop();

  /* Окно перешло через границу «телефон / компьютер» (открыли узким и растянули или наоборот):
     блоки собраны под другую раскладку — страницы кейса легли бы друг на друга, закрепления не сработали бы.
     Перезагружаем страницу и возвращаемся к тому же блоку. */
  var KEY = 'lud-return';
  var back = null;
  try { back = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
  if (back) {
    window.addEventListener('load', function () {
      var go = function () {
        var el = document.getElementById(back);
        if (!el) return;
        var st = window.ScrollTrigger && window.ScrollTrigger.getAll().filter(function (t) { return t.trigger === el && t.pin; })[0];
        var y = st ? st.start : el.getBoundingClientRect().top + window.pageYOffset;   // закреплённый блок — с его первой страницы
        if (window.lenis) window.lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
      };
      /* раскладка дозревает по мере загрузки картинок — подравниваемся, пока человек сам не начал крутить */
      var userMoved = false, tries = 0;
      ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { userMoved = true; }, { once: true, passive: true }); });
      var loop = function () { if (userMoved || tries++ > 16) return; go(); setTimeout(loop, 250); };
      setTimeout(loop, 150);
    });
  }
  var bp = window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)');
  var was = bp.matches, bpTimer = null, here = '', hereTick = false;
  /* какой блок сейчас на экране — запоминаем заранее: после растягивания окна раскладка уже другая */
  window.addEventListener('scroll', function () {
    if (hereTick || bp.matches !== was) return;
    hereTick = true;
    requestAnimationFrame(function () {
      hereTick = false;
      var mid = window.innerHeight / 2;
      document.querySelectorAll('main section[id], .site-footer')   /* закреплённые блоки завёрнуты в pin-spacer */.forEach(function (s) {
        var r = s.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) here = s.id;
      });
    });
  }, { passive: true });
  var onBp = function () {
    clearTimeout(bpTimer);
    bpTimer = setTimeout(function () {
      if (bp.matches === was) return;
      try { if (here) sessionStorage.setItem(KEY, here); } catch (e) {}
      location.reload();
    }, 350);
  };
  if (bp.addEventListener) bp.addEventListener('change', onBp); else if (bp.addListener) bp.addListener(onBp);
})();
(function () {
  'use strict';
  /* Типограф: предлоги и союзы переносятся вместе со следующим словом */
  var SHORT = 'а|в|во|и|к|о|об|от|до|по|за|из|у|с|со|не|ни|но|на|для|без|как|где|что|чтобы|через|или|при|под|над|про|я|мы|вы';
  var re = new RegExp('(^|[\\s\\u00a0(«"—])(' + SHORT + ')\\s+', 'gi');
  var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
  while ((n = tw.nextNode())) {
    if (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue;
    n.nodeValue = n.nodeValue.replace(re, function (m, p, w) { return p + w + ' '; })
                             .replace(re, function (m, p, w) { return p + w + ' '; });
  }
})();

document.documentElement.classList.replace('no-js', 'js');

/* Единое появление заголовков и подзаголовков на всём сайте — как надпись на первом экране:
   буквы по одной выплывают снизу из лёгкого размытия, одинаковым шагом и одинаковой плавностью.
   rtSplit(el) — разбить на буквы (слова не рвутся, неразрывные пробелы склеивают слова),
   rtPlay(el, задержка) — проиграть (повторно — с начала), rtReset(el) — спрятать снова.
   Заголовки, которые не ведёт своя сцена блока, проигрываются сами, когда показались на экране. */
(function () {
  'use strict';
  var split = function (el) {
    if (el.classList.contains('rt')) return;
    var i = 0;
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) {
          if (n.classList.contains('cap')) { n.classList.add('ch'); n.style.setProperty('--i', i++); return; }
          if (/^(BR|CANVAS|SVG|IMG)$/i.test(n.tagName)) return;
          walk(n); return;
        }
        if (n.nodeType !== 3 || !n.nodeValue) return;
        var frag = document.createDocumentFragment(), w = null, glue = false;
        n.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            if (part.indexOf('\u00a0') > -1 && w) { w.appendChild(document.createTextNode('\u00a0')); glue = true; }
            else { frag.appendChild(document.createTextNode(' ')); w = null; glue = false; }
            return;
          }
          if (!(glue && w)) { w = document.createElement('span'); w.className = 'w'; frag.appendChild(w); }
          glue = false;
          Array.from(part).forEach(function (c) { var s = document.createElement('span'); s.className = 'ch'; s.textContent = c; s.style.setProperty('--i', i++); w.appendChild(s); });
        });
        node.replaceChild(frag, n);
      });
    };
    walk(el);
    el.classList.add('rt');
  };
  window.rtSplit = split;
  window.rtPlay = function (el, delay) {
    if (!el) return;
    split(el);
    el.style.setProperty('--rt-d', (delay || 0) + 's');
    el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in');
  };
  window.rtReset = function (el) { if (el) el.classList.remove('is-in'); };
  /* заголовки, которые ведут сцены блоков (они сами вызывают rtPlay в нужный момент) */
  var managed = '.story__title, .story__note, .case__title, .case__kicker, .talk__title, .show__title, .show__sub, .show__kicker, .sites__title, .sites__sub';
  /* заголовки, которые проигрываются сами при появлении на экране */
  var auto = '.works__title, .works__note p';
  document.querySelectorAll(managed).forEach(split);
  var list = Array.prototype.slice.call(document.querySelectorAll(auto));
  list.forEach(split);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); window.rtPlay(e.target, 0.1); } });
    }, { threshold: 0.4 });
    list.forEach(function (el) { io.observe(el); });
  } else list.forEach(function (el) { el.classList.add('is-in'); });
})();

/* Побуквенное появление надписей: каждая буква — свой span с порядковым номером --i,
   слова не разрываются при переносе. Следующий абзац группы начинается с паузой. */
(function () {
  'use strict';
  document.querySelectorAll('.says, .apx__answer').forEach(function (group) {
    var i = 0, prev = null;
    group.querySelectorAll('.say__line, .apx__line').forEach(function (line) {
      var block = line.closest('.say') || group;
      if (prev && block !== prev) i += group.classList.contains('says') ? 2 : 6;   // первый экран: вторая надпись продолжает тот же ровный ритм
      prev = block;
      Array.prototype.slice.call(line.childNodes).forEach(function (node) {
        if (node.nodeType === 1 && node.classList.contains('cap')) {
          node.classList.add('ch'); node.style.setProperty('--i', i++); return;
        }
        if (node.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        var w = null, glue = false;                            // \u0441\u043b\u043e\u0432\u0430, \u0441\u0432\u044f\u0437\u0430\u043d\u043d\u044b\u0435 \u043d\u0435\u0440\u0430\u0437\u0440\u044b\u0432\u043d\u044b\u043c \u043f\u0440\u043e\u0431\u0435\u043b\u043e\u043c, \u2014 \u043e\u0434\u043d\u043e\u0439 \u0433\u0440\u0443\u043f\u043f\u043e\u0439: \u043f\u0440\u0435\u0434\u043b\u043e\u0433 \u043d\u0435 \u043f\u043e\u0432\u0438\u0441\u043d\u0435\u0442
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            if (part.indexOf('\u00a0') > -1 && w) { w.appendChild(document.createTextNode('\u00a0')); glue = true; }
            else { frag.appendChild(document.createTextNode(part.indexOf('\u00a0') > -1 ? '\u00a0' : ' ')); w = null; glue = false; }
            return;
          }
          if (glue && w) {
            Array.from(part).forEach(function (c) {
              var s = document.createElement('span'); s.className = 'ch'; s.textContent = c;
              s.style.setProperty('--i', i++); w.appendChild(s);
            });
            glue = false; return;
          }
          w = document.createElement('span'); w.className = 'w';
          Array.from(part).forEach(function (c) {
            var s = document.createElement('span'); s.className = 'ch'; s.textContent = c;
            s.style.setProperty('--i', i++); w.appendChild(s);
          });
          frag.appendChild(w);
        });
        line.replaceChild(frag, node);
      });
    });
    group.classList.add('is-split');
  });
})();

/* Параллакс в духе Osmo: слоям с data-parallax="layer" внутри data-parallax="trigger"
   задаётся смещение от data-parallax-start до data-parallax-end (в % своей высоты)
   за время прокрутки триггера. Плюс плавная прокрутка Lenis. */
(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);

  if (window.Lenis && !window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)').matches) {
    var lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    window.lenis = lenis; // нужен меню для плавного перехода к блокам
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(250, 33); // после долгого кадра анимации не «прыгают» вперёд, а чуть притормаживают
  }

  document.querySelectorAll('[data-parallax="trigger"]').forEach(function (trigger) {
    var layers = trigger.querySelectorAll('[data-parallax="layer"]');
    if (!layers.length) layers = [trigger];
    layers.forEach(function (layer) {
      var prop = layer.getAttribute('data-parallax-direction') === 'horizontal' ? 'xPercent' : 'yPercent';
      var start = parseFloat(layer.getAttribute('data-parallax-start') || '0');
      var end = parseFloat(layer.getAttribute('data-parallax-end') || '-20');
      var from = {}, to = { ease: 'none' };
      from[prop] = start; to[prop] = end;
      to.scrollTrigger = {
        trigger: trigger,
        start: 'clamp(' + (layer.getAttribute('data-parallax-scroll-start') || 'top top') + ')',
        end: layer.getAttribute('data-parallax-scroll-end') || 'bottom top',
        scrub: true
      };
      gsap.fromTo(layer, from, to);
    });
  });
  /* Глубина фото, как в nikonovphoto (Osmo Parallax Image Layers): слои уезжают с разной скоростью.
     Комната почти стоит на месте, надпись за головой отстаёт и гаснет, Людмила едет почти со страницей. */
  var stage = document.querySelector('.stage');
  var room = document.querySelector('[data-depth="room"]');
  var person = document.querySelector('[data-depth="person"]');
  var text = document.querySelector('[data-depth="text"]');
  var desktop = !window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)').matches;
  if (stage && room && person) {
    var tl = gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom top', scrub: true } });
    tl.to(room, { yPercent: desktop ? 70 : 18, ease: 'none', duration: 1 }, 0)
      .to(person, { yPercent: desktop ? 10 : 4, ease: 'none', duration: 1 }, 0);
    if (text && desktop) {
      tl.to(text, { yPercent: 40, ease: 'none', duration: 1 }, 0)
        .to(text, { opacity: 0, ease: 'power1.in', duration: 0.6 }, 0);
    }

    /* На компьютере главная — один экран без прокрутки, поэтому слои отзываются на курсор:
       комната почти стоит, Людмила смещается сильнее, тексты — сильнее всего */
    if (desktop && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var depth = [
        { el: room, k: 10 },
        { el: document.querySelector('[data-depth="text"]'), k: 16 },
        { el: person, k: 30 }
      ].filter(function (d) { return d.el; }).map(function (d) {
        return {
          k: d.k,
          x: gsap.quickTo(d.el, 'x', { duration: 1.2, ease: 'power3.out' }),
          y: gsap.quickTo(d.el, 'y', { duration: 1.2, ease: 'power3.out' })
        };
      });
      var move = function (nx, ny) { depth.forEach(function (d) { d.x(nx * d.k); d.y(ny * d.k * .6); }); };
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        move((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5);
      });
      stage.addEventListener('pointerleave', function () { move(0, 0); });
    }
  }

  /* Портрет во втором блоке: снимок чуть увеличен и плывёт внутри квадрата */
  document.querySelectorAll('[data-inner-parallax]').forEach(function (img) {
    gsap.fromTo(img, { yPercent: -6, scale: 1.14 }, { yPercent: 6, scale: 1.14, ease: 'none',
      scrollTrigger: { trigger: img.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* Второй блок: карточки стоят ровно по общим линиям, двигаются только снимки внутри —
     фон-фото второй карточки плывёт медленнее страницы, как и портрет */
  var bg = document.querySelector('.tile__bg');
  if (bg) gsap.fromTo(bg, { yPercent: -2.5 }, { yPercent: 2.5, ease: 'none',
    scrollTrigger: { trigger: bg.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });

})();

/* Третий блок: кольцо из плашек с работами — Round Carousel (Originkit), без React.
   Кольцо медленно крутится само, его можно потянуть мышью или пальцем (с инерцией),
   изнанка плашек приглушена. Пока блок вне экрана — анимация на паузе. */
(function () {
  'use strict';
  var stage = document.querySelector('[data-works]');
  if (!stage) return;
  var ring = stage.querySelector('.works__ring');
  var items = ring.querySelectorAll('.works__item');
  var count = items.length;
  if (!count) return;

  var SPEED = .5, SENSITIVITY = 3.5, GAP = 0.34; // 3° в секунду
  var degPerSec = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SPEED * 6;
  var radius = 0, rotY = 0, vel = 0, last = 0, raf = 0, visible = false, flat = false, checked = false;
  var drag = { active: false, x: 0, y: 0, decided: false, horizontal: false };
  var angles = [], previewItems = Array.from(items).filter(function (item) { return item.hasAttribute("data-live-preview"); });
  var ratios = Array.prototype.map.call(items, function (el) { return parseFloat(el.getAttribute('data-ratio')) || 0.75; });

  /* Симметрия: широкие плашки (экраны сайтов, 16:9) стоят на кольце через равные углы
     (при четырёх — ровно через 90°), а обычные карточки между ними разложены с равными зазорами.
     Радиус — из общей длины всех плашек с зазорами. */
  var geometry = function (h) {
    var widths = ratios.map(function (r) { return h * r; });
    var total = widths.reduce(function (s, w) { return s + w + h * GAP; }, 0);
    var R = total / (2 * Math.PI);
    var deg = function (len) { return len / R * 180 / Math.PI; };
    var angles = [], anchors = [];
    ratios.forEach(function (r, i) { if (r > 1.2) anchors.push(i); });
    if (anchors.length < 2) {
      var arc = 0;
      widths.forEach(function (w, i) { angles[i] = deg(arc + (w + h * GAP) / 2); arc += w + h * GAP; });
    } else {
      var step = 360 / anchors.length;
      anchors.forEach(function (ai, k) {
        var next = anchors[(k + 1) % anchors.length];
        var base = k * step;
        angles[ai] = base;
        var between = [];
        for (var i = (ai + 1) % count; i !== next; i = (i + 1) % count) between.push(i);
        var used = widths[ai] / 2 + widths[next] / 2 + between.reduce(function (s, i) { return s + widths[i]; }, 0);
        var gap = ((step / 180 * Math.PI * R) - used) / (between.length + 1);
        var pos = widths[ai] / 2 + gap;
        between.forEach(function (i) { angles[i] = base + deg(pos + widths[i] / 2); pos += widths[i] + gap; });
      });
    }
    return { widths: widths, R: R, angles: angles };
  };

  /* Самая широкая проекция кольца на экран при любом повороте (с учётом перспективы) */
  var PERSPECTIVE = 3000;
  var halfExtent = function (g) {
    var m = 0;
    for (var t = 0; t < 360; t += 2) {
      g.angles.forEach(function (a0, i) {
        var a = (a0 + t) * Math.PI / 180, e = g.widths[i] / 2;
        [-e, e].forEach(function (ex) {
          var x = ex * Math.cos(a) + g.R * Math.sin(a);
          var z = -ex * Math.sin(a) + g.R * Math.cos(a) - g.R;
          if (PERSPECTIVE - z > 1) m = Math.max(m, Math.abs(x * PERSPECTIVE / (PERSPECTIVE - z)));
        });
      });
    }
    return m;
  };

  /* Самая высокая проекция по вертикали с учётом наклона колеса (rotateX −10°):
     задний ряд поднимается — он не должен заходить на заголовок */
  var TILT = -10 * Math.PI / 180;
  var vertical = function (g, h) {
    var up = 0, down = 0;
    for (var t = 0; t < 360; t += 6) {
      g.angles.forEach(function (a0) {
        var a = (a0 + t) * Math.PI / 180;
        var z = g.R * Math.cos(a) - g.R;
        [-h / 2, h / 2].forEach(function (y) {
          var y2 = y * Math.cos(TILT) - z * Math.sin(TILT);
          var z2 = y * Math.sin(TILT) + z * Math.cos(TILT);
          if (PERSPECTIVE - z2 > 1) { var p = y2 * PERSPECTIVE / (PERSPECTIVE - z2); up = Math.max(up, -p); down = Math.max(down, p); }
        });
      });
    }
    return { up: up, down: down };
  };

  /* Подбор высоты плашек: кольцо целиком помещается между полями и по высоте сцены */
  var layout = function () {
    if (flat) return;
    var availW = stage.clientWidth, availH = stage.clientHeight;
    /* на телефоне кольцо целиком было бы крошечным — там оно шире экрана, видны 3–4 передние работы */
    var spread = stage.clientWidth < 700 ? 2.4 : 1;
    var lo = 20, hi = availH;
    for (var n = 0; n < 12; n++) {
      var mid = (lo + hi) / 2;
      var gm = geometry(mid);
      var v = vertical(gm, mid);
      if (halfExtent(gm) * 2 <= availW * spread && v.up + v.down <= availH) lo = mid; else hi = mid;
    }
    var h = Math.floor(lo);
    ring.style.height = h + 'px';
    /* задний ряд поднят наклоном — сдвигаем колесо так, чтобы его видимая фигура стояла
       ровно посередине между заголовком и кнопкой */
    var vv = vertical(geometry(h), h);
    stage.querySelector('.works__tilt').style.translate = '0 ' + ((vv.up - vv.down) / 2) + 'px';
    var g = geometry(h);
    radius = g.R;
    angles = g.angles;
    items.forEach(function (el, i) {
      var w = g.widths[i];
      el.style.width = w + 'px';
      el.style.marginLeft = (-w / 2) + 'px';
      el.style.transform = 'rotateY(' + g.angles[i] + 'deg) translateZ(' + radius + 'px)';
    });
    apply();
  };
  var apply = function () {
    ring.style.transform = 'translateZ(' + (-radius) + 'px) rotateY(' + rotY + 'deg)';
    var front = null, nearest = 38;
    var sides = [];
    previewItems.forEach(function (item) {
      var index = Array.prototype.indexOf.call(items, item);
      var angle = Math.abs(((rotY + angles[index] + 180) % 360 + 360) % 360 - 180);
      if (item.hasAttribute('data-preview-side')) {
        if (angle <= 74) sides.push(item.dataset.livePreview);
      } else if (angle < nearest) {
        front = item;
        nearest = angle;
      }
    });
    var active = sides.length ? sides.join(' ') : front ? front.dataset.livePreview : '';
    if (stage.dataset.activePreview !== active) stage.dataset.activePreview = active;
  };

  var tick = function (now) {
    if (!visible) { raf = 0; return; }
    if (!drag.active && window.isScrolling()) {
      last = 0;
      raf = requestAnimationFrame(tick);
      return;
    }
    var dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    if (!drag.active) {
      if (Math.abs(vel) > 0.01) { rotY += vel * dt; vel *= Math.exp(-4 * dt); }
      else { rotY += degPerSec * dt; }
    }
    apply();
    raf = visible ? requestAnimationFrame(tick) : 0;
  };
  var start = function () { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };

  /* тянем по горизонтали; вертикальное движение пальца оставляем прокрутке страницы */
  stage.addEventListener('pointerdown', function (e) {
    if (flat) return;
    drag = { active: true, x: e.clientX, y: e.clientY, decided: e.pointerType === 'mouse', horizontal: e.pointerType === 'mouse' };
    vel = 0;
    if (drag.horizontal) { stage.setPointerCapture(e.pointerId); stage.classList.add('is-dragging'); }
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag.active) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.decided) {
      if (Math.abs(dx) + Math.abs(dy) < 6) return;
      drag.decided = true; drag.horizontal = Math.abs(dx) > Math.abs(dy);
      if (!drag.horizontal) { drag.active = false; return; }
      stage.setPointerCapture(e.pointerId); stage.classList.add('is-dragging');
    }
    drag.x = e.clientX; drag.y = e.clientY;
    var k = 0.1 * SENSITIVITY;
    rotY += dx * k; vel = Math.max(-65, Math.min(65, dx * k * 45));
  });
  var end = function (e) {
    if (stage.hasPointerCapture && stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    drag.active = false; stage.classList.remove('is-dragging');
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  window.addEventListener('resize', function () { if (checked && !flat) layout(); });
  if ('IntersectionObserver' in window) {
    var wheelObserver = new IntersectionObserver(async function (entries) {
      visible = entries[0].isIntersecting;
      if (!visible || flat) return;
      if (!checked) {
        flat = (await window.portfolioHasFast3D()) === false;
        checked = true;
        if (flat) {
          stage.classList.add('is-flat');
          ring.tabIndex = 0;
          ring.setAttribute('aria-label', 'Работы, горизонтальная галерея');
          wheelObserver.disconnect();
          return;
        }
        layout();
      }
      if (visible) start();
    }, { rootMargin: '100px' });
    wheelObserver.observe(stage);
  } else { checked = true; layout(); visible = true; start(); }
})();

/* Четвёртый блок «Мой подход»: блокнот на кольцах (notebook.js). Каждая сцена — разворот блокнота;
   сцены сменяются перелистыванием страниц. Вместе со сценой плавно меняются цвета блока, заголовок из частиц
   и счётчик. Развороты листаются сами каждые 6,5 секунды (курсор над блокнотом — пауза); стрелки и клик по правой странице — дальше,
   по левой — назад. Телефон: разворот сверху вниз (что не так — на кольцах — как решаю я), листается сам, стрелками и касанием. */
(function () {
  'use strict';
  var root = document.querySelector('[data-approach]');
  if (!root || !window.gsap) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stacked = window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)').matches;
  var frame = root.closest('.approach__frame');
  var section = root.closest('.approach');
  var cur = frame.querySelector('.apx__cur');
  var bookEl = root.querySelector('[data-book]');
  var SCENES = root.querySelectorAll('.apx__scene').length || 4;
  var STEPS = SCENES;                                        // шаг — разворот (сцена) и на компьютере, и на телефоне
  var sceneOf = function (s) { return s; };
  /* у каждой сцены своя пара цветов: фон блока и текст */
  var THEMES = [
    { bg: '#A1998F', ink: '#182C31' },
    { bg: '#C8BDAB', ink: '#182C31' },
    { bg: '#6F7B74', ink: '#F1ECE4' },
    { bg: '#1A2C30', ink: '#E8DCC8' }
  ];
  var theme = function (i) { return THEMES[i % THEMES.length]; };
  var step = 0, busy = false, over = false, inView = false;
  gsap.set(section, { '--bg': theme(0).bg, '--ink': theme(0).ink });

  var book = function () { return window.approachBook; };
  var go = function (dir) {
    if (busy) return;
    var next = (step + dir + STEPS) % STEPS;                  // по кругу: после четвёртого — снова первый
    if (next === step) return;
    busy = true;
    var was = sceneOf(step);
    step = next;
    var sc = sceneOf(step);
    if (book()) book().show(step);
    if (sc !== was) {
      gsap.to(section, { '--bg': theme(sc).bg, '--ink': theme(sc).ink, duration: reduce ? 0.01 : 1.1, ease: 'power2.inOut' });
      if (window.approachTitleReform) window.approachTitleReform(); /* заголовок из частиц пересобирается новым цветом */
      if (window.approachBgReform) window.approachBgReform();
      if (cur) cur.textContent = String(sc + 1).padStart(2, '0');
    }
    /* лист переворачивается около секунды — до этого новую смену не начинаем */
    setTimeout(function () {
      busy = false;
      if (pinned && wanted !== step) go(wanted > step ? 1 : -1);   /* прокрутили дальше, пока лист переворачивался — догоняем */
    }, reduce ? 50 : 1050);
  };

  var nav = function (dir) { go(dir); restart(); };
  frame.querySelector('.js-next')?.addEventListener('click', function () { nav(1); });
  frame.querySelector('.js-prev')?.addEventListener('click', function () { nav(-1); });
  /* клик по блокноту: правая половина — дальше, левая — назад (на телефоне — всегда дальше) */
  if (bookEl) {
    bookEl.addEventListener('click', function (e) {
      if (stacked) { nav(1); return; }                         // телефон: касание блокнота — следующий разворот
      var hit = e.target.closest('[data-leafthrough-hit-area]');
      if (!hit) return;                                        // только по самим страницам
      var r = hit.getBoundingClientRect();
      var dir = stacked || e.clientX > r.left + r.width / 2 ? 1 : -1;
      if (pinned) jump(dir); else nav(dir);
    });
  }
  root.addEventListener('mouseenter', function () { over = true; });
  root.addEventListener('mouseleave', function () { over = false; });

  var timer = 0;
  /* развороты листаются сами — каждые 3,5 секунды, пока блок на экране; курсор над блокнотом — ждём.
     Стрелки и клик по странице листают сразу, после них отсчёт начинается заново */
  var restart = function () { clearInterval(timer); timer = setInterval(function () { if (inView && !over && !reduce && !document.hidden) go(1); }, 3500); };
  if ('IntersectionObserver' in window) {
    var answer = frame.querySelector('.apx__answer');
    new IntersectionObserver(function (e) {
      inView = e[0].isIntersecting;
      if (inView && answer) answer.classList.add('is-in');
    }, { threshold: 0.4 }).observe(root);
  }
  /* компьютер: подпись «Я читаю бизнес — и сразу делаю то, что нужно» — ровно той же ширины, что «работаю иначе.» (без рукописной «Я») */
  var fitSub = function () {
    var ans = frame.querySelector('.apx__answer'); if (!ans) return;
    var head = ans.querySelector('.apx__answer-head'), sub = ans.querySelector('.apx__answer-sub'), cap = head && head.querySelector('.cap');
    if (!head || !sub || !cap) return;
    if (window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)').matches) { sub.style.fontSize = ''; sub.style.letterSpacing = ''; return; }
    sub.style.fontSize = ''; sub.style.letterSpacing = '';
    var hr = head.getBoundingClientRect(), cr = cap.getBoundingClientRect();
    var target = hr.right - cr.right - (parseFloat(getComputedStyle(cap).marginRight) || 0);
    var w = sub.getBoundingClientRect().width; if (!(w > 0 && target > 0)) return;
    sub.style.fontSize = (parseFloat(getComputedStyle(sub).fontSize) * target / w).toFixed(2) + 'px';
  };
  fitSub(); window.addEventListener('resize', fitSub); window.addEventListener('load', fitSub);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSub);
  restart();

  var wanted = 0, pinned = false, jump = function () {};   /* закрепления по прокрутке больше нет — развороты листаются сами */
})();

/* Заголовок «Мой подход» из частиц — по примеру VoXelo (CodePen, p5.js), переписан на чистый canvas.
   Около двух тысяч частиц-штрихов слетаются в надпись и оставляют тающие следы; когда собрались —
   проявляется настоящий текст, а частицы гаснут. При смене сцены частицы разлетаются и собираются
   заново уже новым цветом: цвет берётся из текущего цвета текста блока (он меняется вместе с фоном). */
(function () {
  'use strict';
  var title = document.querySelector('.approach__title');
  if (!title) return;
  var canvas = title.querySelector('.approach__particles');
  var textEl = title.querySelector('.approach__title-text');
  var section = title.closest('.approach');
  if (!canvas || !canvas.getContext || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  /* на компьютере заголовок обычный — частицы там летают крупно на заднем плане (код ниже) */
  if (!window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)').matches) return;
  var ctx = canvas.getContext('2d');
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  var color = '', W = 0, H = 0, padX = 0, padY = 0, targets = [], parts = [], raf = 0, calm = 0, started = false, scale = 1;
  var MAX = 1100; // меньше частиц — легче для телефона, надпись так же читается

  var rand = function (a, b) { return a + Math.random() * (b - a); };

  /* точки надписи: рисуем каждый символ тем же шрифтом и в том же месте, что и настоящий текст */
  var buildTargets = function () {
    padX = -canvas.offsetLeft; padY = -canvas.offsetTop;
    W = Math.ceil(textEl.offsetWidth + padX * 2); H = Math.ceil(textEl.offsetHeight + padY * 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var off = document.createElement('canvas'); off.width = W; off.height = H;
    var o = off.getContext('2d');
    var cr = canvas.getBoundingClientRect();
    var marker = document.createElement('span');
    marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    textEl.appendChild(marker);
    var baseY = marker.getBoundingClientRect().top - cr.top;
    marker.remove();
    var walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      var st = getComputedStyle(node.parentNode);
      o.font = st.fontStyle + ' ' + st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily;
      var upper = st.textTransform === 'uppercase';
      for (var i = 0; i < node.length; i++) {
        var ch = node.data[i];
        if (/\s/.test(ch)) continue;
        var range = document.createRange(); range.setStart(node, i); range.setEnd(node, i + 1);
        var rr = range.getBoundingClientRect();
        o.fillText(upper ? ch.toUpperCase() : ch, rr.left - cr.left, baseY);
      }
    }
    var fs = parseFloat(getComputedStyle(textEl).fontSize);
    scale = fs / 77;
    var step = Math.max(2, Math.round(fs / 24));
    var data = o.getImageData(0, 0, W, H).data, pts = [];
    for (var y = 0; y < H; y += step) for (var x = 0; x < W; x += step) if (data[(y * W + x) * 4 + 3] > 140) pts.push([x, y]);
    for (var k = pts.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)); var t = pts[k]; pts[k] = pts[j]; pts[j] = t; }
    targets = pts.slice(0, MAX);
  };

  var makeParts = function () {
    var s = Math.max(0.6, scale);
    parts = targets.map(function (t) {
      var x = rand(0, W), y = rand(-H * 0.5, H * 1.5);
      return { x: x, y: y, px: x, py: y, vx: 0, vy: 0, tx: t[0], ty: t[1],
        maxSpeed: rand(3, 10) * s, maxForce: rand(0.3, 0.8) * s, size: rand(0.6, 2.2) * s };
    });
  };

  var frame = function () {
    /* следы: каждый кадр стираем 28% нарисованного — фон блока просвечивает, как в примере */
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    var moving = 0;
    /* все штрихи — одним путём и одной заливкой: в десятки раз меньше работы для браузера */
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = 1.2 * Math.max(0.6, scale);
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var dx = p.tx - p.x, dy = p.ty - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var want = d < 40 ? p.maxSpeed * d / 40 : p.maxSpeed; // подлетая, тормозит
      var sx = dx / d * want - p.vx, sy = dy / d * want - p.vy;
      var sm = Math.sqrt(sx * sx + sy * sy);
      if (sm > p.maxForce) { sx = sx / sm * p.maxForce; sy = sy / sm * p.maxForce; }
      p.vx += sx; p.vy += sy;
      var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (v > p.maxSpeed) { p.vx = p.vx / v * p.maxSpeed; p.vy = p.vy / v * p.maxSpeed; }
      if (d < 40) { p.vx *= 0.9; p.vy *= 0.9; }
      p.x += p.vx; p.y += p.vy;
      if (d < 0.6 && v < 0.4) { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; }
      if (d > 1.5) moving++;
      if (v > 0.3) { ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); }
      p.px = p.x; p.py = p.y;
    }
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    for (var q = 0; q < parts.length; q++) { var pp = parts[q]; ctx.fillRect(pp.x - pp.size * 0.5, pp.y - pp.size * 0.5, pp.size, pp.size); }
    ctx.globalAlpha = 1;
    /* собрались — проявляем настоящий текст и гасим частицы */
    calm = moving < parts.length * 0.03 ? calm + 1 : 0;
    if (calm > 12) {
      title.classList.remove('is-particles');
      canvas.style.opacity = '0';
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  var run = function () {
    color = getComputedStyle(section).color; // цвет читаем один раз за запуск, а не каждый кадр
    canvas.style.opacity = '1';
    title.classList.add('is-particles');
    calm = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  };

  /* разлёт и сборка заново (вызывается при смене сцены) */
  window.approachTitleReform = function () {
    if (!started) return;
    var s = Math.max(0.6, scale);
    parts.forEach(function (p) {
      var a = rand(0, Math.PI * 2), f = rand(18, 45) * s;
      p.vx = Math.cos(a) * f; p.vy = Math.sin(a) * f;
    });
    run();
    setTimeout(function () { color = getComputedStyle(section).color; }, 600);
    setTimeout(function () { color = getComputedStyle(section).color; }, 1150);
  };

  var start = function () {
    if (started) return;
    started = true;
    buildTargets(); makeParts(); run();
  };
  var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(function () {
    title.classList.add('is-particles');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { start(); io.disconnect(); } }, { threshold: 0.6 });
      io.observe(title);
    } else start();
  });
  var rt = 0;
  window.addEventListener('resize', function () {
    if (!started) return;
    clearTimeout(rt);
    rt = setTimeout(function () {
      buildTargets();
      parts.forEach(function (p, i) { var t = targets[i % targets.length]; p.tx = t[0]; p.ty = t[1]; });
      run();
    }, 200);
  });
})();

/* Компьютер: крупное «МОЙ ПОДХОД» из частиц на заднем плане блока — как в примере VoXelo,
   частицы не замирают, а всё время кружат вокруг своих точек и оставляют тающие следы.
   Заголовок блока не трогаем. Цвет — текущий цвет текста блока (меняется вместе со сценой);
   при смене сцены надпись разлетается и собирается заново. На телефоне не работает —
   там частицы собирают сам заголовок (код выше). */
(function () {
  'use strict';
  var section = document.querySelector('.approach');
  var canvas = section && section.querySelector('.approach__bg');
  if (!canvas || !canvas.getContext) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var stacked = window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)');
  var ctx = canvas.getContext('2d');
  var dpr = 1; // фон полупрозрачный — чёткость ретины не нужна, а нагрузка вчетверо меньше
  var W = 0, H = 0, parts = [], targets = [], raf = 0, visible = false, built = false, color = '', tick = 0;
  var MAX = 1300;
  var rand = function (a, b) { return a + Math.random() * (b - a); };

  var build = function () {
    W = section.clientWidth; H = section.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var off = document.createElement('canvas'); off.width = W; off.height = H;
    var o = off.getContext('2d');
    /* надпись во всю ширину: рукописная «М» и «ОЙ ПОДХОД» прописными */
    var size = W * 0.135;
    var capFont = '400 ' + (size * 1.3) + 'px "Good Vibes Pro", "Great Vibes", cursive';
    var restFont = '500 ' + size + 'px Inter, system-ui, sans-serif';
    o.font = capFont; var capW = o.measureText('М').width;
    o.font = restFont; var restW = o.measureText('ОЙ ПОДХОД').width;
    var total = capW + size * 0.05 + restW;
    var k = Math.min(1, W * 0.94 / total);
    size *= k; capFont = '400 ' + (size * 1.3) + 'px "Good Vibes Pro", "Great Vibes", cursive'; restFont = '500 ' + size + 'px Inter, system-ui, sans-serif';
    o.font = capFont; capW = o.measureText('М').width;
    o.font = restFont; restW = o.measureText('ОЙ ПОДХОД').width;
    total = capW + size * 0.05 + restW;
    var x = (W - total) / 2, y = H * 0.06 + size * 0.78; // крупная надпись — вверху экрана
    o.fillStyle = '#000';
    o.font = capFont; o.fillText('М', x, y);
    o.font = restFont; o.fillText('ОЙ ПОДХОД', x + capW + size * 0.05, y);
    var step = Math.max(3, Math.round(size / 34));
    var data = o.getImageData(0, 0, W, H).data, pts = [];
    for (var yy = 0; yy < H; yy += step) for (var xx = 0; xx < W; xx += step) if (data[(yy * W + xx) * 4 + 3] > 140) pts.push([xx, yy]);
    for (var i = pts.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
    targets = pts.slice(0, MAX);
    var s = W / 1920;
    if (!parts.length) {
      parts = targets.map(function (t) {
        var px = t[0] + rand(-260, 260) * s, py = t[1] + rand(-220, 220) * s; // стартуют облаком вокруг букв
        return { x: px, y: py, px: px, py: py, vx: 0, vy: 0, tx: 0, ty: 0, a: rand(0, 6.283), r: rand(1.5, 6) * s, sp: rand(0.02, 0.06) * (Math.random() < .5 ? -1 : 1),
          maxSpeed: rand(4, 14) * s, maxForce: rand(0.4, 1) * s, size: rand(0.6, 2.4) * s };
      });
    }
    parts.forEach(function (p, i) { var t = targets[i % targets.length]; p.tx = t[0]; p.ty = t[1]; });
    built = true;
  };

  var frame = function () {
    raf = visible ? requestAnimationFrame(frame) : 0;
    /* фон рисуем каждый третий кадр — глазу незаметно, процессору втрое легче */
    if (tick++ % 3 !== 0 || window.isScrolling()) return;   // ~20 кадров в секунду и пауза на время прокрутки
    if (tick % 40 === 0 || !color) color = getComputedStyle(section).color;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = 1.4 * W / 1920;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.a += p.sp * 2;                               // точка-цель медленно кружит — частицы не замирают
      var gx = p.tx + Math.cos(p.a) * p.r, gy = p.ty + Math.sin(p.a) * p.r;
      var dx = gx - p.x, dy = gy - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var want = d < 40 ? p.maxSpeed * d / 40 : p.maxSpeed;
      var sx = dx / d * want - p.vx, sy = dy / d * want - p.vy;
      var sm = Math.sqrt(sx * sx + sy * sy);
      if (sm > p.maxForce) { sx = sx / sm * p.maxForce; sy = sy / sm * p.maxForce; }
      p.vx += sx; p.vy += sy;
      var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (v > p.maxSpeed) { p.vx = p.vx / v * p.maxSpeed; p.vy = p.vy / v * p.maxSpeed; }
      if (d < 40) { p.vx *= 0.9; p.vy *= 0.9; }
      p.x += p.vx * 2; p.y += p.vy * 2;              // шаг вдвое длиннее — скорость та же при 30 кадрах
      ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y);
      p.px = p.x; p.py = p.y;
    }
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    for (var q = 0; q < parts.length; q++) { var pp = parts[q]; ctx.fillRect(pp.x - pp.size * 0.6, pp.y - pp.size * 0.6, pp.size * 1.2, pp.size * 1.2); }
    ctx.globalAlpha = 1;
  };
  var start = function () {
    if (stacked.matches) return;
    if (!built) build();
    if (!raf) raf = requestAnimationFrame(frame);
  };

  window.approachBgReform = function () {
    if (!built || stacked.matches) return;
    var s = W / 1920;
    parts.forEach(function (p) { var a = rand(0, 6.283), f = rand(10, 30) * s; p.vx = Math.cos(a) * f; p.vy = Math.sin(a) * f; });
    setTimeout(function () { color = getComputedStyle(section).color; }, 600);
    setTimeout(function () { color = getComputedStyle(section).color; }, 1150);
  };

  var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(function () {
    /* рисуем, только когда блок действительно на экране: раньше фон крутился и за краем экрана (запас 100px),
       пока смотрели соседний блок, — это заметно грузило страницу */
    new IntersectionObserver(function (e) {
      visible = e[0].isIntersecting && e[0].intersectionRatio > 0.02;
      if (visible) start();
    }, { threshold: [0, 0.02, 0.2] }).observe(section);
  });
  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (!stacked.matches && built) build(); if (visible) start(); }, 200);
  });
})();

/* Шапка: подложка при прокрутке, бургер-меню, плавный переход к блокам */
(function () {
  'use strict';
  var header = document.querySelector('[data-header]');
  var menu = document.getElementById('site-menu');
  if (!header || !menu) return;
  var burger = header.querySelector('.burger');
  var scrim = document.querySelector('.menu-scrim');
  if (scrim) scrim.addEventListener('click', function () { setOpen(false); });
  var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 40); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var setOpen = function (open) {
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (open) { menu.hidden = false; requestAnimationFrame(function () { menu.classList.add('is-open'); }); }
    else { menu.classList.remove('is-open'); setTimeout(function () { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 700); }
    if (scrim) scrim.classList.toggle('is-on', open); /* окно поверх страницы, прокрутку не блокируем */
  };
  burger.addEventListener('click', function () { setOpen(burger.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { setOpen(false); burger.focus(); } });

  /* ссылки на блоки — плавно (через Lenis, если он есть) */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    var id = a.getAttribute('href');
    if (id.length < 2) return;
    a.addEventListener('click', function (e) {
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      var wasOpen = burger.getAttribute('aria-expanded') === 'true';
      if (wasOpen) setOpen(false);
      /* куда прокрутить: к началу блока (закреплённого — к началу его обёртки); если верхний текст блока
         оказался бы под шапкой — чуть выше, чтобы шапка его не закрывала */
      var where = function () {
        if (id === '#top') return 0;
        var host = target.parentElement && target.parentElement.classList.contains('pin-spacer') ? target.parentElement : target;
        var y = host.getBoundingClientRect().top + window.scrollY;
        if (host === target && !window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)').matches) {
          var top0 = target.getBoundingClientRect().top, first = Infinity;
          target.querySelectorAll('h2, h3, p, .about__count').forEach(function (el) {
            var r = el.getBoundingClientRect();
            if (r.height > 2 && r.width > 2) first = Math.min(first, r.top - top0);
          });
          var need = header.offsetHeight + 12 - first;
          if (need > 0 && first !== Infinity) y -= need;
        }
        return Math.max(0, y);
      };
      var goTo = function () {
        var y = where();
        if (window.lenis) window.lenis.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: 'smooth' });
      };
      wasOpen ? setTimeout(goTo, 350) : goTo();
    });
  });
})();

/* Цвет шапки следует заголовку блока, который находится под ней. */
(function () {
  'use strict';
  var header = document.querySelector('[data-header]');
  if (!header) return;
  var LIGHT = { ink: '#1A2C30', accent: '#A9502C', bg: '237, 232, 225' };
  var DARK = { ink: '#E8DCC8', accent: '#C9A27A', bg: '18, 31, 34' };
  var sections = Array.from(document.querySelectorAll('main section[id], .site-footer'));
  var heading = {
    top: '.say', experience: '#experience-title', works: '.works__title', talk: '.talk__title',
    show: '.show__title', gallery: '.dg__title', sites: '.sites__title',
  };
  var active, frame = 0;
  var mobile = matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)');
  var set = function (key, value) {
    if (header.style.getPropertyValue(key) !== value) header.style.setProperty(key, value);
  };
  var apply = function () {
    var light = false, ink = '', fill = '';
    if (active) {
      var style = getComputedStyle(active);
      var selector = heading[active.id];
      fill = style.backgroundColor;
      if (active.id === 'approach') {
        ink = style.color;
        var rgb = ink.match(/\d+(?:\.\d+)?/g);
        light = rgb && (.299 * rgb[0] + .587 * rgb[1] + .114 * rgb[2]) < 150;
      } else if (active.id === 'contacts') {
        light = true;
        ink = style.color;
      } else if (active.id === 'next-site') {
        light = true;
        ink = '#1A2B31'; // цвет заголовка во вложенном экране «Ваш сайт следующий»
      } else if (active.id === 'case') {
        light = active.getAttribute('data-page') === '1';
        selector = '.case__head .story__title';
        if (light) { ink = style.getPropertyValue('--ink').trim(); fill = '#FBF4E6'; }
      } else if (active.id === 'story') {
        light = active.classList.contains('is-grid');
        selector = light ? '.nowg__gtitle' : '.story__title';
      } else {
        light = active.id === 'works' || active.id === 'experience';
      }
      var title = selector && active.querySelector(selector);
      if (!ink && title) ink = getComputedStyle(title).color;
    }
    var worksHeader = mobile.matches && active && active.id === 'works';
    header.classList.toggle('is-works-mobile', Boolean(worksHeader));
    if (worksHeader) {
      var box = active.getBoundingClientRect();
      set('--works-header-image', getComputedStyle(active).backgroundImage);
      set('--works-header-size', box.width + 'px ' + box.height + 'px');
      set('--works-header-y', box.top + 'px');
    }
    var palette = light ? LIGHT : DARK;
    if (!fill || fill === 'transparent' || /rgba\(.*,\s*0\)$/.test(fill)) fill = 'rgb(' + palette.bg + ')';
    set('--hc', ink || palette.ink);
    set('--hc-accent', palette.accent);
    set('--hc-bg', palette.bg);
    set('--hc-fill', fill);
  };
  var update = function () {
    frame = 0;
    var y = header.offsetHeight / 2;
    active = sections.find(function (section) {
      var box = section.getBoundingClientRect();
      return box.top <= y && box.bottom > y;
    });
    apply();
  };
  var schedule = function () { if (!frame) frame = requestAnimationFrame(update); };
  var observer = new MutationObserver(function (entries) {
    if (entries.some(function (entry) { return entry.target === active; })) apply();
  });
  sections.forEach(function (section) {
    var attribute = { approach: 'style', story: 'class', case: 'data-page' }[section.id];
    if (attribute) observer.observe(section, { attributeFilter: [attribute] });
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule, { once: true });
  update();
})();

/* Блок «Мой путь» — 3D-сцена, см. story3d.js */

/* Доводка: если прокрутка остановилась и блок открыт не полностью — страница мягко подтягивается к ближайшему
   «правильному» положению: верх блока ровно по верху экрана, а в закреплённых блоках — к началу каждой их страницы
   («Мой подход» — сцены, «Дизайн продаёт» — «До» / «После»). Только на компьютере: на телефоне блоки длиннее экрана. */
(function () {
  'use strict';
  var stacked = window.matchMedia('(max-width: 1000px), (max-aspect-ratio: 7/5)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var snapping = false, timer = null, lastInput = 0;
  /* сколько «страниц» у закреплённого блока */
  var pagesOf = function (sec) {
    if (sec.classList.contains('approach')) return sec.querySelectorAll('.apx__scene').length || 1;
    if (sec.classList.contains('case')) return sec.querySelectorAll('.case__page').length || 1;
    return 1;
  };
  var points = function () {
    var list = [];
    var pins = window.ScrollTrigger ? window.ScrollTrigger.getAll().filter(function (t) { return t.pin; }) : [];
    document.querySelectorAll('main section[id], .site-footer').forEach(function (sec) {
      var st = pins.filter(function (t) { return t.trigger === sec; })[0];
      if (st) {
        var n = pagesOf(sec);
        if (n > 1) for (var i = 0; i < n; i++) list.push(st.start + (st.end - st.start) * i / (n - 1));   // начало каждой страницы
        else { list.push(st.start); list.push(st.end); }
      } else {
        list.push(sec.getBoundingClientRect().top + window.pageYOffset);
      }
    });
    return list;
  };
  var settle = function () {
    timer = null;
    if (snapping || document.hidden || document.documentElement.classList.contains("is-story-transition")) return;
    if (document.querySelector('.site-menu.is-open')) return;   // меню открыто — не трогаем
    if (performance.now() - lastInput < 120) { timer = setTimeout(settle, 140); return; }   // колесо ещё крутится
    var sites = document.getElementById('sites');
    var edge = sites && sites.getBoundingClientRect().top;
    if (edge > 2 && edge <= window.innerHeight * .55) {
      var top = window.scrollY + edge;
      snapping = true;
      if (window.lenis) {
        window.lenis.scrollTo(top, { duration: reduce ? .01 : .75 });
      } else {
        window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      }
      setTimeout(function () { snapping = false; }, 900);
      return;
    }
    if (stacked.matches || !window.lenis) return;
    /* по направлению прокрутки: стоило сдвинуться вперёд чуть больше, чем на шестую часть экрана, — доводим вперёд; иначе возвращаем */
    var y = window.pageYOffset, vh = window.innerHeight, dir = window.lenis.direction || 1;
    var pts = points().sort(function (p, q) { return p - q; }), behind = null, ahead = null;
    pts.forEach(function (p) { if (p <= y + 1) behind = p; else if (ahead === null) ahead = p; });
    if (behind === null || ahead === null) return;
    if (Math.abs(y - behind) < 2) return;                    // уже на месте
    if (ahead - behind > vh * 1.6) return;                   // длинный участок — не дёргаем
    var f = (y - behind) / (ahead - behind);
    var best = dir > 0 ? (f > 0.16 ? ahead : behind) : (f < 0.84 ? behind : ahead);
    var max = document.documentElement.scrollHeight - vh;
    best = Math.max(0, Math.min(max, best));
    snapping = true;
    window.lenis.scrollTo(best, { duration: reduce ? 0.01 : 0.75, easing: function (t) { return 1 - Math.pow(1 - t, 3); },
      onComplete: function () { snapping = false; } });
    setTimeout(function () { snapping = false; }, 1200);       // на всякий случай — не застрять в режиме доводки
  };
  var arm = function () {
    if (snapping) return;
    clearTimeout(timer); timer = setTimeout(settle, 220);       // доводим, когда прокрутка затихла
  };
  ['wheel', 'keydown', 'pointerdown'].forEach(function (ev) { window.addEventListener(ev, function () { lastInput = performance.now(); if (snapping && window.lenis) { snapping = false; } }, { passive: true }); });
  var hook = function () { if (window.lenis && window.lenis.on) window.lenis.on('scroll', arm); else window.addEventListener('scroll', arm, { passive: true }); };
  if (document.readyState === 'complete') hook(); else window.addEventListener('load', hook);
})();

/* Производительность: всё, что крутится бесконечно (парящие слова, покачивание телефона, пульсирующие стрелки),
   замирает, пока его блок не на экране, и продолжается, когда блок вернулся. Внешне ничего не меняется,
   но браузер больше не пересчитывает страницу ради невидимых блоков. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window)) return;
  var secs = Array.prototype.slice.call(document.querySelectorAll('main section[id], .site-footer'));
  var infiniteIn = function (sec) {
    if (!window.gsap) return [];
    return window.gsap.globalTimeline.getChildren(true, true, true).filter(function (t) {
      if (t.repeat() !== -1 || t.paused() || !t.isActive()) return false;
      var tg = t.targets ? t.targets() : [];
      return tg.length && tg[0] instanceof Element && sec.contains(tg[0]);
    });
  };
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var sec = e.target;
      if (e.isIntersecting) {
        sec.classList.remove('is-off');
        (sec._sleep || []).forEach(function (t) { t.resume(); });
        sec._sleep = null;
      } else {
        sec.classList.add('is-off');
        sec._sleep = infiniteIn(sec);
        sec._sleep.forEach(function (t) { t.pause(); });
      }
    });
  }, { rootMargin: '10% 0px' });
  secs.forEach(function (s) { io.observe(s); });
  /* анимация могла запуститься с задержкой, когда блок уже ушёл с экрана, — подбираем и её */
  setInterval(function () {
    if (document.hidden || !window.gsap) return;
    var offscreen = secs.filter(function (section) { return section.classList.contains('is-off'); });
    window.gsap.globalTimeline.getChildren(true, true, true).forEach(function (tween) {
      if (tween.repeat() !== -1 || tween.paused() || !tween.isActive()) return;
      var target = tween.targets && tween.targets()[0];
      if (!(target instanceof Element)) return;
      var section = offscreen.find(function (item) { return item.contains(target); });
      if (!section) return;
      tween.pause();
      (section._sleep ||= []).push(tween);
    });
  }, 1500);
})();

/* Проверка программного WebGL в воркере не блокирует прокрутку. */
window.portfolioHasFast3D = (function () {
  var cached;
  var source = document.currentScript.src;
  return function () {
    if (cached) return cached;
    cached = new Promise(function (resolve) {
      if (!window.OffscreenCanvas || !window.Worker) { resolve(true); return; }
      var worker = new Worker(new URL('gpu-check.js?v=1', source));
      var finish = function (fast) {
        clearTimeout(timeout);
        worker.terminate();
        resolve(fast);
      };
      var timeout = setTimeout(function () { finish(false); }, 1300);
      worker.onmessage = function (event) { finish(event.data === true); };
      worker.onerror = function () { finish(false); };
    }).catch(function () { return false; });
    return cached;
  };
})();
