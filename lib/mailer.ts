import "server-only";

// Pluggable transactional mailer.
//  • SMTP (any provider: Amazon SES, Zoho, Gmail Workspace, Brevo, Resend SMTP…) when SMTP_HOST is set.
//  • Console fallback otherwise: the email is printed to the server log (dev / preview only).
// Swap in an HTTP API provider by adding another MailTransport and selecting it in getTransport().

export type MailMessage = { to: string; subject: string; text: string; html?: string };
export type MailResult = { delivered: boolean; transport: "smtp" | "console"; messageId?: string };

interface MailTransport {
  name: MailResult["transport"];
  send(msg: MailMessage & { from: string }): Promise<{ messageId?: string }>;
}

const consoleTransport: MailTransport = {
  name: "console",
  async send(msg) {
    console.info(
      `\n[mailer:console] ─────────────────────────────\nFrom: ${msg.from}\nTo: ${msg.to}\nSubject: ${msg.subject}\n\n${msg.text}\n─────────────────────────────────────────────\n`,
    );
    return {};
  },
};

let smtpTransport: MailTransport | null = null;

async function getSmtpTransport(): Promise<MailTransport> {
  if (smtpTransport) return smtpTransport;
  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
  });
  smtpTransport = {
    name: "smtp",
    async send(msg) {
      const info = await transporter.sendMail(msg);
      return { messageId: info.messageId };
    },
  };
  return smtpTransport;
}

export function isSmtpConfigured() {
  return !!process.env.SMTP_HOST;
}

async function getTransport(): Promise<MailTransport> {
  return isSmtpConfigured() ? getSmtpTransport() : consoleTransport;
}

export async function sendMail(msg: MailMessage): Promise<MailResult> {
  const from = process.env.MAIL_FROM ?? `${process.env.GYM_NAME ?? "Aayush Fitness Centre"} <no-reply@localhost>`;
  const transport = await getTransport();
  const res = await transport.send({ ...msg, from });
  return { delivered: transport.name !== "console", transport: transport.name, messageId: res.messageId };
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function passwordResetEmail(args: { name: string; resetUrl: string; expiresMinutes: number }): Omit<MailMessage, "to"> {
  const gym = process.env.GYM_NAME ?? "Aayush Fitness Centre";
  const text =
    `Hi ${args.name},\n\nWe received a request to reset your ${gym} staff password.\n` +
    `Open this link within ${args.expiresMinutes} minutes to choose a new password:\n\n${args.resetUrl}\n\n` +
    `The link works once. If you didn't ask for this, you can ignore this email — your password won't change.\n`;
  const html =
    `<p>Hi ${escapeHtml(args.name)},</p><p>We received a request to reset your ${escapeHtml(gym)} staff password.</p>` +
    `<p><a href="${escapeHtml(args.resetUrl)}">Choose a new password</a> (valid for ${args.expiresMinutes} minutes, single use).</p>` +
    `<p>If you didn't ask for this, ignore this email — your password won't change.</p>`;
  return { subject: `Reset your ${gym} staff password`, text, html };
}
