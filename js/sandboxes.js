/* ==========================================================================
   INTERACTIVE CSS VISUAL SANDBOXES
   Mounted dynamically inside CSS Box Model, Flexbox, and CSS Grid modules.
   ========================================================================== */

window.VisualSandboxes = (function () {
  function mount(container, sandboxType) {
    if (!container) return;
    container.innerHTML = "";
    if (!sandboxType) return;

    if (sandboxType === "box-model") {
      renderBoxModel(container);
    } else if (sandboxType === "flexbox") {
      renderFlexbox(container);
    } else if (sandboxType === "grid") {
      renderGrid(container);
    }
  }

  function renderBoxModel(mountEl) {
    mountEl.innerHTML = `
      <div class="visual-sandbox">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
          <h4 style="font-size:var(--text-sm); color:var(--brand-primary);">Interactive CSS Box Model Explorer</h4>
          <span id="bm-total-readout" class="pill-badge">Rendered Width: 268px</span>
        </div>
        <div class="sandbox-controls">
          <label style="font-size:var(--text-xs);">Padding: <strong id="bm-pad-val">20px</strong>
            <input id="bm-pad" type="range" min="0" max="48" value="20" style="width:100%;" />
          </label>
          <label style="font-size:var(--text-xs);">Border: <strong id="bm-bor-val">4px</strong>
            <input id="bm-bor" type="range" min="0" max="16" value="4" style="width:100%;" />
          </label>
          <label style="font-size:var(--text-xs);">Margin: <strong id="bm-mar-val">16px</strong>
            <input id="bm-mar" type="range" min="0" max="40" value="16" style="width:100%;" />
          </label>
          <label style="font-size:var(--text-xs);">box-sizing
            <select id="bm-sizing" class="form-select" style="padding:0.35rem 0.5rem; margin-top:0.2rem;">
              <option value="content-box">content-box (default)</option>
              <option value="border-box" selected>border-box (modern)</option>
            </select>
          </label>
        </div>
        <div class="sandbox-stage" style="display:flex; justify-content:center; align-items:center;">
          <div id="bm-margin-layer" class="sandbox-box-demo" title="Orange outer zone = Margin">
            <div id="bm-target" style="width:220px; background:var(--bg-elevated); color:var(--text-primary); border-style:solid; border-color:var(--brand-primary); text-align:center; font-family:var(--font-mono); font-size:0.78rem;">
              width: 220px
            </div>
          </div>
        </div>
        <pre id="bm-css-code" style="margin-top:0.75rem; padding:0.65rem; background:var(--bg-editor); color:var(--text-code); border-radius:var(--radius-sm); font-family:var(--font-mono); font-size:0.76rem;"></pre>
      </div>
    `;

    const pad = mountEl.querySelector("#bm-pad");
    const bor = mountEl.querySelector("#bm-bor");
    const mar = mountEl.querySelector("#bm-mar");
    const sizing = mountEl.querySelector("#bm-sizing");
    const target = mountEl.querySelector("#bm-target");
    const readout = mountEl.querySelector("#bm-total-readout");
    const codeOut = mountEl.querySelector("#bm-css-code");

    function update() {
      const p = Number(pad.value);
      const b = Number(bor.value);
      const m = Number(mar.value);
      const s = sizing.value;
      mountEl.querySelector("#bm-pad-val").textContent = p + "px";
      mountEl.querySelector("#bm-bor-val").textContent = b + "px";
      mountEl.querySelector("#bm-mar-val").textContent = m + "px";

      target.style.boxSizing = s;
      target.style.padding = p + "px";
      target.style.borderWidth = b + "px";
      target.style.margin = m + "px";

      const renderedWidth = s === "border-box" ? 220 : (220 + p * 2 + b * 2);
      readout.textContent = "Rendered Box Width: " + renderedWidth + "px (+ " + (m * 2) + "px margin space)";
      codeOut.textContent = `.box { width: 220px; padding: ${p}px; border: ${b}px solid #38bdf8; margin: ${m}px; box-sizing: ${s}; }`;
    }

    [pad, bor, mar, sizing].forEach(el => el.addEventListener("input", update));
    update();
  }

  function renderFlexbox(mountEl) {
    mountEl.innerHTML = `
      <div class="visual-sandbox">
        <h4 style="font-size:var(--text-sm); color:var(--brand-primary); margin-bottom:0.75rem;">Interactive Flexbox Alignment Playground</h4>
        <div class="sandbox-controls">
          <label style="font-size:var(--text-xs);">flex-direction
            <select id="fx-dir" class="form-select" style="padding:0.35rem 0.5rem; margin-top:0.2rem;">
              <option value="row">row</option>
              <option value="row-reverse">row-reverse</option>
              <option value="column">column</option>
            </select>
          </label>
          <label style="font-size:var(--text-xs);">justify-content
            <select id="fx-justify" class="form-select" style="padding:0.35rem 0.5rem; margin-top:0.2rem;">
              <option value="flex-start">flex-start</option>
              <option value="center">center</option>
              <option value="space-between" selected>space-between</option>
              <option value="space-around">space-around</option>
              <option value="space-evenly">space-evenly</option>
            </select>
          </label>
          <label style="font-size:var(--text-xs);">align-items
            <select id="fx-align" class="form-select" style="padding:0.35rem 0.5rem; margin-top:0.2rem;">
              <option value="stretch">stretch</option>
              <option value="center" selected>center</option>
              <option value="flex-start">flex-start</option>
              <option value="flex-end">flex-end</option>
            </select>
          </label>
          <label style="font-size:var(--text-xs);">gap: <strong id="fx-gap-val">12px</strong>
            <input id="fx-gap" type="range" min="0" max="32" value="12" style="width:100%; margin-top:0.4rem;" />
          </label>
        </div>
        <div id="fx-stage" class="sandbox-stage" style="display:flex; min-height:145px;">
          <div class="sandbox-flex-item">1</div>
          <div class="sandbox-flex-item" style="padding-top:1.25rem; padding-bottom:1.25rem;">2 (Tall)</div>
          <div class="sandbox-flex-item">3</div>
          <div class="sandbox-flex-item">4</div>
        </div>
        <pre id="fx-code" style="margin-top:0.75rem; padding:0.65rem; background:var(--bg-editor); color:var(--text-code); border-radius:var(--radius-sm); font-family:var(--font-mono); font-size:0.76rem;"></pre>
      </div>
    `;

    const dir = mountEl.querySelector("#fx-dir");
    const jus = mountEl.querySelector("#fx-justify");
    const ali = mountEl.querySelector("#fx-align");
    const gap = mountEl.querySelector("#fx-gap");
    const stage = mountEl.querySelector("#fx-stage");
    const code = mountEl.querySelector("#fx-code");

    function update() {
      mountEl.querySelector("#fx-gap-val").textContent = gap.value + "px";
      stage.style.flexDirection = dir.value;
      stage.style.justifyContent = jus.value;
      stage.style.alignItems = ali.value;
      stage.style.gap = gap.value + "px";
      code.textContent = `.container { display: flex; flex-direction: ${dir.value}; justify-content: ${jus.value}; align-items: ${ali.value}; gap: ${gap.value}px; }`;
    }

    [dir, jus, ali, gap].forEach(el => el.addEventListener("input", update));
    update();
  }

  function renderGrid(mountEl) {
    mountEl.innerHTML = `
      <div class="visual-sandbox">
        <h4 style="font-size:var(--text-sm); color:var(--brand-primary); margin-bottom:0.75rem;">Interactive CSS Grid 2D Visualizer</h4>
        <div class="sandbox-controls">
          <label style="font-size:var(--text-xs);">grid-template-columns
            <select id="gr-cols" class="form-select" style="padding:0.35rem 0.5rem; margin-top:0.2rem;">
              <option value="repeat(3, 1fr)" selected>repeat(3, 1fr)</option>
              <option value="1fr 2fr 1fr">1fr 2fr 1fr</option>
              <option value="120px 1fr">120px 1fr (Sidebar + Main)</option>
              <option value="repeat(auto-fit, minmax(95px, 1fr))">repeat(auto-fit, minmax(95px, 1fr))</option>
            </select>
          </label>
          <label style="font-size:var(--text-xs);">First Card Span
            <select id="gr-span" class="form-select" style="padding:0.35rem 0.5rem; margin-top:0.2rem;">
              <option value="span 1">span 1 (Normal)</option>
              <option value="span 2">grid-column: span 2</option>
              <option value="1 / -1">grid-column: 1 / -1 (Full Row)</option>
            </select>
          </label>
          <label style="font-size:var(--text-xs);">gap: <strong id="gr-gap-val">12px</strong>
            <input id="gr-gap" type="range" min="4" max="28" value="12" style="width:100%; margin-top:0.4rem;" />
          </label>
        </div>
        <div id="gr-stage" class="sandbox-stage" style="display:grid;">
          <div id="gr-first" class="sandbox-flex-item">Card 1 (Featured)</div>
          <div class="sandbox-flex-item">Card 2</div>
          <div class="sandbox-flex-item">Card 3</div>
          <div class="sandbox-flex-item">Card 4</div>
          <div class="sandbox-flex-item">Card 5</div>
          <div class="sandbox-flex-item">Card 6</div>
        </div>
        <pre id="gr-code" style="margin-top:0.75rem; padding:0.65rem; background:var(--bg-editor); color:var(--text-code); border-radius:var(--radius-sm); font-family:var(--font-mono); font-size:0.76rem;"></pre>
      </div>
    `;

    const cols = mountEl.querySelector("#gr-cols");
    const span = mountEl.querySelector("#gr-span");
    const gap = mountEl.querySelector("#gr-gap");
    const stage = mountEl.querySelector("#gr-stage");
    const first = mountEl.querySelector("#gr-first");
    const code = mountEl.querySelector("#gr-code");

    function update() {
      mountEl.querySelector("#gr-gap-val").textContent = gap.value + "px";
      stage.style.gridTemplateColumns = cols.value;
      stage.style.gap = gap.value + "px";
      first.style.gridColumn = span.value;
      code.textContent = `.grid { display: grid; grid-template-columns: ${cols.value}; gap: ${gap.value}px; }
.card-1 { grid-column: ${span.value}; }`;
    }

    [cols, span, gap].forEach(el => el.addEventListener("input", update));
    update();
  }

  return { mount };
})();
