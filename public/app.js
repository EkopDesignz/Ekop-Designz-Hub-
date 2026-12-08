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
  document.querySelectorAll("[data-current-year]").forEach((node) => node.textContent = new Date().getFullYear());
})();