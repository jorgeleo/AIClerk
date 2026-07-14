/** Escape HTML to prevent XSS. */
export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

export interface ChatMessage {
  role: string;
  content: string;
  artifactPath?: string | null;
  stepStatus?: string;
}

/** Build HTML for a plan overview with progress bar and steps. */
export function buildPlanOverviewHTML(plan: {
  status: string;
  totalSteps: number;
  completedSteps: number;
  steps: Array<{ index: number; description: string; status: string }>;
}): string {
  const pct = plan.totalSteps > 0 ? Math.round((plan.completedSteps / plan.totalSteps) * 100) : 0;

  const stepsHTML = plan.steps.map(s =>
    `<div style="padding:2px 8px;background:${s.status === 'done' || s.status === 'completed' ? '#e6f7ea' : '#fff'};margin-bottom:4px;border-radius:3px;">` +
    `<b>Step ${s.index}</b>: ${escapeHtml(s.description)} — <code>${s.status}</code></div>`
  ).join('');

  return `<!DOCTYPE html><html><body style="font-family:var(--vscode-font-family);padding:16px;">
<h2>AIClerk</h2>
<p>Status: <strong>${plan.status}</strong></p>
<div style="background:#eee;height:18px;border-radius:4px;margin:8px 0;"><div style="background:#52c41a;width:${pct}%;height:100%;border-radius:3px;"></div></div>
<p>${plan.completedSteps}/${plan.totalSteps} steps completed</p>
${stepsHTML}
</body></html>`;
}

/** Build HTML for a single conversation message. */
export function buildMessageHTML(msg: ChatMessage): string {
  const roleClass = msg.role === 'user' ? 'user-msg' : 'agent-msg';
  let html = `<div class="${roleClass}" style="padding:8px;margin:4px 0;border-radius:6px;">`;
  if (msg.role === 'user') html += `<p><b>You:</b> ${escapeHtml(msg.content)}</p>`;
  else html += `<p><b>Agent:</b> ${escapeHtml(msg.content)}</p>`;

  if (msg.artifactPath) {
    html += `<div style="background:#f0f0f0;padding:6px;margin-top:4px;border-radius:3px;font-size:12px;">Artifact: ${escapeHtml(String(msg.artifactPath))}</div>`;
  }
  return html + '</div>';
}
