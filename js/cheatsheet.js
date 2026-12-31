/* ==========================================================================
   SEARCHABLE HTML5, CSS3 & JAVASCRIPT QUICK-REFERENCE DRAWER
   ========================================================================== */

window.CheatSheet = (function () {
  const ITEMS = [
    { cat: "HTML5", title: "Document Boilerplate", code: "<!DOCTYPE html>\n<html lang=\"en\">\n  <head><meta charset=\"UTF-8\"><title>Page</title></head>\n  <body></body>\n</html>", desc: "Standard HTML5 skeleton required at the top of every page." },
    { cat: "HTML5", title: "Semantic Landmarks", code: "<header>, <nav>, <main>, <section>, <article>, <aside>, <footer>", desc: "Meaningful layout containers for accessibility and SEO." },
    { cat: "HTML5", title: "Links & Images", code: "<a href=\"https://example.com\" target=\"_blank\" rel=\"noopener\">Visit</a>\n<img src=\"photo.jpg\" alt=\"Clear description\" width=\"400\">", desc: "Anchor hyperlinks and accessible embedded images." },
    { cat: "HTML5", title: "Accessible Form Input", code: "<label for=\"email\">Email</label>\n<input id=\"email\" name=\"email\" type=\"email\" required>", desc: "Always pair <label for> with a matching input id." },
    { cat: "HTML5", title: "Data Table Structure", code: "<table>\n  <thead><tr><th scope=\"col\">Name</th></tr></thead>\n  <tbody><tr><td>Ada</td></tr></tbody>\n</table>", desc: "Structured tabular rows with semantic column headers." },
    { cat: "CSS3", title: "Custom Variables (:root)", code: ":root { --primary: #38bdf8; --space: 1rem; }\n.btn { background: var(--primary); padding: var(--space); }", desc: "Centralized reusable CSS variables for easy theming." },
    { cat: "CSS3", title: "Universal Box Sizing Reset", code: "*, *::before, *::after { box-sizing: border-box; }", desc: "Includes padding and border inside declared width/height." },
    { cat: "CSS3", title: "Flexbox Row Centering", code: ".row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }", desc: "1D layout alignment along main and cross axes." },
    { cat: "CSS3", title: "Responsive Auto-Fit CSS Grid", code: ".grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1.25rem; }", desc: "2D responsive card grid without needing media queries." },
    { cat: "CSS3", title: "Media Query Breakpoint", code: "@media (max-width: 768px) {\n  .sidebar { display: none; }\n}", desc: "Applies conditional CSS rules based on viewport width." },
    { cat: "CSS3", title: "Smooth Hover Transition", code: ".card { transition: transform 200ms ease, box-shadow 200ms ease; }\n.card:hover { transform: translateY(-4px); }", desc: "Animates property changes smoothly on state change." },
    { cat: "JavaScript", title: "Variables & Template Literals", code: "const name = 'Alex';\nlet score = 95;\nconsole.log(`${name} scored ${score}%`);", desc: "Prefer const by default; use let when reassigning." },
    { cat: "JavaScript", title: "Arrow Functions", code: "const addTax = (price, rate = 0.15) => price * (1 + rate);", desc: "Concise ES6 function syntax with default parameter." },
    { cat: "JavaScript", title: "Array .map() & .filter()", code: "const passed = scores.filter(s => s >= 75);\nconst labels = passed.map(s => `Score: ${s}`);", desc: "Transform and filter arrays without mutating the original." },
    { cat: "JavaScript", title: "DOM Selection & Updates", code: "const title = document.querySelector('#main-title');\ntitle.textContent = 'Updated!';\ntitle.classList.toggle('highlight');", desc: "Select elements and safely update text or CSS classes." },
    { cat: "JavaScript", title: "Event Listener & Form Submit", code: "form.addEventListener('submit', (event) => {\n  event.preventDefault();\n  console.log('Submitted!');\n});", desc: "Listen for user clicks, typing, or form submissions." },
    { cat: "JavaScript", title: "localStorage JSON Persistence", code: "localStorage.setItem('tasks', JSON.stringify(tasks));\nconst saved = JSON.parse(localStorage.getItem('tasks') || '[]');", desc: "Persist arrays and objects across browser refreshes." },
    { cat: "JavaScript", title: "Async / Await fetch()", code: "async function loadUsers() {\n  const res = await fetch('https://jsonplaceholder.typicode.com/users');\n  const data = await res.json();\n}", desc: "Fetch JSON data asynchronously from a web API." }
  ];

  function render(filterText = "") {
    const listEl = document.getElementById("cheatsheet-list");
    if (!listEl) return;
    const q = filterText.trim().toLowerCase();
    const filtered = ITEMS.filter(item =>
      !q ||
      item.cat.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q)
    );

    if (!filtered.length) {
      listEl.innerHTML = `<p style="color:var(--text-muted); font-size:var(--text-sm);">No matching reference items found.</p>`;
      return;
    }

    listEl.innerHTML = filtered.map(item => `
      <div class="code-example-card" style="margin-top:0;">
        <div class="code-example-header">
          <span><strong>[${window.escapeHtml(item.cat)}]</strong> ${window.escapeHtml(item.title)}</span>
        </div>
        <pre>${window.escapeHtml(item.code)}</pre>
        <div style="padding:0.5rem 0.85rem; font-size:var(--text-xs); color:var(--text-muted); border-top:1px solid #1e293b;">
          ${window.escapeHtml(item.desc)}
        </div>
      </div>
    `).join("");
  }

  function init() {
    const overlay = document.getElementById("cheatsheet-overlay");
    const openBtn = document.getElementById("open-cheatsheet-btn");
    const closeBtn = document.getElementById("close-cheatsheet-btn");
    const searchInput = document.getElementById("cheatsheet-search");

    if (openBtn) {
      openBtn.addEventListener("click", () => {
        overlay.classList.remove("hidden");
        render(searchInput.value);
        searchInput.focus();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", () => overlay.classList.add("hidden"));
    }
    if (overlay) {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.classList.add("hidden");
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", () => render(searchInput.value));
    }
  }

  return { init, render };
})();
