import { BadRequestException } from '@nestjs/common';
import { parseCsv } from './csv';
import {
  BULK_IMPORT_COLUMNS,
  MAX_FILE_BYTES,
  MAX_ROWS,
  ParsedBulkRow,
  REQUIRED_COLUMNS,
} from './bulk-import.schema';

export interface UploadedFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'object') {
    // exceljs rich text / hyperlink / formula result objects
    const anyValue = value as Record<string, unknown>;
    if (anyValue.richText && Array.isArray(anyValue.richText)) {
      return (anyValue.richText as Array<{ text?: string }>)
        .map((part) => part.text ?? '')
        .join('');
    }
    if (anyValue.text !== undefined) return cellToString(anyValue.text);
    if (anyValue.result !== undefined) return cellToString(anyValue.result);
    return '';
  }
  return String(value).trim();
}

async function parseXlsx(buffer: Buffer): Promise<string[][]> {
  // Lazy require keeps CSV-only flows free of the spreadsheet dependency.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ExcelJS = require('exceljs');
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new BadRequestException(
      'The uploaded file is not a readable XLSX workbook',
    );
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new BadRequestException('The workbook contains no worksheets');
  }
  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row: any) => {
    const cells: string[] = [];
    const columnCount = Math.max(sheet.columnCount, row.cellCount);
    for (let col = 1; col <= columnCount; col += 1) {
      cells.push(cellToString(row.getCell(col).value));
    }
    rows.push(cells);
  });
  return rows.filter((cells) => cells.some((cell) => cell !== ''));
}

/**
 * Validates file content (not just the extension), size, headers, and row
 * count, then returns normalized rows. Nothing touches the database here.
 */
export async function parseBulkFile(
  file: UploadedFile | undefined,
): Promise<{ fileName: string; rows: ParsedBulkRow[] }> {
  if (!file || !file.buffer?.length) {
    throw new BadRequestException('A CSV or XLSX file is required');
  }
  if (file.size > MAX_FILE_BYTES || file.buffer.length > MAX_FILE_BYTES) {
    throw new BadRequestException(
      `File exceeds the ${MAX_FILE_BYTES / (1024 * 1024)} MB limit`,
    );
  }

  const name = (file.originalname || 'upload').toLowerCase();
  const isZip =
    file.buffer[0] === 0x50 &&
    file.buffer[1] === 0x4b &&
    file.buffer[2] === 0x03 &&
    file.buffer[3] === 0x04;

  let grid: string[][];
  if (name.endsWith('.xlsx')) {
    if (!isZip) {
      throw new BadRequestException(
        'File content does not match the XLSX format',
      );
    }
    grid = await parseXlsx(file.buffer);
  } else if (name.endsWith('.csv')) {
    if (isZip) {
      throw new BadRequestException(
        'File content does not match the CSV format',
      );
    }
    const text = file.buffer.toString('utf8');
    if (text.includes('\u0000')) {
      throw new BadRequestException(
        'File content is not valid UTF-8 CSV text',
      );
    }
    try {
      grid = parseCsv(text);
    } catch (error) {
      throw new BadRequestException(
        `Malformed CSV file: ${(error as Error).message}`,
      );
    }
  } else {
    throw new BadRequestException(
      'Unsupported file type. Upload a .csv or .xlsx file.',
    );
  }

  if (grid.length < 2) {
    throw new BadRequestException(
      'The file must contain a header row and at least one data row',
    );
  }

  const headers = grid[0].map((header) => header.trim());
  const known = new Set<string>(BULK_IMPORT_COLUMNS);
  const unknown = headers.filter((header) => header && !known.has(header));
  if (unknown.length) {
    throw new BadRequestException(
      `Unsupported columns: ${unknown.join(', ')}. Download the template for the supported schema.`,
    );
  }
  const duplicates = headers.filter(
    (header, index) => header && headers.indexOf(header) !== index,
  );
  if (duplicates.length) {
    throw new BadRequestException(
      `Duplicate columns in header: ${[...new Set(duplicates)].join(', ')}`,
    );
  }
  const missing = REQUIRED_COLUMNS.filter(
    (column) => !headers.includes(column),
  );
  if (missing.length) {
    throw new BadRequestException(
      `Missing required columns: ${missing.join(', ')}`,
    );
  }

  const dataRows = grid.slice(1);
  if (dataRows.length > MAX_ROWS) {
    throw new BadRequestException(
      `The file contains ${dataRows.length} rows; the limit is ${MAX_ROWS} rows per import`,
    );
  }

  const rows: ParsedBulkRow[] = dataRows.map((cells, index) => {
    const values: Record<string, string> = {};
    headers.forEach((header, column) => {
      if (header) values[header] = (cells[column] ?? '').trim();
    });
    // Row numbers are 1-based data rows (header excluded) for reporting.
    return { row: index + 1, values };
  });

  return { fileName: file.originalname || 'upload', rows };
}
