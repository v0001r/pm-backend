function parseCorsOrigins(value?: string) {
  const origins = (value ?? 'http://localhost:8080')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return [...new Set(origins)];
}

export default () => ({
  port: Number(process.env.PORT) || 3001,
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/mern-pm-tool',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
  corsOrigin: parseCorsOrigins(process.env.CORS_ORIGIN)[0] ?? 'http://localhost:8080',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'change-me-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  },
  passwordReset: {
    expiresInMinutes: parseInt(process.env.PASSWORD_RESET_EXPIRES_MINUTES ?? '30', 10),
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:8080',
  },
  throttle: {
    ttl: parseInt(process.env.THROTTLE_TTL ?? '60', 10),
    limit: parseInt(process.env.THROTTLE_LIMIT ?? '100', 10),
  },
  mail: {
    enabled: process.env.MAIL_ENABLED === 'true',
    from: process.env.MAIL_FROM ?? 'noreply@helpdesk.local',
    fromName: process.env.MAIL_FROM_NAME ?? 'Helpdesk PM',
    apiToken: process.env.MAILTRAP_API_TOKEN ?? '',
    sandbox: process.env.MAILTRAP_USE_SANDBOX !== 'false',
    inboxId: parseInt(process.env.MAILTRAP_INBOX_ID ?? '0', 10) || undefined,
  },
  invitation: {
    expiresInHours: parseInt(process.env.INVITATION_EXPIRES_HOURS ?? '72', 10),
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:8080',
  },
  employeeId: {
    mode: process.env.EMPLOYEE_ID_MODE ?? 'auto',
  },
  s3: {
    region: process.env.AWS_REGION ?? 'ap-south-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
    bucket: process.env.AWS_S3_BUCKET ?? 'cdn.mirakitech.com',
    cdnBaseUrl: process.env.AWS_CDN_BASE_URL ?? 'https://cdn.mirakitech.com',
    appPrefix: process.env.AWS_S3_APP_PREFIX ?? 'pm-tool',
  },
});
