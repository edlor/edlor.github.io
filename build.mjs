import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

function readData(name) {
  const path = `data/${name}.json`;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read ${path}: ${error.message}`);
  }
}

const OWNER = "Edoardo Loru";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

/* ---------- Publications ---------- */

const isPreprint = p => p.venue === "arXiv";

function authorsHTML(p) {
  return esc(p.authors).replaceAll(OWNER, `<strong>${OWNER}</strong>`);
}

function highlightsHTML(p) {
  if (!p.highlights?.length) return "";
  return `<ul class="highlights">${p.highlights.map(h => `<li>${esc(h)}</li>`).join("")}</ul>`;
}

function paperActions(p, abstractId) {
  return `
    <div class="actions">
      ${abstractId ? `<button hidden class="btn small" type="button" aria-expanded="false" aria-controls="${abstractId}">abstract</button>` : ""}
      <a class="btn small" href="https://doi.org/${esc(p.doi)}" target="_blank">paper ↗</a>
      <a class="btn small" href="https://doi2bib.org/bib/${esc(p.doi)}" target="_blank">bib ↗</a>
      <button hidden class="btn small" type="button" data-copy="${esc(p.doi)}">copy doi</button>
      <button hidden class="btn small" type="button" data-copy="${esc(p.cite)}">copy citation</button>
    </div>`;
}

// prefix keeps abstract ids unique when a paper is both latest and selected
const featuredPaper = prefix => (p, i) => {
  const id = `abstract-${prefix}-${i}`;
  return `
    <article class="featured-paper">
      <h4>${esc(p.title)}</h4>
      <p class="authors">${authorsHTML(p)}</p>
      <div class="meta">${esc(p.venue)} (${esc(p.year)})${isPreprint(p) ? ` <span class="tag">preprint</span>` : ""}</div>
      ${highlightsHTML(p)}
      ${paperActions(p, id)}
      <div class="abstract" id="${id}"><p>${esc(p.abstract)}</p></div>
    </article>`;
};

function paperRow(p) {
  const tags = isPreprint(p) ? `<span class="tag">preprint</span>` : "";
  return `
    <details class="paper">
      <summary>
        <span>
          <span class="paper-title">${esc(p.title)}</span> ${tags}
          <span class="meta">${esc(p.venue)}</span>
        </span>
      </summary>
      <div class="paper-body">
        <p class="authors">${authorsHTML(p)}</p>
        ${highlightsHTML(p)}
        <p>${esc(p.abstract)}</p>
        ${paperActions(p)}
        <noscript><p>DOI: ${esc(p.doi)}</p><p>Citation: ${esc(p.cite)}</p></noscript>
      </div>
    </details>`;
}

function publications(papers) {
  const latest = papers.filter(p => p.latest);
  const selected = papers.filter(p => p.selected);

  // Group by year, keeping the hand-written order inside each year
  const years = new Map();
  [...papers].sort((a, b) => b.year - a.year).forEach(p => {
    if (!years.has(p.year)) years.set(p.year, []);
    years.get(p.year).push(p);
  });

  const all = [...years].map(([year, list]) => `
    <div class="year-group">
      <h4 class="group-title">${esc(year)}</h4>
      ${list.map(paperRow).join("")}
    </div>`).join("");

  return {
    latestHidden: latest.length ? "" : " hidden",
    "papers-latest": latest.map(featuredPaper("latest")).join(""),
    "papers-selected": selected.map(featuredPaper("selected")).join(""),
    "all-count": `(${papers.length})`,
    "papers-all": all
  };
}

/* ---------- Talks ---------- */

function linkHTML(item) {
  const tip = item.tooltip ? ` data-tooltip="${esc(item.tooltip)}"` : "";
  return `<a href="${esc(item.url)}" target="_blank"${tip}>${esc(item.name)}</a>`;
}

// "A", "A and B", "A, B and C"
function joinNames(list) {
  const names = list.map(linkHTML);
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function renderTalks(talks) {
  return `
    <ul class="rows">
      ${talks.map(t => {
        const meta = [esc(t.kind)];
        if (t.event) meta.push(linkHTML(t.event));
        if (t.hosts?.length) meta.push(`hosted by ${joinNames(t.hosts)}`);
        if (t.video) meta.push(`<a href="${esc(t.video)}" target="_blank">video ↗</a>`);
        return `
          <li>
            <span class="row-date">${esc(t.year)}</span>
            <div>
              ${esc(t.title)}
              <div class="meta">${meta.join(" / ")}</div>
            </div>
          </li>`;
      }).join("")}
    </ul>`;
}

/* ---------- Media ---------- */

function mediaLink(m) {
  return `<a href="${esc(m.url)}" target="_blank"${m.lang ? ` lang="${esc(m.lang)}"` : ""}>${esc(m.name)}</a>`;
}

function langTag(m) {
  return m.lang ? ` <span class="tag">${esc(m.lang)}</span>` : "";
}

function renderMedia(media) {
  const selected = media.filter(m => m.selected);
  const others = media.filter(m => !m.selected);
  const featured = selected.length ? `
    <dl class="kv featured">
      ${selected.map(m => `
        <dt>${esc(m.source)}</dt>
        <dd>${mediaLink(m)}<div class="meta">${esc(m.date)}${langTag(m)}</div></dd>`).join("")}
    </dl>` : "";

  return `
    ${featured}
    <details class="fold">
      <summary>other coverage (${others.length})</summary>
      <ul class="rows">
        ${others.map(m => `
          <li>
            <span class="row-date">${esc(m.date)}</span>
            <div>${mediaLink(m)}<div class="meta">${esc(m.source)}${langTag(m)}</div></div>
          </li>`).join("")}
      </ul>
    </details>`;
}

/* ---------- Tools ---------- */

function renderTools(data) {
  return `
    <dl class="kv">
      ${Object.entries(data).map(([category, tools]) => `
        <dt>${esc(category)}</dt>
        <dd>${tools.map(t => `<a href="${esc(t.url)}" target="_blank" data-tooltip="${esc(t.tooltip)}">${esc(t.name)}</a>`).join(", ")}</dd>`).join("")}
    </dl>`;
}

const fields = {
  ...publications(readData("publications")),
  "talks-list": renderTalks(readData("talks").talks),
  "media-list": renderMedia(readData("media").media),
  "tools-list": renderTools(readData("tools")),
  year: new Date().getFullYear()
};

const template = readFileSync("index.template.html", "utf8");
const html = template.replace(/{{([\w-]+)}}/g, (_, key) => {
  if (!Object.hasOwn(fields, key)) throw new Error(`Unknown template field: ${key}`);
  return fields[key];
});

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/js", { recursive: true });
cpSync("assets", "dist/assets", { recursive: true, filter: path => !path.endsWith(".DS_Store") });
cpSync("style.css", "dist/style.css");
cpSync("js/interactions.js", "dist/js/interactions.js");
writeFileSync("dist/index.html", html);
