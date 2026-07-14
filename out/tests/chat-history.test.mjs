var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/ui/chat-renderers.ts
var chat_renderers_exports = {};
__export(chat_renderers_exports, {
  buildMessageHTML: () => buildMessageHTML,
  buildPlanOverviewHTML: () => buildPlanOverviewHTML,
  escapeHtml: () => escapeHtml
});
function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}
function buildPlanOverviewHTML(plan) {
  const pct = plan.totalSteps > 0 ? Math.round(plan.completedSteps / plan.totalSteps * 100) : 0;
  const stepsHTML = plan.steps.map(
    (s) => `<div style="padding:2px 8px;background:${s.status === "done" || s.status === "completed" ? "#e6f7ea" : "#fff"};margin-bottom:4px;border-radius:3px;"><b>Step ${s.index}</b>: ${escapeHtml(s.description)} \u2014 <code>${s.status}</code></div>`
  ).join("");
  return `<!DOCTYPE html><html><body style="font-family:var(--vscode-font-family);padding:16px;">
<h2>AIClerk</h2>
<p>Status: <strong>${plan.status}</strong></p>
<div style="background:#eee;height:18px;border-radius:4px;margin:8px 0;"><div style="background:#52c41a;width:${pct}%;height:100%;border-radius:3px;"></div></div>
<p>${plan.completedSteps}/${plan.totalSteps} steps completed</p>
${stepsHTML}
</body></html>`;
}
function buildMessageHTML(msg) {
  const roleClass = msg.role === "user" ? "user-msg" : "agent-msg";
  let html = `<div class="${roleClass}" style="padding:8px;margin:4px 0;border-radius:6px;">`;
  if (msg.role === "user") html += `<p><b>You:</b> ${escapeHtml(msg.content)}</p>`;
  else html += `<p><b>Agent:</b> ${escapeHtml(msg.content)}</p>`;
  if (msg.artifactPath) {
    html += `<div style="background:#f0f0f0;padding:6px;margin-top:4px;border-radius:3px;font-size:12px;">Artifact: ${escapeHtml(String(msg.artifactPath))}</div>`;
  }
  return html + "</div>";
}
var init_chat_renderers = __esm({
  "src/ui/chat-renderers.ts"() {
    "use strict";
  }
});

// tests/chat-history.test.mjs
import assert from "node:assert";
var failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 ${name} \u2014 ${msg}`);
    failures++;
    throw err;
  }
}
await check("buildPlanOverviewHTML includes step list and status", async () => {
  const ui = await Promise.resolve().then(() => (init_chat_renderers(), chat_renderers_exports));
  const html = ui.buildPlanOverviewHTML({
    status: "executing",
    totalSteps: 3,
    completedSteps: 1,
    steps: [
      { index: 0, description: "Step one", status: "done" },
      { index: 1, description: "Step two", status: "pending" },
      { index: 2, description: "Step three", status: "pending" }
    ]
  });
  if (!html.includes("Step one") || !html.includes("Step two")) {
    throw new Error(`missing steps in HTML: ${html}`);
  }
  assert.ok(html.includes("executing"));
});
await check("buildMessageHTML renders agent and user roles correctly", async () => {
  const ui = await Promise.resolve().then(() => (init_chat_renderers(), chat_renderers_exports));
  const agentMsg = ui.buildMessageHTML({ role: "agent", content: "Hello" });
  if (!agentMsg.includes("<b>Agent:</b>") || !agentMsg.includes("Hello")) throw new Error(`bad agent msg`);
  const userMsg = ui.buildMessageHTML({ role: "user", content: "Hi there" });
  if (!userMsg.includes("<b>You:</b>") || !userMsg.includes("Hi there")) throw new Error(`bad user msg`);
});
await check("buildMessageHTML shows artifact path when present", async () => {
  const ui = await Promise.resolve().then(() => (init_chat_renderers(), chat_renderers_exports));
  const msg = ui.buildMessageHTML({ role: "agent", content: "Done!", artifactPath: "/tmp/output.txt" });
  if (!msg.includes("/tmp/output.txt")) throw new Error(`artifact path not rendered`);
});
await check("buildPlanOverviewHTML renders progress with correct percentage", async () => {
  const ui = await Promise.resolve().then(() => (init_chat_renderers(), chat_renderers_exports));
  const html = ui.buildPlanOverviewHTML({
    status: "completed",
    totalSteps: 4,
    completedSteps: 2,
    // should be 50%
    steps: [
      { index: 0, description: "s1", status: "done" },
      { index: 1, description: "s2", status: "pending" },
      { index: 2, description: "s3", status: "pending" },
      { index: 3, description: "s4", status: "pending" }
    ]
  });
  if (!html.includes("50%") && !html.includes("width:50%")) throw new Error(`expected 50% in progress bar`);
});
await check("escapeHtml properly escapes dangerous characters", async () => {
  const ui = await Promise.resolve().then(() => (init_chat_renderers(), chat_renderers_exports));
  const escaped = ui.escapeHtml("<script>alert(1)</script>");
  if (escaped.includes("<script>")) throw new Error(`xss not escaped: ${escaped}`);
});
if (failures > 0) process.exit(1);
