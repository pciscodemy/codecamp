/* ==========================================================================
   CORS-SAFE GOOGLE APPS SCRIPT API CLIENT & XSS HELPERS
   Uses text/plain POST payloads to avoid browser CORS preflight rejections.
   ========================================================================== */

window.escapeHtml = function (value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

window.showToast = function (message, tone) {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = "toast";
  if (tone === "error") el.style.borderLeftColor = "var(--status-danger)";
  if (tone === "success") el.style.borderLeftColor = "var(--status-success)";
  if (tone === "warning") el.style.borderLeftColor = "var(--status-warning)";
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 220ms ease";
    setTimeout(() => el.remove(), 240);
  }, 3600);
};

window.AcademyAPI = (function () {
  const PREFIX = (window.ACADEMY_CONFIG && window.ACADEMY_CONFIG.STORAGE_PREFIX) || "wda_v1_";
  const TOKEN_KEY = PREFIX + "session_token";

  function isConfigured() {
    const url = (window.ACADEMY_CONFIG && window.ACADEMY_CONFIG.APPS_SCRIPT_URL) || "";
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(url.trim());
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setToken(token) {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  async function request(action, payload = {}) {
    if (!isConfigured()) {
      throw new Error("Backend URL not configured yet. Open js/config.js and paste your Google Apps Script /exec URL.");
    }
    const url = window.ACADEMY_CONFIG.APPS_SCRIPT_URL.trim();
    const bodyObj = Object.assign({}, payload, {
      action: action,
      sessionToken: getToken()
    });

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(bodyObj),
      redirect: "follow"
    });

    if (!response.ok) {
      throw new Error("Network error (" + response.status + ") contacting Google Apps Script.");
    }

    const data = await response.json();
    if (!data.ok) {
      if (data.code === "SESSION_INVALID" || data.code === "SESSION_EXPIRED") {
        setToken("");
        if (typeof window.handleForcedLogout === "function") {
          window.handleForcedLogout(data.error || "Your session expired. Please sign in again.");
        }
      }
      const err = new Error(data.error || "Request failed.");
      err.code = data.code || "API_ERROR";
      err.data = data;
      throw err;
    }
    return data;
  }

  return {
    isConfigured,
    getToken,
    setToken,
    request
  };
})();
