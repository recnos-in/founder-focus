// Founder Focus — content script.
// Runs on feed surfaces. Asks the service worker for a decision, and if blocked
// replaces the page with a friction screen. Time-on-feed is reported so the
// daily budget can be enforced.

const api = typeof browser !== "undefined" ? browser : chrome;

// MutationObserver-based guard: YouTube/Instagram are SPAs, so a full page
// replacement is re-applied if the site re-renders over it.
let blocked = false;
let observer = null;

function send(msg) {
  return new Promise((resolve) => {
    try {
      api.runtime.sendMessage(msg, (res) => {
        if (api.runtime.lastError) resolve(null);
        else resolve(res);
      });
    } catch {
      resolve(null);
    }
  });
}

function clearGuard() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  document.getElementById("founder-focus-overlay")?.remove();
  blocked = false;
  document.documentElement.style.removeProperty("overflow");
}

function paint(decision) {
  if (document.getElementById("founder-focus-overlay")) return;
  const overlay = document.createElement("div");
  overlay.id = "founder-focus-overlay";
  overlay.innerHTML = `
    <div class="ff-card">
      <div class="ff-mark">FOUNDER FOCUS</div>
      <h1>${escapeHtml(decision.label || "This feed")} is paused.</h1>
      <p class="ff-why">${whyText(decision)}</p>
      <div class="ff-stats">
        <div><span>Focus window</span><strong>${escapeHtml((decision.windows || []).join(" · ") || "off")}</strong></div>
        <div><span>Scroll budget left today</span><strong>${decision.remaining ?? 0} min</strong></div>
        <div><span>Blocked today</span><strong>${decision.blockedCount ?? 0}</strong></div>
      </div>
      <div class="ff-actions">
        <button id="ff-leave" class="ff-primary">Go do the actual work →</button>
        ${decision.overrideAllowed ? '<button id="ff-override">I need this for a specific reason</button>' : '<p class="ff-locked">Hard mode is on. No override.</p>'}
      </div>
      <p class="ff-foot">Your history: 91% of feed visits were scroll-only, avg depth 0.08/3. Long-form learning and AI/builds scored 1.0+. The feed is not where your good ideas came from.</p>
    </div>
  `;
  const style = document.createElement("style");
  style.textContent = `
    #founder-focus-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;
      background:#0b0b0c;color:#f5f3ee;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px}
    #founder-focus-overlay .ff-card{max-width:520px;width:100%;border:1px solid #2a2a2e;border-radius:14px;padding:28px;background:#121214}
    #founder-focus-overlay .ff-mark{font-size:11px;letter-spacing:.18em;color:#c8a45c;margin-bottom:14px}
    #founder-focus-overlay h1{font-size:22px;line-height:1.25;margin:0 0 10px;font-weight:600}
    #founder-focus-overlay .ff-why{color:#a9a49a;font-size:14px;line-height:1.5;margin:0 0 20px}
    #founder-focus-overlay .ff-stats{display:grid;gap:8px;margin-bottom:22px}
    #founder-focus-overlay .ff-stats div{display:flex;justify-content:space-between;font-size:13px;padding:9px 12px;background:#19191c;border-radius:8px}
    #founder-focus-overlay .ff-stats span{color:#8f8a81}
    #founder-focus-overlay .ff-actions{display:grid;gap:8px}
    #founder-focus-overlay button{font:inherit;font-size:14px;padding:12px;border-radius:9px;border:1px solid #2f2f34;background:#19191c;color:#e9e5dc;cursor:pointer}
    #founder-focus-overlay button.ff-primary{background:#e9e5dc;color:#111;border-color:#e9e5dc;font-weight:600}
    #founder-focus-overlay .ff-foot{margin:18px 0 0;font-size:12px;line-height:1.6;color:#6f6a62}
    #founder-focus-overlay .ff-locked{margin:0;padding:11px 12px;border-radius:9px;border:1px dashed #3a2f2c;color:#a3806f;font-size:12px;text-align:center}
    #founder-focus-overlay textarea{width:100%;box-sizing:border-box;min-height:64px;margin-top:8px;padding:10px;border-radius:8px;border:1px solid #2f2f34;background:#0f0f11;color:#e9e5dc;font:inherit;font-size:13px}
  `;
  overlay.prepend(style);
  (document.body || document.documentElement).appendChild(overlay);
  document.documentElement.style.setProperty("overflow", "hidden");

  overlay.querySelector("#ff-leave").addEventListener("click", () => {
    // Bounce out of the tab; history.back() if we arrived from somewhere else.
    if (window.history.length > 1) window.history.back();
    else window.location.replace("about:blank");
  });

  const overrideBtn = overlay.querySelector("#ff-override");
  if (overrideBtn) {
    overrideBtn.addEventListener("click", () => {
      if (overlay.querySelector("#ff-reason")) return;
      const wrap = document.createElement("div");
      wrap.innerHTML = `<textarea id="ff-reason" maxlength="140" placeholder="One sentence: what specific thing do you need here? (saved to your log)"></textarea>
        <button id="ff-confirm">Unlock for 15 minutes</button>`;
      overlay.querySelector(".ff-actions").appendChild(wrap);
      wrap.querySelector("#ff-confirm").addEventListener("click", async () => {
        const reason = wrap.querySelector("#ff-reason").value.trim();
        if (reason.length < 8) {
          wrap.querySelector("#ff-reason").style.borderColor = "#a3564a";
          return;
        }
        await send({ type: "override", reason, surface: decision.surface });
        clearGuard();
      });
    });
  }
}

function whyText(d) {
  switch (d.reason) {
    case "focus-window":
      return "You're inside a focus window. This is one of the two blocks where your history shows scrolling clusters hardest.";
    case "budget":
      return "You've used today's scroll budget. Whatever you're looking for, it wasn't in the feed for the last few hundred opens.";
    case "feed-always":
      return "Feed surfaces are blocked by default — not the whole site. Long-form video and search still work.";
    case "blocklist":
      return "This host is on your hard block list.";
    default:
      return "This feed is paused by your own rules.";
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function evaluate() {
  const res = await send({ type: "decide", url: location.href });
  if (!res) return;
  if (res.block) {
    blocked = true;
    paint(res);
    if (!observer && document.documentElement) {
      observer = new MutationObserver(() => {
        if (blocked && !document.getElementById("founder-focus-overlay")) {
          paint(res);
        }
      });
      observer.observe(document.documentElement, { childList: true });
    }
  } else {
    clearGuard();
    // Report dwell time on the feed so the budget drains.
    send({ type: "dwell", ms: 0, surface: res.surface });
  }
}

// SPA navigation: re-evaluate on URL change.
let lastUrl = location.href;
setInterval(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    clearGuard();
    evaluate();
  }
}, 800);

// Heartbeat: tell the worker how long this feed tab has been visible.
setInterval(() => {
  if (document.visibilityState === "visible") send({ type: "tick", ms: 10000 });
}, 10000);

evaluate();
