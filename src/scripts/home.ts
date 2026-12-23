// Home page behaviour. A bundled file, never inline: the host's Content-Security-Policy
// allows files from this site and only the inline scripts whose hashes it lists.
const buttons = document.querySelectorAll<HTMLElement>("[data-filter]");
const rows = document.querySelectorAll<HTMLElement>(".v2-table-row[data-verdict]");
buttons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    rows.forEach((row) => {
      row.hidden = filter !== "all" && row.dataset.verdict !== filter;
    });
  });
});

// Blocks are visible until this runs. It marks what is already on screen as shown, so nothing
// flashes, and only then hides the blocks below to fade them in on scroll.
const page = document.querySelector<HTMLElement>(".v2-page");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (page && !reduced && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.12 },
  );
  for (const block of page.querySelectorAll(".reveal")) {
    if (block.getBoundingClientRect().top < window.innerHeight) block.classList.add("in");
    else observer.observe(block);
  }
  page.classList.add("reveals");
}
