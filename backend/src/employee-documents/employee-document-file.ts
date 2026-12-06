import { BadRequestException } from '@nestjs/common';
import { basename, extname } from 'path';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export interface UploadedDocumentFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface ValidatedDocumentFile {
  originalFilename: string;
  mimeType: (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];
  fileSize: number;
  buffer: Buffer;
  extension: '.pdf' | '.docx';
}

function isPdf(buffer: Buffer) {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isDocx(buffer: Buffer) {
  const zipSignature =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04;
  if (!zipSignature) {
    return false;
  }

  return (
    buffer.includes(Buffer.from('[Content_Types].xml', 'utf8')) &&
    buffer.includes(Buffer.from('word/document.xml', 'utf8'))
  );
}

export function sanitizeOriginalFilename(value: string) {
  const normalized = basename(value.replace(/\\/g, '/'))
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  if (!normalized || normalized === '.' || normalized === '..') {
    throw new BadRequestException('A valid original filename is required');
  }
  return normalized.slice(0, 255);
}

export function validateDocumentFile(
  file: UploadedDocumentFile | undefined,
): ValidatedDocumentFile {
  if (!file || !file.buffer?.length) {
    throw new BadRequestException('A PDF or DOCX resume is required');
  }
  if (file.size > MAX_DOCUMENT_BYTES || file.buffer.length > MAX_DOCUMENT_BYTES) {
    throw new BadRequestException('Resume files must not exceed 5 MB');
  }

  const originalFilename = sanitizeOriginalFilename(file.originalname || 'resume');
  const extension = extname(originalFilename).toLowerCase();
  const detectedPdf = isPdf(file.buffer);
  const detectedDocx = isDocx(file.buffer);

  if (!detectedPdf && !detectedDocx) {
    throw new BadRequestException(
      'File content does not match a valid PDF or DOCX resume',
    );
  }

  const expectedMime = detectedPdf
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const expectedExtension = detectedPdf ? '.pdf' : '.docx';

  if (
    file.mimetype !== expectedMime ||
    extension !== expectedExtension ||
    !ALLOWED_DOCUMENT_MIME_TYPES.includes(
      file.mimetype as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number],
    )
  ) {
    throw new BadRequestException(
      'Resume filename, MIME type, and file signature must match',
    );
  }

  return {
    originalFilename,
    mimeType: expectedMime,
    fileSize: file.buffer.length,
    buffer: file.buffer,
    extension: expectedExtension,
  };
}
