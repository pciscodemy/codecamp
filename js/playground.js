/* ==========================================================================
   LIVE HTML/CSS/JS PLAYGROUND, VIRTUAL CONSOLE & ISOLATED SANDBOX VALIDATOR
   Runs student code inside <iframe sandbox="allow-scripts"> (no allow-same-origin).
   ========================================================================== */

window.Playground = (function () {
  const PREFIX = (window.ACADEMY_CONFIG && window.ACADEMY_CONFIG.STORAGE_PREFIX) || "wda_v1_";
  let activeTab = "html";
  let currentModule = null;
  let currentUserId = "anon";
  let buffers = { html: "", css: "", js: "" };
  let consoleCount = 0;
  let pendingValidationCallback = null;
  let currentRunToken = "";
  let debounceTimer = null;

  function draftStorageKey(userId, moduleId) {
    return `${PREFIX}draft_${userId}_${moduleId}`;
  }

  function updateGutter() {
    const editor = document.getElementById("code-editor");
    const gutter = document.getElementById("editor-gutter");
    if (!editor || !gutter) return;
    const lines = (editor.value || "").split("\n").length;
    const nums = [];
    for (let i = 1; i <= lines; i++) nums.push(i);
    gutter.textContent = nums.join("\n");
    gutter.scrollTop = editor.scrollTop;
  }

  function clearConsole() {
    const logs = document.getElementById("console-logs");
    const countEl = document.getElementById("console-count");
    consoleCount = 0;
    if (logs) logs.innerHTML = "";
    if (countEl) countEl.textContent = "0";
  }

  function appendConsole(level, text) {
    const logs = document.getElementById("console-logs");
    const countEl = document.getElementById("console-count");
    if (!logs) return;
    consoleCount++;
    if (countEl) countEl.textContent = String(consoleCount);
    const line = document.createElement("div");
    line.className = "console-line " + (level || "log");
    const prefix = level === "error" ? "[Error] " : level === "warn" ? "[Warn] " : level === "system" ? "[System] " : "> ";
    line.textContent = prefix + text;
    logs.appendChild(line);
    logs.scrollTop = logs.scrollHeight;
  }

  function saveLocalDraft() {
    if (!currentModule) return;
    try {
      localStorage.setItem(draftStorageKey(currentUserId, currentModule.id), JSON.stringify(buffers));
      const ts = document.getElementById("autosave-timestamp");
      if (ts) {
        const now = new Date();
        ts.textContent = "Draft saved locally at " + now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    } catch (e) {
      // Ignore quota exceeded
    }
  }

  function loadModule(moduleObj, userId, cloudSavedCode) {
    currentModule = moduleObj;
    currentUserId = userId || "anon";
    const starter = moduleObj.starterCode || { html: "", css: "", js: "" };
    let initial = {
      html: starter.html || "",
      css: starter.css || "",
      js: starter.js || ""
    };

    if (cloudSavedCode && (cloudSavedCode.html || cloudSavedCode.css || cloudSavedCode.js)) {
      initial = {
        html: cloudSavedCode.html != null ? cloudSavedCode.html : initial.html,
        css: cloudSavedCode.css != null ? cloudSavedCode.css : initial.css,
        js: cloudSavedCode.js != null ? cloudSavedCode.js : initial.js
      };
    }

    try {
      const localRaw = localStorage.getItem(draftStorageKey(currentUserId, moduleObj.id));
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (parsed && typeof parsed === "object") {
          initial = {
            html: parsed.html != null ? parsed.html : initial.html,
            css: parsed.css != null ? parsed.css : initial.css,
            js: parsed.js != null ? parsed.js : initial.js
          };
        }
      }
    } catch (e) {}

    buffers = initial;
    // Choose most relevant default tab for the track
    if (moduleObj.trackId === "track-css" && buffers.css) {
      switchTab("css", true);
    } else if (moduleObj.trackId === "track-js" && buffers.js) {
      switchTab("js", true);
    } else {
      switchTab("html", true);
    }

    runPreview(false);
  }

  function switchTab(tabName, skipSaveCurrent) {
    const editor = document.getElementById("code-editor");
    if (!skipSaveCurrent && editor) {
      buffers[activeTab] = editor.value;
    }
    activeTab = tabName;
    document.querySelectorAll(".file-tab").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.editorTab === tabName);
    });
    if (editor) {
      editor.value = buffers[activeTab] || "";
      updateGutter();
    }
  }

  function loadSnippetIntoPlayground(snippetObj) {
    const editor = document.getElementById("code-editor");
    if (snippetObj.html != null) buffers.html = snippetObj.html;
    if (snippetObj.css != null) buffers.css = snippetObj.css;
    if (snippetObj.js != null) buffers.js = snippetObj.js;
    if (editor) {
      editor.value = buffers[activeTab] || "";
      updateGutter();
    }
    saveLocalDraft();
    runPreview(false);
    window.showToast("Loaded example into Live Playground!", "info");
  }

  function buildSrcDoc(runToken, checksToRun) {
    const rawSourcesPayload = JSON.stringify({
      html: buffers.html,
      css: buffers.css,
      js: buffers.js
    }).replace(/<\/script/gi, "<\\/script");

    const checksPayload = JSON.stringify(checksToRun || []).replace(/<\/script/gi, "<\\/script");
    const safeUserJs = (buffers.js || "").replace(/<\/script/gi, "<\\/script");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 16px; color: #0f172a; }
</style>
<style id="__student_css__">
${buffers.css || ""}
</style>
</head>
<body>
${buffers.html || ""}
<script>
(function() {
  const RUN_TOKEN = ${JSON.stringify(runToken)};
  const SOURCES = ${rawSourcesPayload};
  const CHECKS = ${checksPayload};

  function send(type, payload) {
    parent.postMessage({ __wdaSandbox: true, token: RUN_TOKEN, type: type, payload: payload }, "*");
  }

  function formatArg(a) {
    if (a === null) return "null";
    if (a === undefined) return "undefined";
    if (typeof a === "object") {
      try { return JSON.stringify(a); } catch (e) { return String(a); }
    }
    return String(a);
  }

  ["log", "info", "warn", "error"].forEach(function(level) {
    const orig = console[level];
    console[level] = function() {
      const msg = Array.prototype.slice.call(arguments).map(formatArg).join(" ");
      send("console", { level: level === "info" ? "log" : level, text: msg });
      if (orig) orig.apply(console, arguments);
    };
  });

  window.addEventListener("error", function(e) {
    send("console", { level: "error", text: (e.message || "Runtime Error") + (e.lineno ? " (line " + e.lineno + ")" : "") });
  });

  window.addEventListener("unhandledrejection", function(e) {
    send("console", { level: "error", text: "Unhandled Promise: " + (e.reason && e.reason.message ? e.reason.message : String(e.reason)) });
  });

  window.__runWdaValidation = function() {
    if (!CHECKS || !CHECKS.length) return;
    const results = CHECKS.map(function(chk) {
      let passed = false;
      try {
        if (chk.type === "selectorExists") {
          passed = !!document.querySelector(chk.selector);
        } else if (chk.type === "selectorCount") {
          const count = document.querySelectorAll(chk.selector).length;
          passed = count >= (chk.min || 1);
        } else if (chk.type === "textContains") {
          const nodes = document.querySelectorAll(chk.selector);
          nodes.forEach(function(n) {
            const t = (n.textContent || "").trim();
            if (chk.nonEmpty && t.length > 0 && (!chk.text || t.toLowerCase().includes(chk.text.toLowerCase()))) {
              passed = true;
            } else if (!chk.nonEmpty && chk.text && t.toLowerCase().includes(chk.text.toLowerCase())) {
              passed = true;
            }
          });
        } else if (chk.type === "attrExists") {
          const nodes = document.querySelectorAll(chk.selector);
          nodes.forEach(function(n) {
            const val = n.getAttribute(chk.attr);
            if (val !== null && (!chk.nonEmpty || val.trim().length > 0)) {
              if (!chk.expected || val.trim().toLowerCase() === chk.expected.toLowerCase()) {
                passed = true;
              }
            }
          });
        } else if (chk.type === "computedStyle") {
          const el = document.querySelector(chk.selector);
          if (el) {
            const val = (window.getComputedStyle(el)[chk.prop] || "").toLowerCase();
            const allowed = Array.isArray(chk.expected) ? chk.expected : [chk.expected];
            passed = allowed.some(function(exp) { return val.includes(String(exp).toLowerCase()); });
          }
        } else if (chk.type === "codeMatch") {
          const hay = String(SOURCES[chk.target || "html"] || "");
          const re = new RegExp(chk.pattern, chk.flags || "i");
          passed = re.test(hay);
        } else if (chk.type === "jsEval" || chk.type === "domInteraction") {
          const fn = new Function(chk.script);
          passed = !!fn();
        }
      } catch (err) {
        passed = false;
      }
      return { label: chk.label, passed: passed };
    });
    send("validation", results);
  };
})();
<\/script>
<script>
try {
${safeUserJs}
} catch (__err) {
  console.error(__err && __err.message ? __err.message : String(__err));
}
setTimeout(function() {
  if (typeof window.__runWdaValidation === "function") {
    window.__runWdaValidation();
  }
}, 80);
<\/script>
</body>
</html>`;
  }

  function runPreview(validateTasks, onValidationDone) {
    const editor = document.getElementById("code-editor");
    const iframe = document.getElementById("preview-iframe");
    if (editor) buffers[activeTab] = editor.value;
    saveLocalDraft();
    clearConsole();

    currentRunToken = "run_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const checks = (validateTasks && currentModule && currentModule.checks) ? currentModule.checks : [];
    pendingValidationCallback = validateTasks ? (onValidationDone || null) : null;

    if (iframe) {
      iframe.srcdoc = buildSrcDoc(currentRunToken, checks);
    }
  }

  function resetToStarter() {
    if (!currentModule) return;
    if (!confirm("Reset index.html, style.css, and script.js back to this lesson's starter code?")) return;
    const starter = currentModule.starterCode || { html: "", css: "", js: "" };
    buffers = {
      html: starter.html || "",
      css: starter.css || "",
      js: starter.js || ""
    };
    const editor = document.getElementById("code-editor");
    if (editor) {
      editor.value = buffers[activeTab] || "";
      updateGutter();
    }
    saveLocalDraft();
    runPreview(false);
  }

  function getBuffers() {
    const editor = document.getElementById("code-editor");
    if (editor) buffers[activeTab] = editor.value;
    return Object.assign({}, buffers);
  }

  function init() {
    const editor = document.getElementById("code-editor");
    const gutter = document.getElementById("editor-gutter");

    document.querySelectorAll(".file-tab").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.editorTab, false));
    });

    if (editor) {
      editor.addEventListener("input", () => {
        buffers[activeTab] = editor.value;
        updateGutter();
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          saveLocalDraft();
        }, 500);
      });

      editor.addEventListener("scroll", () => {
        if (gutter) gutter.scrollTop = editor.scrollTop;
      });

      // Support Tab indentation inside textarea
      editor.addEventListener("keydown", (e) => {
        if (e.key === "Tab") {
          e.preventDefault();
          const start = editor.selectionStart;
          const end = editor.selectionEnd;
          editor.value = editor.value.substring(0, start) + "  " + editor.value.substring(end);
          editor.selectionStart = editor.selectionEnd = start + 2;
          buffers[activeTab] = editor.value;
          updateGutter();
        }
      });
    }

    const runBtn = document.getElementById("run-preview-btn");
    if (runBtn) runBtn.addEventListener("click", () => runPreview(false));

    const resetBtn = document.getElementById("reset-code-btn");
    if (resetBtn) resetBtn.addEventListener("click", resetToStarter);

    const clearBtn = document.getElementById("clear-console-btn");
    if (clearBtn) clearBtn.addEventListener("click", clearConsole);

    const toggleConsoleBtn = document.getElementById("toggle-console-btn");
    const consoleDrawer = document.getElementById("console-drawer");
    if (toggleConsoleBtn && consoleDrawer) {
      toggleConsoleBtn.addEventListener("click", () => {
        const min = consoleDrawer.classList.toggle("minimized");
        toggleConsoleBtn.textContent = min ? "Expand" : "Minimize";
      });
    }

    window.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg || !msg.__wdaSandbox || msg.token !== currentRunToken) return;
      if (msg.type === "console" && msg.payload) {
        appendConsole(msg.payload.level, msg.payload.text);
      } else if (msg.type === "validation" && Array.isArray(msg.payload)) {
        if (typeof pendingValidationCallback === "function") {
          const cb = pendingValidationCallback;
          pendingValidationCallback = null;
          cb(msg.payload);
        }
      }
    });
  }

  return {
    init,
    loadModule,
    runPreview,
    getBuffers,
    loadSnippetIntoPlayground
  };
})();
