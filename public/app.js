(() => {
  const root = document.documentElement;
  const storedTheme = (() => { try { return localStorage.getItem("edh-theme"); } catch (_) { return null; } })();
  const systemDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = storedTheme === "dark" || storedTheme === "light" ? storedTheme : (systemDark ? "dark" : "light");
  root.dataset.theme = initialTheme;
  const syncBrandLogo = (theme) => {
    const dark = theme === "dark";
    const logoPath = dark ? "/logo-dark.svg?v=2" : "/logo.svg?v=2";
    document.querySelectorAll(".header .brand img, .footer .footer-top img").forEach((logo) => {
      logo.src = logoPath;
      logo.dataset.themeLogo = theme;
      logo.alt = "Ekop Designz Hub — Think Tech | Think Ekop.";
    });
  };
  syncBrandLogo(initialTheme);
  // Keep the header and footer lockups synchronized if another page script changes the theme.
  if (!root.dataset.brandLogoObserver) {
    const themeObserver = new MutationObserver(() => syncBrandLogo(root.dataset.theme || "light"));
    themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    root.dataset.brandLogoObserver = "active";
  }
  const iconSvg = (name) => {
    const paths = {
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
      moon: '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.7 8.7 0 1 0 20.5 14.2Z"/>',
      menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
  };

  const menu = document.querySelector(".menu");
  const nav = document.querySelector("#navlinks");
  const navBar = document.querySelector(".nav");
  if (menu) menu.innerHTML = iconSvg("menu");
  if (navBar && !document.querySelector(".theme-toggle")) {
    const toggle = document.createElement("button");
    toggle.className = "theme-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", initialTheme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    toggle.setAttribute("title", toggle.getAttribute("aria-label"));
    toggle.innerHTML = iconSvg(initialTheme === "dark" ? "sun" : "moon");
    if (menu) navBar.insertBefore(toggle, menu); else navBar.appendChild(toggle);
    toggle.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      syncBrandLogo(next);
      toggle.innerHTML = iconSvg(next === "dark" ? "sun" : "moon");
      const label = next === "dark" ? "Switch to light mode" : "Switch to dark mode";
      toggle.setAttribute("aria-label", label);
      toggle.setAttribute("title", label);
      try { localStorage.setItem("edh-theme", next); } catch (_) {}
    });
  }
  if (menu && nav) {
    menu.addEventListener("click", () => {
      const open = menu.getAttribute("aria-expanded") !== "true";
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      nav.classList.toggle("open", open);
      menu.innerHTML = iconSvg(open ? "close" : "menu");
    });
    nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
      menu.setAttribute("aria-expanded", "false");
      menu.setAttribute("aria-label", "Open navigation");
      nav.classList.remove("open");
      menu.innerHTML = iconSvg("menu");
    }));
  }
  // Replace legacy Font Awesome placeholders with crisp, self-contained SVGs.
  [
    [".fa-bars, .fas.fa-bars, .fa.fa-bars", "menu"],
    [".fa-moon, .fas.fa-moon, .fa.fa-moon", "moon"],
    [".fa-sun, .fas.fa-sun, .fa.fa-sun", "sun"],
    [".fa-times, .fas.fa-times, .fa.fa-times", "close"]
  ].forEach(([selector, name]) => {
    document.querySelectorAll(selector).forEach((node) => {
      node.innerHTML = iconSvg(name);
      node.classList.add("edh-icon");
      node.setAttribute("aria-hidden", "true");
    });
  });

  const year = document.querySelector("#year");
  if (year) year.textContent = new Date().getFullYear();
  const targets = document.querySelectorAll(".hero-copy,.hero-art,.hero-tags,.intro-grid,.heading,.service,.work-card,.statement-inner,.community-grid,.contact .container,.page-hero,.page-split,.values article,.visual-card,.feature-card,.gallery-card,.story-card,.founder-profile,.founder-story");
  targets.forEach((node) => node.classList.add("reveal"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, current) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          current.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    targets.forEach((node) => observer.observe(node));
  } else {
    targets.forEach((node) => node.classList.add("visible"));
  }

  const currentPath = window.location.pathname.replace(/\/$/, "/index.html");
  document.querySelectorAll("#navlinks a[href]").forEach((link) => {
    const href = link.getAttribute("href");
    if (href && href.startsWith("/") && href === currentPath) {
      link.setAttribute("aria-current", "page");
    }
  });
  document.querySelectorAll(".backtop").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  });
  const progress = document.createElement("div");
  progress.className = "scroll-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.appendChild(progress);
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const amount = max > 0 ? (window.scrollY / max) * 100 : 0;
    progress.style.width = amount + "%";
    const heroArt = document.querySelector(".hero-art-3d");
    if (heroArt && !reduceMotion) {
      const rect = heroArt.getBoundingClientRect();
      const travel = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)));
      heroArt.style.setProperty("--scroll-zoom", (1 + travel * 0.075).toFixed(3));
    }
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  document.querySelectorAll("[data-current-year]").forEach((node) => node.textContent = new Date().getFullYear());

  // Accessible Explore mega menu.
  if (nav && !nav.querySelector(".nav-dropdown")) {
    const dropdown = document.createElement("div");
    dropdown.className = "nav-dropdown";
    dropdown.innerHTML = '<button class="nav-drop-trigger" type="button" aria-expanded="false" aria-haspopup="true">Explore <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="mega-menu"><div class="mega-intro"><span>THE HUB / DISCOVER</span><strong>Ideas move<br>when people<br>make things.</strong><a href="/explore.html">Explore the hub <b aria-hidden="true">↗</b></a><i class="mega-orbit" aria-hidden="true"></i></div><div class="mega-links"><span>DISCOVER</span><a href="/products.html"><i class="mega-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 6.5h.01M11 6.5h.01"/></svg></i><span>Products<small>Digital tools & initiatives</small></span></a><a href="/events.html"><i class="mega-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3"/></svg></i><span>Events<small>Meet, learn & connect</small></span></a><a href="/academy.html"><i class="mega-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 9 10-5 10 5-10 5-10-5Z"/><path d="M6 11v5c3.5 3 8.5 3 12 0v-5M22 9v6"/></svg></i><span>Academy<small>Skills & learning paths</small></span></a></div><div class="mega-links"><span>GET INSPIRED</span><a href="/portfolio.html"><i class="mega-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4V2h8v2M3 10h18M9 15l2 2 4-4"/></svg></i><span>Our work<small>Projects & experiments</small></span></a><a href="/insights.html"><i class="mega-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5"/></svg></i><span>Insights<small>Ideas, notes & stories</small></span></a><a href="/community.html"><i class="mega-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6"/></svg></i><span>Community<small>People building together</small></span></a></div></div>';
    const trigger = dropdown.querySelector(".nav-drop-trigger");
    let closeTimer;
    const closeMega = () => {
      window.clearTimeout(closeTimer);
      trigger.setAttribute("aria-expanded", "false");
      dropdown.classList.remove("expanded");
    };
    const openMega = () => {
      window.clearTimeout(closeTimer);
      trigger.setAttribute("aria-expanded", "true");
      dropdown.classList.add("expanded");
    };
    const scheduleClose = () => {
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(closeMega, 300);
    };
    trigger.addEventListener("click", () => {
      const open = trigger.getAttribute("aria-expanded") !== "true";
      if (open) openMega(); else closeMega();
    });
    // Use explicit click/tap toggling on every device; no hover-only state.
    // This prevents pointerenter from reopening a panel immediately after a close.
    const megaPanel = dropdown.querySelector(".mega-menu");
    window.addEventListener("scroll", closeMega, { passive: true });
    window.addEventListener("resize", closeMega);
    // Keyboard focus must not force the panel open after an explicit close.
    dropdown.addEventListener("focusin", () => window.clearTimeout(closeTimer));
    dropdown.addEventListener("focusout", event => {
      if (!dropdown.contains(event.relatedTarget)) scheduleClose();
    });
    trigger.setAttribute("aria-controls", "edh-explore-panel");
    if (megaPanel) {
      megaPanel.id = "edh-explore-panel";
      megaPanel.setAttribute("aria-label", "Explore sections");
    }
    trigger.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        openMega();
        const firstLink = megaPanel && megaPanel.querySelector("a");
        if (firstLink) firstLink.focus();
      }
    });
    document.addEventListener("pointerdown", event => {
      if (!dropdown.contains(event.target)) closeMega();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeMega();
        if (menu && nav.classList.contains("open")) {
          nav.classList.remove("open");
          menu.setAttribute("aria-expanded", "false");
          menu.setAttribute("aria-label", "Open navigation");
          menu.innerHTML = iconSvg("menu");
        }
        trigger.focus();
      }
    });
    dropdown.querySelectorAll(".mega-menu a").forEach(link => link.addEventListener("click", () => {
      closeMega();
      if (menu) {
        nav.classList.remove("open");
        menu.setAttribute("aria-expanded", "false");
        menu.setAttribute("aria-label", "Open navigation");
        menu.innerHTML = iconSvg("menu");
      }
    }));
    if (menu) menu.addEventListener("click", closeMega);
    nav.insertBefore(dropdown, nav.querySelector(".navbutton") || null);
  }
})();