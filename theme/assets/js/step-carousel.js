(function () {
  // Change this one value to adjust speed (matches CSS --sc-duration if set)
  const ANIMATION_MS = 160;

  function initStepCarousel(root) {
    if (root.dataset.scInitialized === 'true') return;
    root.dataset.scInitialized = 'true';

    // Sync duration to CSS so JS cleanup never cuts off mid-transition
    root.style.setProperty('--sc-duration', `${ANIMATION_MS}ms`);

    const mediaSlides = Array.from(root.querySelectorAll('[data-sc-media]'));
    const copySlides = Array.from(root.querySelectorAll('[data-sc-copy]'));
    const dots = Array.from(root.querySelectorAll('[data-sc-dot]'));
    const prevBtn = root.querySelector('[data-sc-prev]');
    const nextBtn = root.querySelector('[data-sc-next]');
    const currentEl = root.querySelector('[data-sc-current]');
    const progressEl = root.querySelector('[data-sc-progress]');
    const badgeLabel = root.querySelector('[data-sc-badge-label]');
    const badgeTime = root.querySelector('[data-sc-badge-time]');
    const stage = root.querySelector('[data-sc-stage]');

    const total = mediaSlides.length;
    if (total === 0) return;

    let currentIndex = 0;
    let isAnimating = false;
    let cleanupTimer = null;
    let touchStartX = 0;

    function updateBadge(index) {
      const activeCopy = copySlides[index];
      if (!activeCopy) return;

      const labelEl = activeCopy.querySelector('span');
      const timeEl = activeCopy.querySelector('span.rounded-full');

      if (badgeLabel && labelEl) {
        badgeLabel.textContent = labelEl.textContent.trim();
      }
      if (badgeTime) {
        badgeTime.textContent = timeEl ? timeEl.textContent.trim() : '';
      }
    }

    function clearTransitionClasses() {
      mediaSlides.forEach((el) => el.classList.remove('is-exiting'));
      copySlides.forEach((el) => el.classList.remove('is-leaving'));
    }

    function goTo(targetIndex, explicitDirection) {
      const nextIndex = (targetIndex + total) % total;
      if (nextIndex === currentIndex || isAnimating) return;

      const direction =
        explicitDirection || (nextIndex > currentIndex ? 'next' : 'prev');

      isAnimating = true;
      window.clearTimeout(cleanupTimer);

      const prevMedia = mediaSlides[currentIndex];
      const nextMedia = mediaSlides[nextIndex];
      const prevCopy = copySlides[currentIndex];
      const nextCopy = copySlides[nextIndex];

      // 1. Set direction and clean any leftover states FIRST
      root.dataset.direction = direction;
      clearTransitionClasses();

      // 2. Snap the incoming slide to its new starting edge WITHOUT animating
      nextMedia.style.transition = 'none';
      nextCopy.style.transition = 'none';

      void nextMedia.offsetWidth;
      void nextCopy.offsetWidth;

      // Restore CSS transitions for the actual animation
      nextMedia.style.transition = '';
      nextCopy.style.transition = '';

      // 3. Trigger outgoing and incoming states together
      prevMedia.classList.remove('is-active');
      prevMedia.classList.add('is-exiting');
      prevMedia.setAttribute('aria-hidden', 'true');

      nextMedia.classList.add('is-active');
      nextMedia.setAttribute('aria-hidden', 'false');

      prevCopy.classList.remove('is-active');
      prevCopy.classList.add('is-leaving');
      prevCopy.setAttribute('aria-hidden', 'true');

      nextCopy.classList.add('is-active');
      nextCopy.setAttribute('aria-hidden', 'false');

      // 4. Update pills & mini-dots
      dots.forEach((dot) => {
        const idx = Number(dot.dataset.scDot);
        const isActive = idx === nextIndex;
        dot.classList.toggle('is-active', isActive);
        if (dot.getAttribute('role') === 'tab') {
          dot.setAttribute('aria-selected', String(isActive));
        }
      });

      // 5. Update counter & progress bar
      if (currentEl) {
        currentEl.textContent = String(nextIndex + 1).padStart(2, '0');
      }
      if (progressEl) {
        progressEl.style.transform = `scaleX(${(nextIndex + 1) / total})`;
      }

      updateBadge(nextIndex);
      currentIndex = nextIndex;

      // 6. Wait for the actual CSS transition to finish (with a safe fallback timer)
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(cleanupTimer);
        nextMedia.removeEventListener('transitionend', onTransitionEnd);
        clearTransitionClasses();
        isAnimating = false;
      };

      const onTransitionEnd = (e) => {
        if (e.target === nextMedia && e.propertyName === 'clip-path') {
          finish();
        }
      };

      nextMedia.addEventListener('transitionend', onTransitionEnd);

      // Read the real computed duration of nextMedia so fallback never cuts off early
      const computed = window.getComputedStyle(nextMedia);
      const cssDurationMs = Math.max(
        parseFloat(computed.transitionDuration) * 1000 || 0,
        ANIMATION_MS
      );
      cleanupTimer = window.setTimeout(finish, cssDurationMs + 50);
    }

    // Button controls
    if (prevBtn) {
      prevBtn.addEventListener('click', () => goTo(currentIndex - 1, 'prev'));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => goTo(currentIndex + 1, 'next'));
    }

    // Timeline pills & mini-dots
    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const target = Number(dot.dataset.scDot);
        goTo(target);
      });
    });

    // Scoped keyboard navigation
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(currentIndex + 1, 'next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(currentIndex - 1, 'prev');
      }
    });

    // Touch swipe support on the stage
    if (stage) {
      stage.addEventListener(
        'touchstart',
        (e) => {
          touchStartX = e.changedTouches[0].screenX;
        },
        { passive: true }
      );

      stage.addEventListener(
        'touchend',
        (e) => {
          const touchEndX = e.changedTouches[0].screenX;
          const delta = touchEndX - touchStartX;
          if (Math.abs(delta) > 45) {
            goTo(
              delta < 0 ? currentIndex + 1 : currentIndex - 1,
              delta < 0 ? 'next' : 'prev'
            );
          }
        },
        { passive: true }
      );
    }
  }

  function initAllStepCarousels() {
    document.querySelectorAll('[data-step-carousel]').forEach(initStepCarousel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllStepCarousels);
  } else {
    initAllStepCarousels();
  }
})();