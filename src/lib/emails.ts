// ── Email templates + sender (Epic 8) ───────────────────────────────────────
// Hand-rolled HTML (deviation from ADR's React Email: zero deps, three simple
// emails). Every email carries an unsubscribe link to /settings.
// Resend sandbox reality: without a verified domain, mail only reaches the
// account owner — that's fine for dogfooding; verify a domain before friends.

import { Resend } from "resend";

export type EmailKind = "digest" | "refine" | "gentle";

const FROM = process.env.EMAIL_FROM ?? "ippo <onboarding@resend.dev>";

export function appUrl(requestUrl?: string): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  if (requestUrl) return new URL(requestUrl).origin;
  return "https://ippo.day";
}

function shell(title: string, bodyHtml: string, unsubscribeBase: string): string {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#fafafa;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:480px;margin:0 auto;padding:32px 20px;">
    <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#171717;">ippo</p>
    <p style="margin:0 0 20px;font-size:11px;color:#a3a3a3;">one step a day</p>
    <h1 style="margin:0 0 12px;font-size:17px;color:#171717;">${title}</h1>
    <div style="font-size:14px;line-height:1.6;color:#404040;">${bodyHtml}</div>
    <p style="margin:24px 0 0;font-size:11px;color:#a3a3a3;">
      <a href="${unsubscribeBase}/settings" style="color:#a3a3a3;">Email preferences</a>
    </p>
  </div>
</body></html>`;
}

export type RefineEmail = {
  habitId: string;
  behavior: string;
  adherencePct: number;
  suggestedReason: string; // display text, e.g. "too hard"
};

export function renderRefineEmail(e: RefineEmail, base: string): { subject: string; html: string } {
  const title = `Time to refine: ${e.behavior}`;
  const body = `
    <p style="margin:0 0 10px;">Your habit <strong>${e.behavior}</strong> has a
    ${e.adherencePct}% completion rate recently. That's a signal about the
    habit, not about you.</p>
    <p style="margin:0 0 16px;">The fix is usually to <strong>shrink it or
    sharpen the cue</strong> — not to try harder. Your streak continues when
    you refine.</p>
    <a href="${base}/habits/${e.habitId}/refine?reason=TOO_HARD"
       style="display:inline-block;background:#171717;color:#fff;padding:10px 16px;border-radius:8px;font-size:14px;text-decoration:none;">
      Refine this habit
    </a>`;
  return { subject: title, html: shell(title, body, base) };
}

export function renderGentleEmail(behavior: string, twoMinuteVersion: string, base: string): { subject: string; html: string } {
  const title = "One miss — never twice";
  const body = `
    <p style="margin:0 0 10px;">You missed <strong>${behavior}</strong> last time.
    That's an accident, not a failure.</p>
    <p style="margin:0 0 16px;">The rule is simple: <strong>never miss twice</strong>.
    The two-minute version counts fully — do just this and you're back on track:</p>
    <p style="margin:0 0 16px;padding:10px 12px;background:#fff;border:1px solid #e5e5e5;border-radius:8px;">${twoMinuteVersion}</p>
    <a href="${base}/today"
       style="display:inline-block;background:#171717;color:#fff;padding:10px 16px;border-radius:8px;font-size:14px;text-decoration:none;">
      Do it now
    </a>`;
  return { subject: "You're one day from back on track", html: shell(title, body, base) };
}

export function renderDigestEmail(
  habits: { statement: string }[],
  base: string
): { subject: string; html: string } {
  const title = "Today's habits";
  const list = habits
    .map((h) => `<li style="margin:0 0 6px;">${h.statement}</li>`)
    .join("");
  const body = `
    <p style="margin:0 0 12px;">Your steps for today:</p>
    <ul style="margin:0 0 16px;padding-left:18px;">${list}</ul>
    <a href="${base}/today"
       style="display:inline-block;background:#171717;color:#fff;padding:10px 16px;border-radius:8px;font-size:14px;text-decoration:none;">
      Open ippo
    </a>`;
  return { subject: `Today's habits (${habits.length})`, html: shell(title, body, base) };
}

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendEmail(
  to: string,
  subject: string,
  html: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const result = await resend.emails.send({ from: FROM, to, subject, html });
    if (result.error) return { ok: false, error: result.error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "send failed" };
  }
}
