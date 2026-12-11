(() => {
  const root = document.documentElement;
  const storedTheme = (() => { try { return localStorage.getItem("edh-theme"); } catch (_) { return null; } })();
  const systemDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = storedTheme === "dark" || storedTheme === "light" ? storedTheme : (systemDark ? "dark" : "light");
  root.dataset.theme = initialTheme;
  const menu = document.querySelector(".menu");
  const nav = document.querySelector("#navlinks");
  const navBar = document.querySelector(".nav");
  if (navBar && !document.querySelector(".theme-toggle")) {
    const toggle = document.createElement("button");
    toggle.className = "theme-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", initialTheme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    toggle.setAttribute("title", toggle.getAttribute("aria-label"));
    toggle.innerHTML = initialTheme === "dark" ? '<span aria-hidden="true">☀</span>' : '<span aria-hidden="true">☾</span>';
    if (menu) navBar.insertBefore(toggle, menu); else navBar.appendChild(toggle);
    toggle.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      toggle.innerHTML = next === "dark" ? '<span aria-hidden="true">☀</span>' : '<span aria-hidden="true">☾</span>';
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
    });
    nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
      menu.setAttribute("aria-expanded", "false");
      menu.setAttribute("aria-label", "Open navigation");
      nav.classList.remove("open");
    }));
  }
  const year = document.querySelector("#year");
  if (year) year.textContent = new Date().getFullYear();
  const targets = document.querySelectorAll(".intro-grid,.service,.work-card,.statement-inner,.community-grid,.contact .container,.page-hero,.page-split,.values article,.visual-card,.feature-card,.gallery-card,.story-card");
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
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  document.querySelectorAll("[data-current-year]").forEach((node) => node.textContent = new Date().getFullYear());

  // Accessible Explore mega menu.
  if (nav && !nav.querySelector(".nav-dropdown")) {
    const dropdown = document.createElement("div");
    dropdown.className = "nav-dropdown";
    dropdown.innerHTML = '<button class="nav-drop-trigger" type="button" aria-expanded="false">Explore <span aria-hidden="true">⌄</span></button><div class="mega-menu"><div class="mega-intro"><span>THE HUB</span><strong>Ideas move<br>when people<br>make things.</strong><a href="/explore.html">Explore the hub ↗</a></div><div class="mega-links"><span>DISCOVER</span><a href="/products.html">Products <small>Digital tools & initiatives</small></a><a href="/events.html">Events <small>Meet, learn & connect</small></a><a href="/academy.html">Academy <small>Skills & learning paths</small></a></div><div class="mega-links"><span>GET INSPIRED</span><a href="/portfolio.html">Our work <small>Projects & experiments</small></a><a href="/insights.html">Insights <small>Ideas, notes & stories</small></a><a href="/community.html">Community <small>People building together</small></a></div></div>';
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
      closeTimer = window.setTimeout(closeMega, 220);
    };
    trigger.addEventListener("click", () => {
      const open = trigger.getAttribute("aria-expanded") !== "true";
      if (open) openMega(); else closeMega();
    });
    dropdown.addEventListener("pointerenter", () => {
      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) openMega();
    });
    dropdown.addEventListener("pointerleave", () => {
      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) scheduleClose();
    });
    dropdown.addEventListener("focusin", openMega);
    dropdown.addEventListener("focusout", event => {
      if (!dropdown.contains(event.relatedTarget)) scheduleClose();
    });
    document.addEventListener("pointerdown", event => {
      if (!dropdown.contains(event.target)) closeMega();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeMega();
        trigger.focus();
      }
    });
    dropdown.querySelectorAll(".mega-menu a").forEach(link => link.addEventListener("click", closeMega));
    if (menu) menu.addEventListener("click", closeMega);
    nav.insertBefore(dropdown, nav.querySelector(".navbutton") || null);
  }
})();