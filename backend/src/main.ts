import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { config } from 'dotenv';
import { resolve } from 'path';
import { AppModule } from './app.module'
import { configureHttpSecurity } from './security/http-security';
import { setupOpenApi } from './swagger/openapi.config';
import { validateRuntimeConfig } from './common/runtime-config';

config({ path: resolve(__dirname, '../.env') });

async function bootstrap() {
  validateRuntimeConfig();
  const app = await NestFactory.create(AppModule)
  configureHttpSecurity(app);
  // Serves OpenAPI/Swagger UI only when enabled (see isOpenApiEnabled); this
  // registers documentation routes only and never weakens guards or validation.
  setupOpenApi(app);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api')
  await app.listen(Number(process.env.PORT || 4000), '0.0.0.0', () => {
    console.log(
      `YUKTARA API listening on port ${process.env.PORT || 4000}` +
        (process.env.NODE_ENV === 'production'
          ? ' (HTTPS is expected to terminate at the trusted proxy)'
          : ` (http://localhost:${process.env.PORT || 4000})`),
    );
  })
}
bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
