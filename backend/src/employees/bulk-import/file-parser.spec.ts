jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
}));

import { BadRequestException } from '@nestjs/common';
import { MAX_FILE_BYTES } from './bulk-import.schema';
import { parseBulkFile } from './file-parser';

// Loading ExcelJS costs ~2.4s on a cold module cache (it pulls in the whole
// spreadsheet dependency tree); parsing an already-loaded workbook costs ~60ms.
// The module is therefore loaded once here, outside any test's timed body, so
// the XLSX assertion measures parsing rather than one-time module
// initialization. Under parallel test-worker CPU contention that cold load
// could otherwise exceed Jest's 5s default timeout and fail the suite
// non-deterministically.
const ExcelJS = require('exceljs');

const csv = [
  'employeeNumber,firstName,lastName,email,hireDate',
  'E1001,Asha,Rao,asha@example.test,2024-01-01',
].join('\n');

function upload(
  originalname: string,
  buffer: Buffer,
  mimetype = 'application/octet-stream',
) {
  return {
    originalname,
    mimetype,
    size: buffer.length,
    buffer,
  };
}

describe('bulk-import file parser', () => {
  it('accepts real CSV content regardless of an untrusted MIME declaration', async () => {
    await expect(
      parseBulkFile(upload('employees.csv', Buffer.from(csv), 'text/plain')),
    ).resolves.toMatchObject({
      fileName: 'employees.csv',
      rows: [{ row: 1, values: { employeeNumber: 'E1001' } }],
    });
  });

  it('accepts a readable XLSX workbook', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Employees');
    sheet.addRow([
      'employeeNumber', 'firstName', 'lastName', 'email', 'hireDate',
    ]);
    sheet.addRow(['E1002', 'Vikram', 'Singh', 'vikram@example.test', '2024-01-01']);
    const content = Buffer.from(await workbook.xlsx.writeBuffer());

    await expect(parseBulkFile(upload('employees.xlsx', content))).resolves.toMatchObject({
      rows: [{ row: 1, values: { employeeNumber: 'E1002' } }],
    });
  });

  it('rejects unsupported types and content whose bytes do not match its extension', async () => {
    await expect(
      parseBulkFile(upload('employees.pdf', Buffer.from('%PDF-1.7'))),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      parseBulkFile(upload('employees.csv', Buffer.from([0x50, 0x4b, 0x03, 0x04]))),
    ).rejects.toThrow('does not match the CSV format');
  });

  it('rejects oversized and malformed uploads before validation or writes', async () => {
    await expect(
      parseBulkFile(upload('employees.csv', Buffer.alloc(MAX_FILE_BYTES + 1))),
    ).rejects.toThrow('File exceeds');
    await expect(
      parseBulkFile(upload('employees.xlsx', Buffer.from([0x50, 0x4b, 0x03, 0x04]))),
    ).rejects.toThrow('not a readable XLSX workbook');
  });

  it('rejects files with more than 500 data rows', async () => {
    const rows = Array.from(
      { length: 501 },
      (_, index) => `E${index},Asha,Rao,asha${index}@example.test,2024-01-01`,
    );
    await expect(
      parseBulkFile(
        upload(
          'too-many.csv',
          Buffer.from(
            ['employeeNumber,firstName,lastName,email,hireDate', ...rows].join('\n'),
          ),
        ),
      ),
    ).rejects.toThrow('limit is 500 rows');
  });
});
