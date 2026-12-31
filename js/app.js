/* ==========================================================================
   WEBDEV ACADEMY — MAIN APPLICATION CONTROLLER
   Enforces strict login gate, hydrates server-gated lessons, syncs progress.
   ========================================================================== */

window.AppState = (function () {
  const PREFIX = (window.ACADEMY_CONFIG && window.ACADEMY_CONFIG.STORAGE_PREFIX) || "wda_v1_";
  const THEME_KEY = PREFIX + "theme";
  const LAST_MOD_KEY = PREFIX + "last_module_";

  let currentUser = null;
  let curriculum = [];
  let flatModules = [];
  let progress = {
    totalXp: 0,
    completedLessons: [],
    completedLabs: [],
    quizScores: {},
    savedCode: {}
  };
  let activeModuleId = null;
  let adminViewOpen = false;

  function setAuthAlert(message, type = "error") {
    const box = document.getElementById("auth-alert");
    if (!box) return;
    if (!message) {
      box.classList.add("hidden");
      box.textContent = "";
      return;
    }
    box.className = `alert alert-${type}`;
    box.textContent = message;
    box.classList.remove("hidden");
  }

  function switchAuthForm(mode, prefillEmail) {
    setAuthAlert("");
    const loginForm = document.getElementById("login-form");
    const regForm = document.getElementById("register-form");
    const otpForm = document.getElementById("otp-form");
    const forgotForm = document.getElementById("forgot-form");
    const tabsBar = document.getElementById("auth-tabs-bar");

    [loginForm, regForm, otpForm, forgotForm].forEach(f => f && f.classList.add("hidden"));

    if (mode === "login" || mode === "register") {
      tabsBar.classList.remove("hidden");
      document.querySelectorAll(".auth-tab").forEach(t => {
        t.classList.toggle("active", t.dataset.authTab === mode);
      });
      (mode === "login" ? loginForm : regForm).classList.remove("hidden");
    } else {
      tabsBar.classList.add("hidden");
      if (mode === "otp") {
        otpForm.classList.remove("hidden");
        if (prefillEmail) document.getElementById("otp-email").value = prefillEmail;
      } else if (mode === "forgot") {
        forgotForm.classList.remove("hidden");
        if (prefillEmail) document.getElementById("reset-email").value = prefillEmail;
      }
    }
  }

  function setSyncStatus(text) {
    const el = document.getElementById("sync-indicator");
    if (el) el.textContent = text;
  }

  function flattenCurriculum(tracks) {
    const list = [];
    tracks.forEach(track => {
      (track.modules || []).forEach(mod => {
        mod.trackId = track.id;
        mod.trackTitle = track.title;
        list.push(mod);
      });
    });
    return list;
  }

  function computeLevel(xp) {
    return Math.floor(Number(xp || 0) / 250) + 1;
  }

  function updateHeaderAndProgressUI() {
    if (!currentUser) return;
    const total = flatModules.length || 25;
    const doneSet = new Set(progress.completedLessons || []);
    const doneCount = flatModules.filter(m => doneSet.has(m.id)).length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    document.getElementById("user-xp-badge").textContent =
      `${Number(progress.totalXp || 0)} XP • Lv ${computeLevel(progress.totalXp)}`;
    document.getElementById("current-user-pill").textContent =
      `${currentUser.username}${currentUser.role === "admin" ? " (Admin)" : ""}`;

    document.getElementById("overall-progress-label").textContent = `${doneCount} / ${total} (${pct}%)`;
    document.getElementById("overall-progress-bar").style.width = `${pct}%`;

    const adminBtn = document.getElementById("toggle-admin-btn");
    if (adminBtn) {
      adminBtn.classList.toggle("hidden", currentUser.role !== "admin");
    }
  }

  function renderSidebar() {
    const container = document.getElementById("sidebar-tracks");
    if (!container) return;
    const doneSet = new Set(progress.completedLessons || []);

    container.innerHTML = curriculum.map(track => {
      const trackDone = (track.modules || []).filter(m => doneSet.has(m.id)).length;
      const itemsHtml = (track.modules || []).map(mod => {
        const isDone = doneSet.has(mod.id);
        const isActive = mod.id === activeModuleId;
        return `
          <li>
            <button type="button" class="module-item-btn ${isActive ? "active" : ""}" data-mod-id="${window.escapeHtml(mod.id)}">
              <span class="module-status-dot ${isDone ? "done" : ""}">${isDone ? "&#10003;" : ""}</span>
              <span style="flex:1;">${window.escapeHtml(mod.title)}</span>
            </button>
          </li>
        `;
      }).join("");

      return `
        <div class="track-group">
          <div class="track-group-header">
            <span>${window.escapeHtml(track.title)}</span>
            <span>${trackDone}/${(track.modules || []).length}</span>
          </div>
          <ul class="module-list">${itemsHtml}</ul>
        </div>
      `;
    }).join("");
  }

  function openModule(moduleId) {
    const mod = flatModules.find(m => m.id === moduleId) || flatModules[0];
    if (!mod) return;
    activeModuleId = mod.id;
    if (currentUser) {
      localStorage.setItem(LAST_MOD_KEY + currentUser.userId, mod.id);
    }

    if (adminViewOpen) {
      toggleAdminView(false);
    }

    const doneSet = new Set(progress.completedLessons || []);
    const isDone = doneSet.has(mod.id);
    const qInfo = (progress.quizScores || {})[mod.id];

    document.getElementById("lesson-track-badge").textContent = mod.trackTitle;
    document.getElementById("lesson-xp-reward").textContent = `+${mod.xp || 100} XP`;
    const statusBadge = document.getElementById("lesson-status-badge");
    statusBadge.textContent = isDone
      ? `Completed${qInfo ? " • Quiz " + qInfo.bestScore + "%" : ""}`
      : "In Progress";
    statusBadge.style.color = isDone ? "var(--status-success)" : "var(--text-muted)";

    document.getElementById("lesson-title").textContent = mod.title;

    // Build rich lesson HTML + code example cards
    let htmlParts = mod.contentHtml || "";
    if (Array.isArray(mod.examples) && mod.examples.length) {
      htmlParts += mod.examples.map((ex, idx) => `
        <div class="code-example-card">
          <div class="code-example-header">
            <span>${window.escapeHtml(ex.title || "Code Example")}</span>
            <button type="button" class="btn btn-secondary btn-sm load-example-btn" data-ex-idx="${idx}" style="padding:0.18rem 0.55rem;">Load in Playground</button>
          </div>
          <pre>${window.escapeHtml(ex.displayCode || ex.html || ex.css || ex.js || "")}</pre>
        </div>
      `).join("");
    }
    const lessonBody = document.getElementById("lesson-body");
    lessonBody.innerHTML = htmlParts;

    // Wire "Load in Playground" buttons
    lessonBody.querySelectorAll(".load-example-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const ex = mod.examples[Number(btn.dataset.exIdx)];
        if (ex && ex.playground) {
          window.Playground.loadSnippetIntoPlayground(ex.playground);
        }
      });
    });

    // Mount visual CSS sandbox if module specifies one
    window.VisualSandboxes.mount(document.getElementById("visual-sandbox-mount"), mod.sandbox || null);

    // Common Pitfall box
    const pitfallBox = document.getElementById("lesson-pitfall");
    if (mod.pitfall) {
      document.getElementById("lesson-pitfall-text").textContent = mod.pitfall;
      pitfallBox.classList.remove("hidden");
    } else {
      pitfallBox.classList.add("hidden");
    }

    // Guided Coding Lab
    document.getElementById("lab-instructions").textContent = mod.labPrompt || "Complete each task in the editor on the right, then click Run & Check Tasks.";
    const hintBox = document.getElementById("lab-hint-box");
    hintBox.textContent = mod.hint || "Review the code examples above and inspect the Virtual Console for syntax hints.";
    hintBox.classList.add("hidden");

    renderTaskChecklist(mod.checks || [], null);

    // Prev / Next navigation buttons
    const idx = flatModules.findIndex(m => m.id === mod.id);
    document.getElementById("prev-lesson-btn").disabled = idx <= 0;
    document.getElementById("next-lesson-btn").disabled = idx >= flatModules.length - 1;

    renderSidebar();
    document.getElementById("lesson-pane").scrollTop = 0;

    // Load starter or saved code into Live Playground
    const cloudCode = (progress.savedCode || {})[mod.id] || null;
    window.Playground.loadModule(mod, currentUser.userId, cloudCode);
  }

  function renderTaskChecklist(checks, results) {
    const ul = document.getElementById("lab-task-list");
    if (!ul) return;
    ul.innerHTML = checks.map((chk, i) => {
      const res = Array.isArray(results) ? results[i] : null;
      const cls = res ? (res.passed ? "passed" : "failed") : "";
      const icon = res ? (res.passed ? "&#10003;" : "&#10007;") : "&#9675;";
      return `<li class="task-item ${cls}"><strong>${icon}</strong><span>${window.escapeHtml(chk.label)}</span></li>`;
    }).join("");
  }

  async function saveCurrentCodeToCloud(silent) {
    if (!activeModuleId || !currentUser) return;
    const buffers = window.Playground.getBuffers();
    setSyncStatus("Saving...");
    try {
      const res = await window.AcademyAPI.request("saveCode", {
        moduleId: activeModuleId,
        code: buffers
      });
      progress.savedCode = progress.savedCode || {};
      progress.savedCode[activeModuleId] = Object.assign({}, buffers, { updatedAt: res.updatedAt });
      setSyncStatus("Synced");
      if (!silent) window.showToast("Playground code saved to your cloud account!", "success");
    } catch (err) {
      setSyncStatus("Offline Draft");
      if (!silent) window.showToast(err.message || "Could not sync code to cloud.", "error");
    }
  }

  function handleValidateLab() {
    const mod = flatModules.find(m => m.id === activeModuleId);
    if (!mod) return;
    window.Playground.runPreview(true, async (results) => {
      renderTaskChecklist(mod.checks || [], results);
      const allPassed = results.length > 0 && results.every(r => r.passed);
      if (allPassed) {
        window.showToast("All coding tasks passed! Now take the Module Mastery Quiz to complete this lesson.", "success");
        await saveCurrentCodeToCloud(true);
        try {
          const res = await window.AcademyAPI.request("recordLabPass", { moduleId: mod.id });
          if (res.progress) {
            progress.totalXp = res.progress.totalXp;
            progress.completedLabs = res.progress.completedLabs || [];
            progress.completedLessons = res.progress.completedLessons || [];
            updateHeaderAndProgressUI();
            renderSidebar();
          }
        } catch (e) {}
      } else {
        window.showToast("Some tasks still need work — check the red items or click Hint.", "warning");
      }
    });
  }

  function openQuizModal() {
    const mod = flatModules.find(m => m.id === activeModuleId);
    if (!mod || !Array.isArray(mod.quiz)) return;
    const modal = document.getElementById("quiz-modal");
    const title = document.getElementById("quiz-modal-title");
    const body = document.getElementById("quiz-modal-body");
    const submitBtn = document.getElementById("submit-quiz-btn");

    title.textContent = `Mastery Quiz — ${mod.title}`;
    submitBtn.disabled = false;
    submitBtn.classList.remove("hidden");

    body.innerHTML = `
      <p style="font-size:var(--text-sm); color:var(--text-muted); margin-bottom:1rem;">
        Score at least <strong>${window.ACADEMY_CONFIG.PASSING_QUIZ_PERCENT || 75}%</strong> to unlock module mastery and earn <strong>+${mod.xp || 100} XP</strong>. Graded securely on the server.
      </p>
      <div id="quiz-feedback-banner" class="hidden"></div>
      <form id="active-quiz-form">
        ${mod.quiz.map((q, qIdx) => `
          <div class="quiz-question-block" data-q-block="${qIdx}">
            <div style="font-weight:700; font-size:var(--text-sm);">${qIdx + 1}. ${window.escapeHtml(q.question)}</div>
            ${q.options.map((opt, oIdx) => `
              <label class="quiz-option-label">
                <input type="radio" name="q_${qIdx}" value="${oIdx}" required />
                <span>${window.escapeHtml(opt)}</span>
              </label>
            `).join("")}
          </div>
        `).join("")}
      </form>
    `;

    modal.classList.remove("hidden");
  }

  async function submitQuizAnswers() {
    const mod = flatModules.find(m => m.id === activeModuleId);
    const form = document.getElementById("active-quiz-form");
    const banner = document.getElementById("quiz-feedback-banner");
    const submitBtn = document.getElementById("submit-quiz-btn");
    if (!mod || !form) return;

    const answers = [];
    for (let i = 0; i < mod.quiz.length; i++) {
      const checked = form.querySelector(`input[name="q_${i}"]:checked`);
      if (!checked) {
        window.showToast(`Please answer question ${i + 1} before submitting.`, "warning");
        return;
      }
      answers.push(Number(checked.value));
    }

    submitBtn.disabled = true;
    setSyncStatus("Grading...");
    try {
      await saveCurrentCodeToCloud(true);
      const res = await window.AcademyAPI.request("submitQuiz", {
        moduleId: mod.id,
        answers: answers
      });

      progress.totalXp = res.progress.totalXp;
      progress.completedLessons = res.progress.completedLessons || [];
      progress.quizScores = res.progress.quizScores || {};

      banner.className = `alert ${res.passed ? "alert-success" : "alert-error"}`;
      banner.innerHTML = `
        <strong>Score: ${res.scorePercent}% (${res.correctCount}/${res.totalQuestions} correct)</strong> —
        ${res.passed ? "Module Mastered! Progress saved to your account." : "Review the highlighted items below and try again."}
      `;
      banner.classList.remove("hidden");

      // Highlight per-question correctness without exposing raw key before submission
      if (Array.isArray(res.questionResults)) {
        res.questionResults.forEach((ok, idx) => {
          const blk = form.querySelector(`[data-q-block="${idx}"]`);
          if (blk) {
            blk.style.borderLeft = `4px solid ${ok ? "var(--status-success)" : "var(--status-danger)"}`;
            blk.style.paddingLeft = "0.75rem";
          }
        });
      }

      updateHeaderAndProgressUI();
      renderSidebar();
      openModule(mod.id); // refresh badges
      setSyncStatus("Synced");
    } catch (err) {
      window.showToast(err.message || "Quiz grading failed.", "error");
      setSyncStatus("Error");
    } finally {
      submitBtn.disabled = false;
    }
  }

  function openCertificateModal() {
    if (!currentUser) return;
    const modal = document.getElementById("cert-modal");
    const body = document.getElementById("cert-modal-body");
    const total = flatModules.length || 25;
    const done = (progress.completedLessons || []).length;
    const pct = Math.round((done / total) * 100);

    body.innerHTML = `
      <div class="certificate-box">
        <div style="font-size:var(--text-xs); text-transform:uppercase; letter-spacing:0.12em; color:var(--brand-primary); font-weight:800;">
          WebDev Academy Official Record
        </div>
        <h2 style="font-size:1.75rem; margin:0.6rem 0;">${pct >= 100 ? "Certificate of Full-Track Mastery" : "Learner Progress Transcript"}</h2>
        <p style="color:var(--text-muted); font-size:var(--text-sm);">Presented to</p>
        <div style="font-size:1.55rem; font-weight:800; margin:0.45rem 0 0.9rem; color:var(--text-primary);">
          ${window.escapeHtml(currentUser.username)}
        </div>
        <p style="font-size:var(--text-sm); color:var(--text-secondary); max-width:480px; margin:0 auto 1.25rem;">
          ${pct >= 100
            ? "For successfully completing all 25 interactive modules, coding labs, and server-graded mastery assessments across HTML5, CSS3, and Modern JavaScript."
            : `Currently completed ${done} of ${total} modules (${pct}%) with ${Number(progress.totalXp || 0)} XP earned. Complete all ${total} modules to unlock your full graduation certificate.`}
        </p>
        <div style="display:flex; justify-content:center; gap:1rem; flex-wrap:wrap; font-size:var(--text-xs); color:var(--text-muted);">
          <span>Total XP: <strong>${Number(progress.totalXp || 0)} XP</strong></span>
          <span>&bull;</span>
          <span>Issued: <strong>${new Date().toLocaleDateString()}</strong></span>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function toggleAdminView(forceState) {
    if (!currentUser || currentUser.role !== "admin") return;
    adminViewOpen = typeof forceState === "boolean" ? forceState : !adminViewOpen;
    document.getElementById("learning-view").classList.toggle("hidden", adminViewOpen);
    document.getElementById("curriculum-sidebar").classList.toggle("hidden", adminViewOpen);
    document.getElementById("admin-view").classList.toggle("hidden", !adminViewOpen);
    document.getElementById("toggle-admin-btn").textContent = adminViewOpen ? "Back to Lessons" : "Admin Dashboard";

    if (adminViewOpen) {
      window.AdminDashboard.refreshDashboard();
    }
  }

  async function enterAuthenticatedWorkspace() {
    setSyncStatus("Loading...");
    const res = await window.AcademyAPI.request("getBootstrapData");
    currentUser = res.user;
    curriculum = res.curriculum || [];
    flatModules = flattenCurriculum(curriculum);
    progress = res.progress || { totalXp: 0, completedLessons: [], completedLabs: [], quizScores: {}, savedCode: {} };

    window.AdminDashboard.setModuleTotal(flatModules.length);

    document.getElementById("auth-screen").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");

    updateHeaderAndProgressUI();
    const remembered = localStorage.getItem(LAST_MOD_KEY + currentUser.userId);
    openModule(remembered || (flatModules[0] && flatModules[0].id));
    setSyncStatus("Synced");
  }

  window.handleForcedLogout = function (reason) {
    currentUser = null;
    curriculum = [];
    flatModules = [];
    document.getElementById("app-shell").classList.add("hidden");
    document.getElementById("auth-screen").classList.remove("hidden");
    switchAuthForm("login");
    if (reason) setAuthAlert(reason, "error");
  };

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }

  function initAuthEvents() {
    if (!window.AcademyAPI.isConfigured()) {
      document.getElementById("api-setup-banner")?.classList.remove("hidden");
    }

    document.querySelectorAll(".auth-tab").forEach(tab => {
      tab.addEventListener("click", () => switchAuthForm(tab.dataset.authTab));
    });

    document.getElementById("goto-forgot-btn")?.addEventListener("click", () => switchAuthForm("forgot"));
    document.getElementById("goto-otp-btn")?.addEventListener("click", () => switchAuthForm("otp"));
    document.querySelectorAll(".back-to-login-btn").forEach(btn => {
      btn.addEventListener("click", () => switchAuthForm("login"));
    });

    // LOG IN
    document.getElementById("login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthAlert("");
      const btn = document.getElementById("login-submit-btn");
      btn.disabled = true;
      try {
        const identifier = document.getElementById("login-identifier").value.trim();
        const password = document.getElementById("login-password").value;
        const res = await window.AcademyAPI.request("login", { identifier, password });
        window.AcademyAPI.setToken(res.sessionToken);
        document.getElementById("login-password").value = "";
        await enterAuthenticatedWorkspace();
      } catch (err) {
        if (err.code === "PENDING_OTP") {
          switchAuthForm("otp", (err.data && err.data.email) || "");
          setAuthAlert(err.message, "info");
        } else {
          setAuthAlert(err.message || "Sign in failed.");
        }
      } finally {
        btn.disabled = false;
      }
    });

    // REGISTER
    document.getElementById("register-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthAlert("");
      const email = document.getElementById("reg-email").value.trim();
      const username = document.getElementById("reg-username").value.trim();
      const password = document.getElementById("reg-password").value;
      const confirmPass = document.getElementById("reg-confirm").value;

      if (password !== confirmPass) {
        setAuthAlert("Passwords do not match.");
        return;
      }

      const btn = document.getElementById("reg-submit-btn");
      btn.disabled = true;
      try {
        const res = await window.AcademyAPI.request("register", { email, username, password });
        if (res.requiresOtp) {
          switchAuthForm("otp", email);
          setAuthAlert(res.message || "Verification code sent to your email.", "success");
        } else if (res.sessionToken) {
          window.AcademyAPI.setToken(res.sessionToken);
          await enterAuthenticatedWorkspace();
        }
      } catch (err) {
        setAuthAlert(err.message || "Registration failed.");
      } finally {
        btn.disabled = false;
      }
    });

    // VERIFY EMAIL OTP
    document.getElementById("otp-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthAlert("");
      const btn = document.getElementById("otp-submit-btn");
      btn.disabled = true;
      try {
        const email = document.getElementById("otp-email").value.trim();
        const otp = document.getElementById("otp-code").value.trim();
        const res = await window.AcademyAPI.request("verifyOtp", { email, otp });
        window.AcademyAPI.setToken(res.sessionToken);
        await enterAuthenticatedWorkspace();
      } catch (err) {
        setAuthAlert(err.message || "Verification failed.");
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById("resend-otp-btn")?.addEventListener("click", async () => {
      const email = document.getElementById("otp-email").value.trim();
      if (!email) {
        setAuthAlert("Enter your email address first.");
        return;
      }
      try {
        const res = await window.AcademyAPI.request("resendOtp", { email });
        setAuthAlert(res.message || "New verification code sent!", "success");
      } catch (err) {
        setAuthAlert(err.message || "Could not resend code.");
      }
    });

    // FORGOT PASSWORD
    document.getElementById("send-reset-code-btn")?.addEventListener("click", async () => {
      const email = document.getElementById("reset-email").value.trim();
      if (!email) {
        setAuthAlert("Enter your registered email first.");
        return;
      }
      try {
        const res = await window.AcademyAPI.request("requestPasswordReset", { email });
        setAuthAlert(res.message || "If that email is registered, a 6-digit reset code has been sent.", "success");
      } catch (err) {
        setAuthAlert(err.message || "Could not send reset code.");
      }
    });

    document.getElementById("forgot-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("reset-submit-btn");
      btn.disabled = true;
      try {
        const email = document.getElementById("reset-email").value.trim();
        const otp = document.getElementById("reset-code").value.trim();
        const newPassword = document.getElementById("reset-new-password").value;
        const res = await window.AcademyAPI.request("confirmPasswordReset", { email, otp, newPassword });
        switchAuthForm("login");
        setAuthAlert(res.message || "Password updated! You can now sign in.", "success");
      } catch (err) {
        setAuthAlert(err.message || "Password reset failed.");
      } finally {
        btn.disabled = false;
      }
    });
  }

  function initWorkspaceEvents() {
    document.getElementById("toggle-sidebar-btn")?.addEventListener("click", () => {
      document.getElementById("curriculum-sidebar")?.classList.toggle("collapsed");
    });

    document.getElementById("sidebar-tracks")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-mod-id]");
      if (btn) openModule(btn.dataset.modId);
    });

    document.getElementById("show-hint-btn")?.addEventListener("click", () => {
      document.getElementById("lab-hint-box")?.classList.toggle("hidden");
    });

    document.getElementById("validate-code-btn")?.addEventListener("click", handleValidateLab);
    document.getElementById("save-code-cloud-btn")?.addEventListener("click", () => saveCurrentCodeToCloud(false));

    document.getElementById("prev-lesson-btn")?.addEventListener("click", () => {
      const idx = flatModules.findIndex(m => m.id === activeModuleId);
      if (idx > 0) openModule(flatModules[idx - 1].id);
    });

    document.getElementById("next-lesson-btn")?.addEventListener("click", () => {
      const idx = flatModules.findIndex(m => m.id === activeModuleId);
      if (idx >= 0 && idx < flatModules.length - 1) openModule(flatModules[idx + 1].id);
    });

    // Quiz Modal
    document.getElementById("open-quiz-btn")?.addEventListener("click", openQuizModal);
    document.getElementById("close-quiz-btn")?.addEventListener("click", () => {
      document.getElementById("quiz-modal")?.classList.add("hidden");
    });
    document.getElementById("submit-quiz-btn")?.addEventListener("click", submitQuizAnswers);

    // Certificate Modal
    document.getElementById("open-cert-btn")?.addEventListener("click", openCertificateModal);
    document.getElementById("close-cert-btn")?.addEventListener("click", () => {
      document.getElementById("cert-modal")?.classList.add("hidden");
    });
    document.getElementById("print-cert-btn")?.addEventListener("click", () => window.print());

    // Admin Toggle
    document.getElementById("toggle-admin-btn")?.addEventListener("click", () => toggleAdminView());
    document.getElementById("admin-back-lessons-btn")?.addEventListener("click", () => toggleAdminView(false));

    // Theme Switcher
    document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "dark";
      applyTheme(current === "dark" ? "light" : "dark");
    });

    // Log Out
    document.getElementById("logout-btn")?.addEventListener("click", async () => {
      try {
        await saveCurrentCodeToCloud(true);
        await window.AcademyAPI.request("logout");
      } catch (e) {}
      window.AcademyAPI.setToken("");
      window.handleForcedLogout("");
    });
  }

  async function boot() {
    const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
    applyTheme(savedTheme);

    window.Playground.init();
    window.CheatSheet.init();
    window.AdminDashboard.init();
    initAuthEvents();
    initWorkspaceEvents();

    if (window.AcademyAPI.isConfigured() && window.AcademyAPI.getToken()) {
      try {
        await enterAuthenticatedWorkspace();
      } catch (e) {
        window.AcademyAPI.setToken("");
      }
    }
  }

  document.addEventListener("DOMContentLoaded", boot);

  return {
    getCurriculum: () => curriculum,
    getUser: () => currentUser,
    updateEmail: (email) => { if (currentUser) currentUser.email = email; }
  };
})();
