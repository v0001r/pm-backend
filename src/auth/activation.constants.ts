export const ACTIVATION_ERROR_CODES = {
  INVALID: 'ACTIVATION_TOKEN_INVALID',
  EXPIRED: 'ACTIVATION_TOKEN_EXPIRED',
  USED: 'ACTIVATION_TOKEN_USED',
} as const;

export type ActivationErrorCode =
  (typeof ACTIVATION_ERROR_CODES)[keyof typeof ACTIVATION_ERROR_CODES];

export const ACTIVATION_ERROR_MESSAGES: Record<ActivationErrorCode, string> = {
  [ACTIVATION_ERROR_CODES.INVALID]: 'This activation link is invalid.',
  [ACTIVATION_ERROR_CODES.EXPIRED]:
    'This activation link has expired. Please request a new invitation.',
  [ACTIVATION_ERROR_CODES.USED]: 'This activation link has already been used.',
};
