/* ==========================================================================
   FULL ADMIN CONTROL DASHBOARD
   Restricted strictly to authenticated role === 'admin' tokens on the server.
   ========================================================================== */

window.AdminDashboard = (function () {
  let cachedUsers = [];
  let cachedMetrics = null;
  let totalModulesCount = 25;

  function setModuleTotal(n) {
    if (n > 0) totalModulesCount = n;
  }

  async function refreshDashboard() {
    const tbody = document.getElementById("admin-users-tbody");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:2rem;">Loading registered learners from Google Sheets...</td></tr>`;
    }
    try {
      const res = await window.AcademyAPI.request("adminGetDashboard");
      cachedUsers = res.users || [];
      cachedMetrics = res.metrics || {};
      if (res.totalModules) totalModulesCount = res.totalModules;
      renderKPIs();
      renderUsersTable();
    } catch (err) {
      window.showToast(err.message || "Failed to load Admin Dashboard", "error");
    }
  }

  function renderKPIs() {
    const grid = document.getElementById("admin-kpi-grid");
    if (!grid || !cachedMetrics) return;
    const m = cachedMetrics;
    grid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Total Registered Accounts</div>
        <div class="kpi-value">${Number(m.totalUsers || 0)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Active Last 7 Days</div>
        <div class="kpi-value" style="color:var(--status-success);">${Number(m.active7d || 0)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Pending Email OTP</div>
        <div class="kpi-value" style="color:var(--status-warning);">${Number(m.pendingOtp || 0)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Avg Course Completion</div>
        <div class="kpi-value" style="color:var(--brand-primary);">${Number(m.avgCompletionPct || 0)}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Global Quiz Average</div>
        <div class="kpi-value">${Number(m.globalQuizAvg || 0)}%</div>
      </div>
    `;
  }

  function getFilteredUsers() {
    const q = (document.getElementById("admin-search-input")?.value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("admin-status-filter")?.value || "ALL";

    return cachedUsers.filter(u => {
      const matchesText = !q ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q);
      if (!matchesText) return false;
      if (statusFilter === "ADMIN") return u.role === "admin";
      if (statusFilter !== "ALL") return u.status === statusFilter;
      return true;
    });
  }

  function formatShortDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function renderUsersTable() {
    const tbody = document.getElementById("admin-users-tbody");
    const countLabel = document.getElementById("admin-count-label");
    if (!tbody) return;

    const list = getFilteredUsers();
    if (countLabel) countLabel.textContent = `Showing ${list.length} of ${cachedUsers.length} accounts`;

    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:2rem;">No matching accounts found.</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(u => {
      const completedCount = (u.completedLessons || []).length;
      const pct = Math.round((completedCount / totalModulesCount) * 100);
      const statusColor = u.status === "ACTIVE" ? "var(--status-success)" : (u.status === "PENDING_OTP" ? "var(--status-warning)" : "var(--status-danger)");

      return `
        <tr>
          <td>
            <div style="font-weight:700;">${window.escapeHtml(u.username)}</div>
            <div style="font-size:var(--text-xs); color:var(--text-muted);">${window.escapeHtml(u.email)}</div>
          </td>
          <td>
            <span class="pill-badge" style="color:${statusColor};">${window.escapeHtml(u.status)}</span>
            ${u.role === "admin" ? `<span class="pill-badge" style="color:var(--brand-primary); margin-left:0.25rem;">ADMIN</span>` : ""}
          </td>
          <td style="font-size:var(--text-xs); color:var(--text-muted);">${window.escapeHtml(formatShortDate(u.createdAt))}</td>
          <td style="font-size:var(--text-xs); color:var(--text-muted);">${window.escapeHtml(formatShortDate(u.lastActive))}</td>
          <td><span class="pill-badge xp-pill">${Number(u.totalXp || 0)} XP</span></td>
          <td>
            <div style="font-size:var(--text-xs); font-weight:600; margin-bottom:0.25rem;">${completedCount} / ${totalModulesCount} (${pct}%)</div>
            <div class="progress-track" style="max-width:130px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
          </td>
          <td><strong>${u.quizAverage != null ? u.quizAverage + "%" : "—"}</strong></td>
          <td>
            <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-admin-act="inspect" data-uid="${window.escapeHtml(u.userId)}">Inspect</button>
              ${u.status === "PENDING_OTP" ? `<button type="button" class="btn btn-success btn-sm" data-admin-act="activate" data-uid="${window.escapeHtml(u.userId)}">Activate</button>` : ""}
              <button type="button" class="btn btn-secondary btn-sm" data-admin-act="resetpass" data-uid="${window.escapeHtml(u.userId)}">Set Pass</button>
              <button type="button" class="btn btn-ghost btn-sm" data-admin-act="suspend" data-uid="${window.escapeHtml(u.userId)}">${u.status === "SUSPENDED" ? "Unsuspend" : "Suspend"}</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }

  async function openLearnerInspector(userId) {
    const modal = document.getElementById("inspector-modal");
    const title = document.getElementById("inspector-title");
    const body = document.getElementById("inspector-body");
    if (!modal || !body) return;

    modal.classList.remove("hidden");
    body.innerHTML = `<p style="color:var(--text-muted);">Loading learner details, quiz history, and saved code...</p>`;

    try {
      const res = await window.AcademyAPI.request("adminInspectUser", { targetUserId: userId });
      const u = res.user;
      const savedCode = res.savedCode || {};
      const quizScores = u.quizScores || {};
      const completed = new Set(u.completedLessons || []);
      const curriculum = window.AppState ? window.AppState.getCurriculum() : [];

      title.textContent = `Learner Inspector — ${u.username} (${u.email})`;

      const moduleRowsHtml = curriculum.flatMap(t => t.modules.map(m => {
        const q = quizScores[m.id];
        const isDone = completed.has(m.id);
        return `
          <tr>
            <td><span class="pill-badge">${window.escapeHtml(t.shortTitle || t.title)}</span></td>
            <td><strong>${window.escapeHtml(m.title)}</strong></td>
            <td>${isDone ? `<span style="color:var(--status-success); font-weight:700;">Completed</span>` : `<span style="color:var(--text-muted);">Not Completed</span>`}</td>
            <td>${q ? `${q.bestScore}% (${q.attempts || 1} attempt${(q.attempts || 1) > 1 ? "s" : ""})` : "—"}</td>
            <td>${savedCode[m.id] ? `<span style="color:var(--brand-primary);">Saved (${window.escapeHtml(formatShortDate(savedCode[m.id].updatedAt))})</span>` : "—"}</td>
          </tr>
        `;
      })).join("");

      const savedKeys = Object.keys(savedCode);
      const savedCodeHtml = savedKeys.length ? savedKeys.map(modId => {
        const entry = savedCode[modId];
        return `
          <div class="code-example-card">
            <div class="code-example-header">
              <span>Module: <strong>${window.escapeHtml(modId)}</strong></span>
              <span>Saved: ${window.escapeHtml(formatShortDate(entry.updatedAt))}</span>
            </div>
            <pre>/* === index.html === */
${window.escapeHtml(entry.html || "")}

/* === style.css === */
${window.escapeHtml(entry.css || "")}

/* === script.js === */
${window.escapeHtml(entry.js || "")}</pre>
          </div>
        `;
      }).join("") : `<p style="color:var(--text-muted); font-size:var(--text-sm);">This learner has not saved any custom playground code to the cloud yet.</p>`;

      body.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1.25rem; padding-bottom:1rem; border-bottom:1px solid var(--border-subtle);">
          <div>
            <span class="pill-badge xp-pill">${Number(u.totalXp || 0)} XP</span>
            <span class="pill-badge">Role: ${window.escapeHtml(u.role)}</span>
            <span class="pill-badge">Status: ${window.escapeHtml(u.status)}</span>
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="insp-toggle-role-btn">${u.role === "admin" ? "Revoke Admin Role" : "Promote to Admin"}</button>
            <button type="button" class="btn btn-secondary btn-sm" id="insp-reset-prog-btn">Reset All Progress</button>
            <button type="button" class="btn btn-danger btn-sm" id="insp-delete-user-btn">Delete Account</button>
          </div>
        </div>

        <h4 style="margin-bottom:0.6rem;">Module &amp; Quiz Breakdown</h4>
        <div class="table-card" style="margin-bottom:1.5rem;">
          <div class="table-scroll" style="max-height:300px;">
            <table class="data-table">
              <thead>
                <tr><th>Track</th><th>Module</th><th>Status</th><th>Best Quiz</th><th>Cloud Code</th></tr>
              </thead>
              <tbody>${moduleRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <h4 style="margin-bottom:0.6rem;">Cloud-Saved Playground Code (${savedKeys.length})</h4>
        ${savedCodeHtml}
      `;

      body.querySelector("#insp-toggle-role-btn")?.addEventListener("click", async () => {
        const nextRole = u.role === "admin" ? "learner" : "admin";
        if (!confirm(`Change ${u.username}'s role to '${nextRole}'?`)) return;
        await runAdminUserMutation("setRole", u.userId, { newRole: nextRole });
        modal.classList.add("hidden");
      });

      body.querySelector("#insp-reset-prog-btn")?.addEventListener("click", async () => {
        if (!confirm(`Reset ALL XP, lesson completions, and quiz scores for ${u.username}?`)) return;
        await runAdminUserMutation("resetProgress", u.userId, {});
        openLearnerInspector(u.userId);
      });

      body.querySelector("#insp-delete-user-btn")?.addEventListener("click", async () => {
        if (!confirm(`Permanently DELETE account '${u.username}' (${u.email}) and all saved records?`)) return;
        await runAdminUserMutation("deleteUser", u.userId, {});
        modal.classList.add("hidden");
      });

    } catch (err) {
      body.innerHTML = `<div class="alert alert-error">${window.escapeHtml(err.message)}</div>`;
    }
  }

  async function runAdminUserMutation(subAction, targetUserId, extra) {
    try {
      const res = await window.AcademyAPI.request("adminManageUser", Object.assign({
        subAction: subAction,
        targetUserId: targetUserId
      }, extra || {}));
      window.showToast(res.message || "Account updated.", "success");
      await refreshDashboard();
    } catch (err) {
      window.showToast(err.message || "Admin action failed.", "error");
    }
  }

  function exportCsvGradebook() {
    if (!cachedUsers.length) {
      window.showToast("No learner records loaded to export.", "warning");
      return;
    }
    const headers = ["UserID", "Username", "Email", "Role", "Status", "JoinedAt", "LastActive", "TotalXP", "CompletedModules", "TotalModules", "CompletionPercent", "QuizAveragePercent"];
    const rows = cachedUsers.map(u => {
      const done = (u.completedLessons || []).length;
      const pct = Math.round((done / totalModulesCount) * 100);
      return [
        u.userId,
        u.username,
        u.email,
        u.role,
        u.status,
        u.createdAt || "",
        u.lastActive || "",
        u.totalXp || 0,
        done,
        totalModulesCount,
        pct,
        u.quizAverage != null ? u.quizAverage : ""
      ].map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `webdev-academy-gradebook-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function init() {
    document.getElementById("admin-refresh-btn")?.addEventListener("click", refreshDashboard);
    document.getElementById("admin-export-csv-btn")?.addEventListener("click", exportCsvGradebook);
    document.getElementById("admin-search-input")?.addEventListener("input", renderUsersTable);
    document.getElementById("admin-status-filter")?.addEventListener("change", renderUsersTable);

    document.getElementById("close-inspector-btn")?.addEventListener("click", () => {
      document.getElementById("inspector-modal")?.classList.add("hidden");
    });

    document.getElementById("admin-users-tbody")?.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-admin-act]");
      if (!btn) return;
      const act = btn.dataset.adminAct;
      const uid = btn.dataset.uid;
      const user = cachedUsers.find(x => x.userId === uid);
      if (!user) return;

      if (act === "inspect") {
        openLearnerInspector(uid);
      } else if (act === "activate") {
        await runAdminUserMutation("activate", uid);
      } else if (act === "suspend") {
        const nextStatus = user.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
        await runAdminUserMutation("setStatus", uid, { newStatus: nextStatus });
      } else if (act === "resetpass") {
        const tempPassword = prompt(`Enter a new password for ${user.username} (min 8 chars, upper, lower & number):`, "Student#2027!");
        if (!tempPassword) return;
        await runAdminUserMutation("resetPassword", uid, { newPassword: tempPassword });
      }
    });

    // Admin Self-Security Modal
    const secModal = document.getElementById("admin-sec-modal");
    document.getElementById("admin-security-btn")?.addEventListener("click", () => {
      const me = window.AppState ? window.AppState.getUser() : null;
      if (me) {
        document.getElementById("admin-new-email").value = me.email || "";
      }
      document.getElementById("admin-cur-pass").value = "";
      document.getElementById("admin-new-pass").value = "";
      secModal.classList.remove("hidden");
    });
    document.getElementById("close-admin-sec-btn")?.addEventListener("click", () => secModal.classList.add("hidden"));

    document.getElementById("admin-sec-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const newEmail = document.getElementById("admin-new-email").value.trim();
      const currentPassword = document.getElementById("admin-cur-pass").value;
      const newPassword = document.getElementById("admin-new-pass").value;
      try {
        const res = await window.AcademyAPI.request("updateOwnCredentials", {
          newEmail,
          currentPassword,
          newPassword
        });
        window.showToast(res.message || "Admin credentials updated!", "success");
        if (window.AppState && res.email) window.AppState.updateEmail(res.email);
        secModal.classList.add("hidden");
        refreshDashboard();
      } catch (err) {
        window.showToast(err.message || "Could not update credentials.", "error");
      }
    });
  }

  return {
    init,
    refreshDashboard,
    setModuleTotal
  };
})();
