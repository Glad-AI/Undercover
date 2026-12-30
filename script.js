/* ============================================
   UnderCovers Curaçao — script.js
   ============================================ */

/* --- Smooth scrolling (Lenis) ---
   Smooths the mouse wheel and trackpad. Touch keeps the phone's own scrolling,
   and visitors who ask for reduced motion get no smoothing. */
const lenis = window.Lenis ? new Lenis({ autoRaf: true }) : null;

/* --- Sticky nav --- */
const nav = document.getElementById('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', window.scrollY > 60);
}, { passive: true });

/* --- Mobile hamburger --- */
const navToggle = document.getElementById('navToggle');
const navLinks  = document.getElementById('navLinks');

navToggle.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});

// Close mobile nav on link click
navLinks.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => navLinks.classList.remove('open'));
});

/* --- Hero background video: subtle zoom on load + autoplay resilience --- */
const heroVideo = document.getElementById('heroVideo');
if (heroVideo) {
  window.addEventListener('load', () => {
    setTimeout(() => heroVideo.classList.add('loaded'), 50);
  });

  // Mobile browsers only honour autoplay when muted + playsinline, and some
  // still refuse until the element is explicitly played. Retry quietly at
  // each point the element becomes more ready. There is deliberately no
  // play button: if iOS blocks autoplay (Low Power Mode, some cellular
  // cases) the element simply holds its own first frame.
  const playHero = () => {
    heroVideo.muted = true;               // an unmuted video is refused outright
    const p = heroVideo.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  };
  playHero();
  ['loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough'].forEach(ev =>
    heroVideo.addEventListener(ev, playHero)
  );
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) playHero();
  });

  // Last resort, entirely invisible: if playback was blocked, the first
  // gesture anywhere on the page starts it. No UI, nothing to tap on the
  // video itself.
  const kick = () => {
    if (heroVideo.paused) playHero();
    if (!heroVideo.paused) {
      ['touchstart', 'pointerdown', 'scroll'].forEach(ev =>
        window.removeEventListener(ev, kick)
      );
    }
  };
  ['touchstart', 'pointerdown', 'scroll'].forEach(ev =>
    window.addEventListener(ev, kick, { passive: true })
  );
}

/* --- Scroll fade-in animations --- */
const fadeEls = document.querySelectorAll('.fade-in');

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

fadeEls.forEach(el => observer.observe(el));

/* --- Why section photo: opens like louvres, then drifts with the scroll --- */
const whyPhoto = document.getElementById('whyPhoto');
if (whyPhoto) {
  observer.observe(whyPhoto);

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const whyImg = whyPhoto.querySelector('img');
    const drift = () => {
      const r = whyPhoto.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      // -1 as it enters from below, 1 as it leaves at the top
      const t = 1 - 2 * r.bottom / (window.innerHeight + r.height);
      whyImg.style.setProperty('--drift', (t * r.height * 0.055).toFixed(1) + 'px');
    };
    window.addEventListener('scroll', drift, { passive: true });
    window.addEventListener('resize', drift);
    drift();
  }
}

/* --- FAQ accordion --- */
document.querySelectorAll('.faq-question').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const isOpen = item.classList.contains('open');

    // Close all
    document.querySelectorAll('.faq-item.open').forEach(el => el.classList.remove('open'));

    // Open clicked if it was closed
    if (!isOpen) item.classList.add('open');
  });
});

/* --- Gallery lightbox --- */
const lightbox     = document.getElementById('lightbox');
const lightboxImg  = document.getElementById('lightboxImg');
const lightboxClose = document.getElementById('lightboxClose');

if (lightbox) {
  document.querySelectorAll('.gallery-item').forEach(item => {
    item.addEventListener('click', () => {
      lightboxImg.src = item.dataset.src;
      lightboxImg.alt = item.querySelector('img').alt;
      lightbox.classList.add('open');
      document.body.style.overflow = 'hidden';
      if (lenis) lenis.stop();
    });
  });

  function closeLightbox() {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
    if (lenis) lenis.start();
    // Small delay before clearing src so close animation isn't jarring
    setTimeout(() => { lightboxImg.src = ''; }, 300);
  }

  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', e => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeLightbox();
  });
}

/* --- Before & after comparison --- */
const compare = document.getElementById('compare');
if (compare) {
  const stage   = compare.querySelector('.compare-stage');
  const frame   = document.getElementById('compareFrame');
  const handle  = document.getElementById('compareHandle');
  const before  = compare.querySelector('.compare-before');
  const after   = compare.querySelector('.compare-after');
  const caption = document.getElementById('compareCaption');
  const count   = document.getElementById('compareCount');
  const thumbs  = [...compare.querySelectorAll('.compare-thumb')];
  let pos = 50, current = 0, wanted = 0, sweep = 0;

  const setPos = value => {
    pos = Math.min(100, Math.max(0, value));
    frame.style.setProperty('--pos', pos + '%');
    frame.classList.toggle('at-start', pos < 18);
    frame.classList.toggle('at-end', pos > 82);
    handle.setAttribute('aria-valuenow', Math.round(pos));
    handle.setAttribute('aria-valuetext', Math.round(pos) + '% before');
  };
  const stopSweep = () => { cancelAnimationFrame(sweep); };

  /* Dragging, or tapping anywhere on the photo */
  const follow = e => {
    const r = frame.getBoundingClientRect();
    setPos((e.clientX - r.left) / r.width * 100);
  };
  let dragging = false, sideways = false, startX = 0, startY = 0;
  frame.addEventListener('pointerdown', e => {
    if (e.button) return;
    stopSweep();
    dragging = true;
    frame.setPointerCapture(e.pointerId);
    // On touch, wait for a sideways move or a tap so scrolling past
    // the photo does not make the handle jump.
    sideways = e.pointerType === 'mouse';
    startX = e.clientX;
    startY = e.clientY;
    if (sideways) follow(e);
  });
  frame.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = Math.abs(e.clientX - startX);
    if (!sideways && dx > 4 && dx > Math.abs(e.clientY - startY)) sideways = true;
    if (sideways) follow(e);
  });
  frame.addEventListener('pointerup', e => { if (dragging) follow(e); dragging = false; });
  frame.addEventListener('pointercancel', () => { dragging = false; });

  handle.addEventListener('keydown', e => {
    const next = {
      ArrowLeft: pos - 5, ArrowDown: pos - 5,
      ArrowRight: pos + 5, ArrowUp: pos + 5,
      PageDown: pos - 20, PageUp: pos + 20,
      Home: 0, End: 100
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    stopSweep();
    setPos(next);
  });

  /* Switching project: swap only once both photos are ready, so a before
     is never shown over the wrong after. */
  const load = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = reject;
    img.src = src;
  });
  const show = i => {
    wanted = (i + thumbs.length) % thumbs.length;
    const target = wanted;
    const d = thumbs[target].dataset;
    const base = 'images/compare/' + d.name;
    Promise.all([load(base + '-before.jpg'), load(base + '-after.jpg')]).then(() => {
      if (target !== wanted) return;
      stopSweep();
      current = target;
      before.src = base + '-before.jpg';
      after.src = base + '-after.jpg';
      before.alt = 'Before: ' + d.scene + ', uncovered';
      after.alt = 'After: ' + d.scene + ', fitted with UnderCovers aluminum covers';
      frame.style.setProperty('--w', d.w);
      frame.style.setProperty('--h', d.h);
      stage.style.setProperty('--photo', "url('" + base + "-after.jpg')");
      caption.textContent = d.caption;
      count.textContent = (current + 1) + ' / ' + thumbs.length;
      thumbs.forEach((t, n) => t.setAttribute('aria-pressed', n === current));
      setPos(50);
    }).catch(() => { if (target === wanted) wanted = current; });
  };
  thumbs.forEach((t, i) => t.addEventListener('click', () => show(i)));
  document.getElementById('comparePrev').addEventListener('click', () => show(wanted - 1));
  document.getElementById('compareNext').addEventListener('click', () => show(wanted + 1));

  /* One short sweep the first time it is seen, to show that it moves */
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const hint = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      hint.disconnect();
      if (dragging || pos !== 50) return;
      let start;
      const step = now => {
        start = start || now;
        const t = Math.min(1, (now - start) / 2200);
        setPos(50 + Math.sin(t * Math.PI * 2) * 28 * (1 - t * 0.3));
        if (t < 1) sweep = requestAnimationFrame(step); else setPos(50);
      };
      sweep = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    hint.observe(frame);
  }
}

/* --- Smooth scroll for anchor links --- */
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', e => {
    const target = document.querySelector(anchor.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    const offset = nav.offsetHeight + 8;
    const top = target.getBoundingClientRect().top + window.scrollY - offset;
    if (lenis) lenis.scrollTo(top, { duration: 1.2 });
    else window.scrollTo({ top, behavior: 'smooth' });
  });
});
