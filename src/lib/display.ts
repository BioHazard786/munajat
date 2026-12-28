/** Runs before first paint, so a saved theme or text size never flashes in late. */
export const DISPLAY_SCRIPT = `try {
  const root = document.documentElement;
  const theme = localStorage.getItem("theme");
  const scale = localStorage.getItem("text-scale");
  if (theme) root.dataset.theme = theme;
  if (scale) root.style.setProperty("--reading-scale", scale);
} catch {}`;

const save = (key: string, value?: string) => {
  try {
    if (value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Storage is blocked, so the choice lasts until the page is reloaded.
  }
};

/** Matches the browser's own bar to the page. */
export const syncThemeColor = () =>
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", getComputedStyle(document.body).backgroundColor);

export const toggleTheme = () => {
  const { dataset } = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const next = (dataset.theme ?? system) === "dark" ? "light" : "dark";
  // Going back to the device's theme forgets the choice, so the app follows the device again.
  if (next === system) {
    delete dataset.theme;
    save("theme");
  } else {
    dataset.theme = next;
    save("theme", next);
  }
  syncThemeColor();
};

export const TEXT_SCALES = [0.85, 1, 1.25, 1.5, 1.75, 2];

export const getTextScale = () =>
  Number(document.documentElement.style.getPropertyValue("--reading-scale")) || 1;

export const setTextScale = (scale: number) => {
  document.documentElement.style.setProperty("--reading-scale", String(scale));
  save("text-scale", String(scale));
};
