export type MailTemplate =
  | 'invitation'
  | 'invitation-resent'
  | 'staff-invitation'
  | 'staff-invitation-resent'
  | 'password-reset'
  | 'welcome';

export interface MailPayload {
  to: string;
  subject: string;
  template: MailTemplate;
  context: Record<string, string>;
}

export type MailDeliveryMode = 'live' | 'log-only' | 'disabled' | 'misconfigured';

export interface MailDeliveryStatus {
  available: boolean;
  mode: MailDeliveryMode;
  message: string;
}
