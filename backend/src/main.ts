import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { config } from 'dotenv';
import { resolve } from 'path';
import { AppModule } from './app.module'
import { requestContextMiddleware } from './common/request-context';

config({ path: resolve(__dirname, '../.env') });

function validateRuntimeConfig() {
  const missing = ['DATABASE_URL', 'JWT_ACCESS_SECRET'].filter(
    (name) => !process.env[name],
  );

  if (missing.length) {
    throw new Error(
      `Missing required runtime configuration: ${missing.join(', ')}. ` +
      'See backend/.env.example.',
    );
  }

  if (process.env.JWT_ACCESS_SECRET!.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 characters.');
  }
}

async function bootstrap() {
  validateRuntimeConfig();
  const app = await NestFactory.create(AppModule)
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
  if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) {
    app.getHttpAdapter().getInstance().set('trust proxy', trustProxyHops);
  }
  app.use(requestContextMiddleware);
  const origins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({ origin: origins, credentials: true });
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
  app.setGlobalPrefix('api')
  await app.listen(Number(process.env.PORT || 4000), '0.0.0.0', () => {
    console.log(`YUKTARA API running on http://localhost:${process.env.PORT || 4000}`)
  })
}
bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
