import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api')
  app.listen(4000, () => {
    console.log('YUKTARA API running on http://localhost:4000')
  })
}
bootstrap()