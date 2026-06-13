export const appConfig = () => ({
  app: {
    name: process.env.APP_NAME ?? 'QAForge',
    port: parseInt(process.env.API_PORT ?? '3001', 10),
    host: process.env.API_HOST ?? '0.0.0.0',
    prefix: process.env.API_PREFIX ?? 'v1',
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  },
});
