import {
  Inject,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import {
  mkdir,
  readFile,
  rm,
  writeFile,
} from 'fs/promises';
import { dirname, resolve, sep } from 'path';
import { getDocumentStoragePath } from '../common/runtime-config';

export const DOCUMENT_STORAGE = Symbol('DOCUMENT_STORAGE');

export interface DocumentStorage {
  put(key: string, content: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

@Injectable()
export class LocalDocumentStorage implements DocumentStorage, OnModuleInit {
  private readonly rootPath = getDocumentStoragePath();

  async onModuleInit() {
    await mkdir(this.rootPath, { recursive: true });
  }

  async put(key: string, content: Buffer) {
    const target = this.resolveKey(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content, { flag: 'wx' });
  }

  async get(key: string) {
    return readFile(this.resolveKey(key));
  }

  async delete(key: string) {
    await rm(this.resolveKey(key), { force: true });
  }

  private resolveKey(key: string) {
    if (!key || key.includes('\0') || key.includes('..')) {
      throw new Error('Invalid document storage key');
    }

    const target = resolve(this.rootPath, key);
    if (target !== this.rootPath && !target.startsWith(`${this.rootPath}${sep}`)) {
      throw new Error('Invalid document storage key');
    }
    return target;
  }
}

