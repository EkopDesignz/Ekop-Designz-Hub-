(() => {
  const menu = document.querySelector(".menu");
  const nav = document.querySelector("#navlinks");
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
  const targets = document.querySelectorAll(".intro-grid,.service,.work-card,.statement-inner,.community-grid,.contact .container");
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
    }, { threshold: 0.12 });
    targets.forEach((node) => observer.observe(node));
  } else {
    targets.forEach((node) => node.classList.add("visible"));
  }
})();