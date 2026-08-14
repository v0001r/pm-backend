import type { MailTemplate } from './mail.types';

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(params: {
  heading: string;
  paragraphs: string[];
  actionUrl?: string;
  actionLabel?: string;
  footer?: string;
}) {
  const action =
    params.actionUrl && params.actionLabel
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(params.actionUrl)}" style="display:inline-block;padding:12px 20px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:6px;font-weight:600;">${escapeHtml(params.actionLabel)}</a></p>
         <p style="margin:0;font-size:13px;color:#64748b;">Or copy this link: ${escapeHtml(params.actionUrl)}</p>`
      : '';

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;line-height:1.6;color:#0f172a;max-width:560px;margin:0 auto;padding:24px;">
      <h1 style="margin:0 0 16px;font-size:22px;">${escapeHtml(params.heading)}</h1>
      ${params.paragraphs.map((p) => `<p style="margin:0 0 12px;">${escapeHtml(p)}</p>`).join('')}
      ${action}
      ${params.footer ? `<p style="margin-top:24px;font-size:13px;color:#64748b;">${escapeHtml(params.footer)}</p>` : ''}
    </div>
  `;

  const text = [
    params.heading,
    '',
    ...params.paragraphs,
    params.actionUrl ? `\n${params.actionLabel ?? 'Link'}: ${params.actionUrl}` : '',
    params.footer ? `\n\n${params.footer}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { html, text };
}

export function renderMailTemplate(
  template: MailTemplate,
  context: Record<string, string>,
): { html: string; text: string } {
  switch (template) {
    case 'invitation':
      return layout({
        heading: `Welcome to ${context.companyName}`,
        paragraphs: [
          `Hi ${context.name},`,
          `You've been invited to the ${context.companyName} customer portal.`,
          'Activate your account to set your password and sign in.',
        ],
        actionUrl: context.activateUrl,
        actionLabel: 'Activate account',
      });

    case 'invitation-resent':
      return layout({
        heading: `Portal invitation resent — ${context.companyName}`,
        paragraphs: [
          `Hi ${context.name},`,
          'Your portal invitation has been resent. Use the link below to activate your account.',
        ],
        actionUrl: context.activateUrl,
        actionLabel: 'Activate account',
      });

    case 'staff-invitation':
    case 'staff-invitation-resent':
      return layout({
        heading:
          template === 'staff-invitation-resent'
            ? `Invitation resent — ${context.companyName}`
            : `You're invited to ${context.companyName}`,
        paragraphs: [
          `Hi ${context.name},`,
          `An internal account has been created for you (${context.email}).`,
          `Temporary password: ${context.temporaryPassword}`,
          'Sign in with this password, or activate your account using the link below.',
        ],
        actionUrl: context.activateUrl ?? context.loginUrl,
        actionLabel: 'Activate account',
        footer: context.loginUrl ? `Sign in: ${context.loginUrl}` : undefined,
      });

    case 'password-reset':
      return layout({
        heading: 'Reset your password',
        paragraphs: [
          `Hi ${context.name ?? 'there'},`,
          'We received a request to reset your password. This link expires soon.',
        ],
        actionUrl: context.resetUrl,
        actionLabel: 'Reset password',
      });

    case 'welcome':
      return layout({
        heading: `Welcome to ${context.companyName}`,
        paragraphs: [
          `Hi ${context.name},`,
          'Your account is ready. You can now sign in to the portal.',
        ],
        actionUrl: context.loginUrl,
        actionLabel: 'Sign in',
      });

    default:
      return layout({
        heading: context.companyName ?? 'Helpdesk PM',
        paragraphs: [context.name ?? 'You have a new notification.'],
        actionUrl: context.loginUrl ?? context.resetUrl ?? context.activateUrl,
        actionLabel: 'Open',
      });
  }
}
