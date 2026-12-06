jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: unknown) => target,
}));

import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { LocalDocumentStorage } from './document-storage';

describe('LocalDocumentStorage', () => {
  let root: string;
  let storage: LocalDocumentStorage;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'yuktara-documents-'));
    process.env.DOCUMENT_STORAGE_PATH = root;
    storage = new LocalDocumentStorage();
    await storage.onModuleInit();
  });

  afterEach(async () => {
    delete process.env.DOCUMENT_STORAGE_PATH;
    await rm(root, { recursive: true, force: true });
  });

  it('stores and reads a private document by storage key', async () => {
    await storage.put('documents/a/file.pdf', Buffer.from('%PDF-test'));

    await expect(
      storage.get('documents/a/file.pdf'),
    ).resolves.toEqual(Buffer.from('%PDF-test'));
    await expect(
      readFile(join(root, 'documents/a/file.pdf')),
    ).resolves.toEqual(Buffer.from('%PDF-test'));
  });

  it('rejects path traversal keys', async () => {
    await expect(
      storage.put('../escape.pdf', Buffer.from('%PDF-test')),
    ).rejects.toThrow('Invalid document storage key');
    await expect(
      storage.get('documents/../../escape.pdf'),
    ).rejects.toThrow('Invalid document storage key');
  });

  it('refuses to overwrite an existing storage key', async () => {
    await storage.put('documents/a/file.pdf', Buffer.from('%PDF-first'));

    await expect(
      storage.put('documents/a/file.pdf', Buffer.from('%PDF-second')),
    ).rejects.toMatchObject({ code: 'EEXIST' });
    await expect(
      storage.get('documents/a/file.pdf'),
    ).resolves.toEqual(Buffer.from('%PDF-first'));
  });
});
