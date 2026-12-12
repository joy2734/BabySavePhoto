import 'dotenv/config';
import { isAbsolute } from 'node:path';

if (process.env.NODE_ENV === 'production') {
  if (!isAbsolute(process.env.DATA_FILE ?? '') || !isAbsolute(process.env.SQLITE_FILE ?? ''))
    throw new Error('Configure absolute DATA_FILE and SQLITE_FILE paths on a persistent volume.');
  if (!process.env.CORS_ORIGINS?.split(',').every(origin => origin.trim().startsWith('https://')))
    throw new Error('Production requires explicit HTTPS browser origins.');
}
const { createApp } = await import('./app.js');

const port = Number(process.env.PORT ?? '4000');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port');
}
const host = process.env.HOST ?? '0.0.0.0';
const server = createApp().listen(port, host, () => {
  console.log(`API listening at http://localhost:${port}/api/health`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
