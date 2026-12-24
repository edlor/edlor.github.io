/* ---------- Page behaviour ---------- */

// Keep profiles visible on desktop and without JavaScript.
function setupProfiles() {
  const toggle = document.querySelector(".profiles-toggle");
  const links = document.getElementById("profile-links");
  if (!toggle || !links) return;
  const narrow = matchMedia("(max-width: 860px)");
  function sync() {
    toggle.hidden = !narrow.matches;
    toggle.previousElementSibling.hidden = narrow.matches;
    links.hidden = narrow.matches && toggle.getAttribute("aria-expanded") !== "true";
  }
  narrow.addEventListener("change", sync);
  sync();
}

// One listener for disclosures and copy buttons
document.addEventListener("click", async e => {
  const toggle = e.target.closest("button[aria-controls]");
  if (toggle) {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", open);
    document.getElementById(toggle.getAttribute("aria-controls")).hidden = !open;
    return;
  }

  const copy = e.target.closest("button[data-copy]");
  if (copy) {
    // Freeze the width so the shorter "copied" label doesn't resize the button
    copy.dataset.label ??= copy.textContent;
    copy.style.width = `${copy.getBoundingClientRect().width}px`;
    try {
      await navigator.clipboard.writeText(copy.dataset.copy);
      copy.textContent = "copied";
    } catch {
      copy.textContent = "failed";
    }
    clearTimeout(copy.resetTimer);
    copy.resetTimer = setTimeout(() => {
      copy.textContent = copy.dataset.label;
      copy.style.width = "";
    }, 1500);
  }
});

// Tooltips open to the left when the link is close to the right edge
function placeTooltip(e) {
  const el = e.target.closest?.("[data-tooltip]");
  if (!el) return;
  const room = document.documentElement.clientWidth - el.getBoundingClientRect().left;
  el.classList.toggle("tip-flip", room < 320);
}
document.addEventListener("pointerover", placeTooltip);
document.addEventListener("focusin", placeTooltip);

// Email: the HTML holds the address reversed and split, so it is only
// put together here, in the browser
function showEmail() {
  const el = document.getElementById("email");
  if (!el) return;
  const flip = s => [...s].reverse().join("");
  const address = `${flip(el.dataset.user)}@${flip(el.dataset.domain)}`;
  el.href = `mailto:${address}`;
  el.textContent = address;
}

// Theme button cycles: follow the system → light → dark → follow the system.
// The choice is kept in localStorage; the inline script in <head> applies it early.
const THEMES = [
  { name: "auto", icon: "◐", label: "Theme: follows your system. Switch to light" },
  { name: "light", icon: "☀\uFE0E", label: "Theme: light. Switch to dark" },
  { name: "dark", icon: "☾", label: "Theme: dark. Switch to follow your system" }
];

function setupThemeToggle() {
  const button = document.getElementById("theme-toggle");
  if (!button) return;
  const root = document.documentElement;
  let index = Math.max(0, THEMES.findIndex(t => t.name === root.dataset.theme));

  const render = () => {
    const theme = THEMES[index];
    button.textContent = theme.icon;
    button.dataset.mode = theme.name;
    button.title = theme.label;
    button.setAttribute("aria-label", theme.label);
  };

  button.addEventListener("click", () => {
    index = (index + 1) % THEMES.length;
    const name = THEMES[index].name;
    if (name === "auto") delete root.dataset.theme;
    else root.dataset.theme = name;
    try {
      if (name === "auto") localStorage.removeItem("theme");
      else localStorage.setItem("theme", name);
    } catch {}
    render();
  });

  render();
  button.hidden = false;
}

// Abstracts start readable and controls stay hidden until their handlers are ready.
for (const button of document.querySelectorAll(".actions button")) {
  if (button.hasAttribute("aria-controls")) {
    document.getElementById(button.getAttribute("aria-controls")).hidden = true;
  }
  button.hidden = false;
}

showEmail();
setupThemeToggle();
setupProfiles();
