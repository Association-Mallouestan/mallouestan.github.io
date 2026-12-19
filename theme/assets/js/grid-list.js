document.querySelectorAll("[data-courses-catalog]").forEach((catalog) => {
  const cards = Array.from(catalog.querySelectorAll("[data-course-card]"));
  const filterBtns = Array.from(catalog.querySelectorAll("[data-theme-filter]"));
  const paginationNav = catalog.querySelector("[data-mobile-pagination]");
  const prevBtn = catalog.querySelector("[data-page-prev]");
  const nextBtn = catalog.querySelector("[data-page-next]");
  const pageIndicator = catalog.querySelector("[data-page-indicator]");

  const mobilePageSize = Number(catalog.dataset.mobilePageSize) || 3;
  const desktopQuery = window.matchMedia("(min-width: 768px)");

  let activeTheme = "all";
  let currentPage = 1;

  // Toggle card expansion (closes siblings so grid rows stay clean)
  const setCardExpanded = (card, expanded) => {
    const toggle = card.querySelector("[data-course-toggle]");
    const panel = card.querySelector("[data-course-panel]");
    card.dataset.expanded = String(expanded);
    if (toggle) toggle.setAttribute("aria-expanded", String(expanded));
    if (panel) {
      // Prevent tabbing into links inside collapsed panels
      panel.querySelectorAll("a, button").forEach((el) => {
        el.tabIndex = expanded ? 0 : -1;
      });
    }
  };

  // Initialize collapsed panels so hidden links aren't in tab order
  cards.forEach((card) => setCardExpanded(card, false));

  // Card click listener
  cards.forEach((card) => {
    const toggle = card.querySelector("[data-course-toggle]");
    if (!toggle) return;

    toggle.addEventListener("click", () => {
      const willExpand = card.dataset.expanded !== "true";
      cards.forEach((other) => {
        if (other !== card && other.dataset.expanded === "true") {
          setCardExpanded(other, false);
        }
      });
      setCardExpanded(card, willExpand);
    });
  });

  // Render visible cards for current theme + viewport mode
  const render = ({ animate = false } = {}) => {
    const matching = cards.filter(
      (card) => activeTheme === "all" || card.dataset.theme === activeTheme
    );

    const isDesktop = desktopQuery.matches;
    const totalPages = Math.max(1, Math.ceil(matching.length / mobilePageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIndex = isDesktop ? 0 : (currentPage - 1) * mobilePageSize;
    const endIndex = isDesktop ? matching.length : startIndex + mobilePageSize;
    const visibleSet = new Set(matching.slice(startIndex, endIndex));

    let visibleOrder = 0;
    cards.forEach((card) => {
      if (visibleSet.has(card)) {
        card.classList.remove("hidden");
        if (animate) {
          card.animate(
            [
              { opacity: 0, transform: "translateY(10px) scale(0.98)" },
              { opacity: 1, transform: "translateY(0) scale(1)" }
            ],
            {
              duration: 260,
              delay: visibleOrder * 45,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "both"
            }
          );
        }
        visibleOrder += 1;
      } else {
        setCardExpanded(card, false);
        card.classList.add("hidden");
      }
    });

    // Update mobile pagination bar
    if (paginationNav) {
      const hidePagination = isDesktop || totalPages <= 1;
      paginationNav.classList.toggle("hidden", hidePagination);
      if (pageIndicator) {
        pageIndicator.textContent = `Page ${currentPage} sur ${totalPages}`;
      }
      if (prevBtn) prevBtn.disabled = currentPage <= 1;
      if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    }
  };

  // Theme filter click
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTheme = btn.dataset.themeFilter || "all";
      currentPage = 1;

      filterBtns.forEach((b) => {
        const isActive = b === btn;
        b.setAttribute("aria-selected", String(isActive));
        b.classList.toggle("bg-stone-900", isActive);
        b.classList.toggle("text-white", isActive);
        b.classList.toggle("shadow-sm", isActive);
        b.classList.toggle("bg-stone-100", !isActive);
        b.classList.toggle("text-stone-700", !isActive);
      });

      render({ animate: true });
    });
  });

  // Mobile pagination buttons
  prevBtn?.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      render({ animate: true });
      catalog.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  nextBtn?.addEventListener("click", () => {
    currentPage += 1;
    render({ animate: true });
    catalog.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  desktopQuery.addEventListener("change", () => render({ animate: false }));
  render({ animate: false });
});