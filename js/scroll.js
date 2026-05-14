/* ============================================
   scroll.js — hero title parallax + repeating reveal-on-scroll
   (video is CSS-pinned with position:fixed, so it stays still)
   ============================================ */

(function(){
  const heroContent = document.querySelector('.hero-content');

  let ticking = false;

  function onScroll(){
    if(ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const vh = window.innerHeight;

      /* dim video once user has clearly started scrolling */
      document.body.classList.toggle('scrolled', y > vh * 0.3);

      /* Hero title floats UP and fades as user scrolls down */
      if(heroContent){
        const t = Math.min(y * 0.55, 800);
        const fade = Math.max(0, 1 - y / (vh * 0.6));
        heroContent.style.transform = 'translateY(' + (-t) + 'px)';
        heroContent.style.opacity = fade.toFixed(3);
      }

      ticking = false;
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Reveal-on-scroll, repeating both directions ---------- */
  const revealEls = document.querySelectorAll(
    '.section-h, .section-tag, .step, .manifesto-body p, .manifesto-body .kicker, ' +
    '.footer-tag, .footer-grid h4, .footer-grid p, .footer-grid a'
  );

  revealEls.forEach((el) => {
    el.classList.add('reveal');
    if(el.classList.contains('step')){
      const idx = Array.from(el.parentElement.children).indexOf(el);
      el.style.transitionDelay = (idx * 0.12) + 's';
    }
    if(el.matches('.manifesto-body p, .manifesto-body .kicker')){
      const idx = Array.from(el.parentElement.children).indexOf(el);
      el.style.transitionDelay = (idx * 0.1) + 's';
    }
  });

  if('IntersectionObserver' in window){
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        /* toggle both ways: revealed when in view, un-revealed when out */
        entry.target.classList.toggle('revealed', entry.isIntersecting);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('revealed'));
  }
})();
