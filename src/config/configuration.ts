export default () => ({
  port: parseInt(process.env.PORT ?? '3001', 10),
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/mern-pm-tool',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:8080',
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
  },
  invitation: {
    expiresInHours: parseInt(process.env.INVITATION_EXPIRES_HOURS ?? '72', 10),
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:8080',
  },
  employeeId: {
    mode: process.env.EMPLOYEE_ID_MODE ?? 'auto',
  },
});
