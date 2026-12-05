import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';
import { buildOpenApiDocument } from './openapi.config';

describe('dump openapi', () => {
  it('writes a disposable document without requiring a repository tmp directory', async () => {
    process.env.DATABASE_URL ||= 'postgresql://placeholder:placeholder@localhost:5432/placeholder';
    process.env.JWT_ACCESS_SECRET ||= 'placeholder-secret-placeholder-secret-32';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: jest.fn(), $disconnect: jest.fn() })
      .compile();
    const app: INestApplication = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    const doc = buildOpenApiDocument(app);
    const outputDirectory = mkdtempSync(join(tmpdir(), 'yuktara-openapi-'));
    const outputPath = join(outputDirectory, 'openapi.json');

    try {
      writeFileSync(outputPath, JSON.stringify(doc, null, 2));
      const generated = JSON.parse(readFileSync(outputPath, 'utf8'));

      expect(Object.keys(generated.paths).length).toBeGreaterThan(50);
      expect(Object.keys(generated.components.schemas)).toEqual(
        Object.keys(doc.components.schemas),
      );
    } finally {
      await app.close();
      rmSync(outputDirectory, { recursive: true, force: true });
    }
  }, 30000);
});
