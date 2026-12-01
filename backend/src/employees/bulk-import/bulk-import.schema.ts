/**
 * Documented bulk-import schema (BRD 5.1/5.2, business rules 8-9).
 *
 * One row = one employee plus one optional skill and/or one optional
 * certification. Repeat the same employeeNumber across rows to attach
 * multiple skills/certifications to a single employee; employee profile
 * columns must be consistent across those rows.
 *
 * Only fields supported by the current Prisma models are accepted.
 * There is deliberately no "department" column: the Employee model has no
 * department field, and inventing one would silently discard data.
 */
export const BULK_IMPORT_COLUMNS = [
  'employeeNumber',
  'firstName',
  'lastName',
  'email',
  'phone',
  'title',
  'workMode',
  'shift',
  'location',
  'availabilityPercentage',
  'hireDate',
  'skillName',
  'proficiencyLevel',
  'yearsOfExperience',
  'primarySkill',
  'certificationName',
  'certificationIssuer',
  'certificationIssueDate',
  'certificationExpiryDate',
  'certificationLevel',
] as const;

export type BulkImportColumn = (typeof BULK_IMPORT_COLUMNS)[number];

export const REQUIRED_COLUMNS: BulkImportColumn[] = [
  'employeeNumber',
  'firstName',
  'lastName',
  'email',
  'hireDate',
];

export const WORK_MODES = ['ON_SITE', 'REMOTE', 'HYBRID'] as const;
export const SHIFTS = ['MORNING', 'AFTERNOON', 'NIGHT'] as const;
export const CERTIFICATION_LEVELS = [
  'INTERNAL',
  'PROFESSIONAL',
  'VENDOR',
  'ACADEMIC',
] as const;

export const MAX_ROWS = 500;
export const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export const TEMPLATE_ROWS: string[][] = [
  [...BULK_IMPORT_COLUMNS],
  [
    'E1001', 'Asha', 'Rao', 'asha.rao@example.com', '+91-9000000001',
    'Senior Engineer', 'REMOTE', 'MORNING', 'Bengaluru', '100', '2024-01-15',
    'React', '4', '6', 'true',
    'AWS Solutions Architect', 'Amazon', '2025-01-01', '2027-01-01', 'PROFESSIONAL',
  ],
  [
    'E1001', 'Asha', 'Rao', 'asha.rao@example.com', '+91-9000000001',
    'Senior Engineer', 'REMOTE', 'MORNING', 'Bengaluru', '100', '2024-01-15',
    'Node.js', '3', '4', 'false',
    '', '', '', '', '',
  ],
  [
    'E1002', 'Vikram', 'Singh', 'vikram.singh@example.com', '',
    'Architect', 'HYBRID', '', 'Pune', '80', '2022-06-01',
    '', '', '', '',
    '', '', '', '', '',
  ],
];

export interface BulkRowError {
  row: number;
  field?: string;
  message: string;
}

export interface BulkRowWarning {
  row: number;
  field?: string;
  message: string;
}

export interface ParsedBulkRow {
  row: number;
  values: Record<string, string>;
}

export interface EmployeeGroup {
  employeeNumber: string;
  rows: number[];
  profile: {
    employeeNumber: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    title?: string;
    workMode: string;
    shift?: string;
    location?: string;
    availabilityPercentage: number;
    hireDate: Date;
  };
  skills: Array<{
    row: number;
    name: string;
    proficiencyLevel: number;
    yearsOfExperience?: number;
    primarySkill: boolean;
  }>;
  certifications: Array<{
    row: number;
    name: string;
    issuingOrganization?: string;
    issueDate: Date;
    expiryDate: Date;
    level: string;
  }>;
}

export interface RowValidationResult {
  row: number;
  employeeNumber: string;
  valid: boolean;
  errors: BulkRowError[];
  warnings: BulkRowWarning[];
}

export interface BulkValidationResult {
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  employeeCount: number;
  results: RowValidationResult[];
  groups: EmployeeGroup[];
}
