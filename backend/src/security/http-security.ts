import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { requestContextMiddleware } from '../common/request-context';
import {
  getCorsOrigins,
  getTrustProxyHops,
} from '../common/runtime-config';

export function configureHttpSecurity(app: INestApplication): void {
  const trustProxyHops = getTrustProxyHops();
  if (trustProxyHops > 0) {
    app.getHttpAdapter().getInstance().set('trust proxy', trustProxyHops);
  }

  app.use(requestContextMiddleware);
  app.use(helmet());

  const origins = getCorsOrigins();

  app.enableCors({ origin: origins, credentials: true });
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
