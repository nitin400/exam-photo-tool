// Day or night mode. This runs before the page is drawn, so nothing flashes.
// Without a choice, the page follows the phone or computer.
(() => {
  const root = document.documentElement;
  const device = matchMedia("(prefers-color-scheme: dark)");

  // Some browsers refuse to save anything. Then the choice lasts for this page only.
  const saved = () => {
    try {
      return localStorage.getItem("theme");
    } catch {
      return null;
    }
  };
  let choice = saved();

  const show = () => {
    root.dataset.theme = choice === "day" || choice === "night" ? choice : device.matches ? "night" : "day";
    document.getElementById("night")?.setAttribute("aria-pressed", String(root.dataset.theme === "night"));
  };
  const reload = () => {
    choice = saved();
    show();
  };

  show();
  device.addEventListener?.("change", show);
  addEventListener("storage", reload); // changed in another tab
  addEventListener("pageshow", (event) => event.persisted && reload()); // back button
  document.addEventListener("DOMContentLoaded", show); // now the button exists
  // Listens on the whole page, so the button works before everything has loaded.
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element && event.target.closest("#night"))) return;
    const night = root.dataset.theme !== "night";
    choice = night ? "night" : "day";
    try {
      // The same as the device? Then there is nothing to remember.
      if (night === device.matches) localStorage.removeItem("theme");
      else localStorage.setItem("theme", choice);
    } catch {}
    show();
  });
})();
