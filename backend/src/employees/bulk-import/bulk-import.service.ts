import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../../auth/auth.types';
import { buildAuditRecord } from '../../audit/audit-record';
import { buildCsv } from './csv';
import { parseBulkFile, UploadedFile } from './file-parser';
import {
  validateBulkRows,
  ValidationContext,
} from './bulk-import.validator';
import {
  BULK_IMPORT_COLUMNS,
  BulkValidationResult,
  EmployeeGroup,
  TEMPLATE_ROWS,
} from './bulk-import.schema';

export interface ProcessedRowResult {
  row: number;
  employeeNumber: string;
  status: 'PROCESSED' | 'VALIDATION_FAILED' | 'PROCESSING_FAILED' | 'SKIPPED_EXISTING_DATA';
  employeeId?: string;
  errors: Array<{ field?: string; message: string }>;
  warnings: Array<{ field?: string; message: string }>;
}

export interface BulkImportReport {
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  processedRows: number;
  failedProcessingRows: number;
  employeesCreated: number;
  employeesExtended: number;
  skillsAdded: number;
  certificationsAdded: number;
  rows: ProcessedRowResult[];
}

@Injectable()
export class BulkImportService {
  constructor(private readonly prisma: PrismaService) {}

  buildTemplateCsv(): string {
    return buildCsv(TEMPLATE_ROWS);
  }

  private async loadContext(
    rows: Array<{ values: Record<string, string> }>,
    allowExisting: boolean,
  ): Promise<ValidationContext> {
    const numbers = [...new Set(rows.map((row) => row.values.employeeNumber).filter(Boolean))];
    const emails = [...new Set(rows.map((row) => row.values.email?.toLowerCase()).filter(Boolean))];
    const phones = [...new Set(rows.map((row) => row.values.phone).filter(Boolean))];
    // Fixed number of queries; no per-row lookups (no N+1).
    const employees = await (
      numbers.length || emails.length || phones.length
        ? this.prisma.employee.findMany({
            where: {
              OR: [
                ...(numbers.length ? [{ employeeNumber: { in: numbers } }] : []),
                ...(emails.length ? [{ email: { in: emails } }] : []),
                ...(phones.length ? [{ phone: { in: phones } }] : []),
              ],
            },
            select: {
              id: true,
              employeeNumber: true,
              email: true,
              phone: true,
              status: true,
              skills: { select: { skillId: true, skill: { select: { name: true } } } },
              certifications: { select: { name: true } },
            },
          })
        : Promise.resolve([])
    );

    const snapshot = (employee: (typeof employees)[number]) => ({
      id: employee.id,
      employeeNumber: employee.employeeNumber,
      email: employee.email,
      phone: employee.phone,
      status: employee.status,
      skills: employee.skills.map((skill) => ({
        skillId: skill.skillId,
        skillName: skill.skill.name,
      })),
      certifications: employee.certifications,
    });

    return {
      existingByNumber: new Map(employees.map((employee) => [employee.employeeNumber, snapshot(employee)])),
      existingByEmail: new Map(employees.map((employee) => [employee.email.toLowerCase(), snapshot(employee)])),
      existingByPhone: new Map(
        employees.filter((employee) => employee.phone).map((employee) => [employee.phone!, snapshot(employee)]),
      ),
      allowExisting,
    };
  }

  async validate(
    file: UploadedFile | undefined,
    allowExisting: boolean,
  ): Promise<BulkValidationResult> {
    const parsed = await parseBulkFile(file);
    const context = await this.loadContext(parsed.rows, allowExisting);
    return validateBulkRows(parsed.fileName, parsed.rows, context);
  }

  async process(
    file: UploadedFile | undefined,
    allowExisting: boolean,
    actor: AuthenticatedUser,
  ): Promise<BulkImportReport> {
    // Full validation phase first (BRD rule 8); nothing is written above.
    const parsed = await parseBulkFile(file);
    const context = await this.loadContext(parsed.rows, allowExisting);
    const validation = validateBulkRows(parsed.fileName, parsed.rows, context);

    const rowResults = new Map<number, ProcessedRowResult>(
      validation.results.map((result) => [
        result.row,
        {
          row: result.row,
          employeeNumber: result.employeeNumber,
          status: result.valid ? 'PROCESSED' : 'VALIDATION_FAILED',
          errors: result.errors.map(({ field, message }) => ({ field, message })),
          warnings: result.warnings.map(({ field, message }) => ({ field, message })),
        },
      ]),
    );

    let employeesCreated = 0;
    let employeesExtended = 0;
    let skillsAdded = 0;
    let certificationsAdded = 0;

    // Partial processing (BRD rule 9): each employee group commits in its
    // own transaction. A failed group rolls back completely and never
    // affects other groups.
    for (const group of validation.groups) {
      const groupRowResults = group.rows.map((row) => rowResults.get(row)!);
      if (groupRowResults.some((result) => result.status !== 'PROCESSED')) {
        continue; // invalid groups were already marked VALIDATION_FAILED
      }

      try {
        const outcome = await this.prisma.$transaction(
          async (tx) => {
            const existing = await tx.employee.findUnique({
              where: { employeeNumber: group.employeeNumber },
              include: {
                skills: { select: { skillId: true } },
                certifications: { select: { name: true } },
              },
            });

            let employeeId: string;
            let created = false;
            const skipped: Array<{ row: number; kind: string; name: string }> = [];

            if (existing) {
              // Re-check inside the write transaction because an employee
              // can be created after the validation snapshot was loaded.
              // Existing employees are extended only through the explicit
              // allowExisting opt-in; their profile is never updated.
              if (!allowExisting) {
                throw new Error(
                  `Employee ${group.employeeNumber} already exists; allowExisting=true is required to add skills or certifications`,
                );
              }
              employeeId = existing.id;
            } else {
              const employee = await tx.employee.create({
                data: {
                  employeeNumber: group.profile.employeeNumber,
                  firstName: group.profile.firstName,
                  lastName: group.profile.lastName,
                  email: group.profile.email,
                  phone: group.profile.phone ?? null,
                  title: group.profile.title ?? null,
                  workMode: group.profile.workMode as any,
                  shift: group.profile.shift as any,
                  location: group.profile.location ?? null,
                  availabilityPercentage: group.profile.availabilityPercentage,
                  hireDate: group.profile.hireDate,
                  status: 'ACTIVE',
                },
              });
              employeeId = employee.id;
              created = true;
              await tx.auditLog.create({
                data: buildAuditRecord({
                  entityType: 'EMPLOYEE',
                  entityId: employeeId,
                  action: 'CREATE',
                  actorId: actor.id,
                  actorDisplayName: actor.displayName,
                  after: employee,
                  justification: 'Bulk import',
                  metadata: { source: 'BULK_IMPORT', fileName: parsed.fileName },
                }),
              });
            }

            let addedSkills = 0;
            for (const skill of group.skills) {
              // `createMany` plus the database's normalized-name unique
              // index is an upsert without value-based inference. Its
              // count is the authoritative answer to whether this import
              // created a catalog Skill, including during concurrent runs.
              const insertedSkill = await tx.skill.createMany({
                data: [{ name: skill.name }],
                skipDuplicates: true,
              });
              const catalogSkill = await tx.skill.findFirst({
                where: {
                  name: { equals: skill.name, mode: 'insensitive' },
                },
                select: { id: true, name: true },
              });
              if (!catalogSkill) {
                throw new Error(`Skill "${skill.name}" could not be resolved after upsert`);
              }
              if (insertedSkill.count === 1) {
                await tx.auditLog.create({
                  data: buildAuditRecord({
                    entityType: 'SKILL',
                    entityId: catalogSkill.id,
                    action: 'CREATE',
                    actorId: actor.id,
                    actorDisplayName: actor.displayName,
                    after: catalogSkill,
                    justification: 'Bulk import',
                    metadata: {
                      source: 'BULK_IMPORT',
                      employeeId,
                      fileName: parsed.fileName,
                    },
                  }),
                });
              }

              // Reliable creation detection: createMany with skipDuplicates
              // reports the actual inserted count against the
              // employeeId+skillId unique key. No inference from values,
              // and concurrent/retried imports can never duplicate or
              // overwrite an existing skill (add-only).
              const inserted = await tx.employeeSkill.createMany({
                data: [
                  {
                    employeeId,
                    skillId: catalogSkill.id,
                    proficiencyLevel: skill.proficiencyLevel,
                    yearsOfExperience: skill.yearsOfExperience ?? null,
                    primarySkill: skill.primarySkill,
                  },
                ],
                skipDuplicates: true,
              });
              if (inserted.count === 1) {
                const employeeSkill = await tx.employeeSkill.findUnique({
                  where: {
                    employeeId_skillId: {
                      employeeId,
                      skillId: catalogSkill.id,
                    },
                  },
                });
                addedSkills += 1;
                await tx.auditLog.create({
                  data: buildAuditRecord({
                    entityType: 'EMPLOYEE_SKILL',
                    entityId: employeeSkill!.id,
                    action: 'CREATE',
                    actorId: actor.id,
                    actorDisplayName: actor.displayName,
                    after: employeeSkill,
                    justification: 'Bulk import',
                    metadata: {
                      source: 'BULK_IMPORT',
                      employeeId,
                      fileName: parsed.fileName,
                    },
                  }),
                });
              } else {
                // Row already existed (retry, concurrent import, or
                // pre-existing data). Never modified.
                skipped.push({ row: skill.row, kind: 'skill', name: skill.name });
              }
            }

            let addedCertifications = 0;
            for (const certification of group.certifications) {
              // Do not catch a unique-constraint exception in an
              // interactive PostgreSQL transaction: it leaves that
              // transaction aborted. `createMany(skipDuplicates)` uses the
              // database's normalized-name unique index instead, making a
              // concurrent/retried duplicate a clean count=0 result.
              const insertedCertification = await tx.certification.createMany({
                data: [{
                  employeeId,
                  name: certification.name,
                  issuingOrganization: certification.issuingOrganization ?? null,
                  issueDate: certification.issueDate,
                  expiryDate: certification.expiryDate,
                  level: certification.level,
                  status: 'ACTIVE',
                }],
                skipDuplicates: true,
              });
              if (insertedCertification.count === 0) {
                skipped.push({
                  row: certification.row,
                  kind: 'certification',
                  name: certification.name,
                });
                continue;
              }
              const createdCertification = await tx.certification.findFirst({
                where: {
                  employeeId,
                  name: { equals: certification.name, mode: 'insensitive' },
                },
              });
              if (!createdCertification) {
                throw new Error(
                  `Certification "${certification.name}" could not be resolved after insert`,
                );
              }
              addedCertifications += 1;
              await tx.auditLog.create({
                data: buildAuditRecord({
                  entityType: 'CERTIFICATION',
                  entityId: createdCertification.id,
                  action: 'CREATE',
                  actorId: actor.id,
                  actorDisplayName: actor.displayName,
                  after: createdCertification,
                  justification: 'Bulk import',
                  metadata: {
                    source: 'BULK_IMPORT',
                    employeeId,
                    fileName: parsed.fileName,
                  },
                }),
              });
            }

            return {
              employeeId,
              created,
              addedSkills,
              addedCertifications,
              skipped,
            };
          },
          { maxWait: 5000, timeout: 15000 },
        );

        employeesCreated += outcome.created ? 1 : 0;
        employeesExtended += outcome.created ? 0 : 1;
        skillsAdded += outcome.addedSkills;
        certificationsAdded += outcome.addedCertifications;

        for (const result of groupRowResults) {
          result.employeeId = outcome.employeeId;
          const skippedForRow = outcome.skipped.filter(
            (entry) => entry.row === result.row,
          );
          if (skippedForRow.length) {
            result.status = 'SKIPPED_EXISTING_DATA';
            for (const entry of skippedForRow) {
              result.warnings.push({
                message: `${entry.kind} "${entry.name}" already exists and was not modified`,
              });
            }
          }
        }
      } catch (error) {
        // Real failure surfaced honestly; the whole group rolled back.
        const message =
          (error as { code?: string }).code === 'P2002'
            ? 'Unique constraint conflict (employee number, email, or phone changed concurrently)'
            : `Processing failed and was rolled back: ${(error as Error).message}`;
        for (const result of groupRowResults) {
          result.status = 'PROCESSING_FAILED';
          result.errors.push({ message });
        }
      }
    }

    const rows = [...rowResults.values()].sort((a, b) => a.row - b.row);
    const report: BulkImportReport = {
      fileName: parsed.fileName,
      totalRows: validation.totalRows,
      validRows: validation.validRows,
      invalidRows: validation.invalidRows,
      processedRows: rows.filter(
        (row) => row.status === 'PROCESSED' || row.status === 'SKIPPED_EXISTING_DATA',
      ).length,
      failedProcessingRows: rows.filter(
        (row) => row.status === 'PROCESSING_FAILED',
      ).length,
      employeesCreated,
      employeesExtended,
      skillsAdded,
      certificationsAdded,
      rows,
    };

    // One summary audit event; no file contents or unnecessary personal
    // data are stored — only counts, file name, and employee numbers.
    // Import-level summary audit, deliberately OUTSIDE the per-employee
    // transactions: each employee/skill/certification mutation is atomic
    // with its own audit record inside its group transaction, but the
    // import as a whole is NOT one transaction (partial processing is
    // required by BRD rule 9). This summary records what actually
    // committed; if it fails, committed groups remain valid and
    // individually audited, and the failure is surfaced, not hidden.
    try {
      await this.prisma.auditLog.create({
        data: buildAuditRecord({
          entityType: 'BULK_IMPORT',
          entityId: `bulk-${Date.now()}-${actor.id}`,
          action: 'IMPORT',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          after: {
            fileName: report.fileName,
            totalRows: report.totalRows,
            validRows: report.validRows,
            invalidRows: report.invalidRows,
            processedRows: report.processedRows,
            failedProcessingRows: report.failedProcessingRows,
            employeesCreated: report.employeesCreated,
            employeesExtended: report.employeesExtended,
            skillsAdded: report.skillsAdded,
            certificationsAdded: report.certificationsAdded,
            allowExisting,
          },
          metadata: {
            employeeNumbers: validation.groups.map((group) => group.employeeNumber),
          },
        }),
      });
    } catch (error) {
      throw new Error(
        `Import committed (processed ${report.processedRows}/${report.totalRows} rows) ` +
        `but the import summary audit could not be recorded: ${(error as Error).message}. ` +
        'Per-employee audit records were written transactionally and remain valid.',
      );
    }

    return report;
  }

  buildReportCsv(report: BulkImportReport): string {
    const header = [
      'row', 'employeeNumber', 'status', 'employeeId', 'errors', 'warnings',
    ];
    const rows = report.rows.map((row) => [
      row.row,
      row.employeeNumber,
      row.status,
      row.employeeId ?? '',
      row.errors.map((error) => error.message).join('; '),
      row.warnings.map((warning) => warning.message).join('; '),
    ]);
    const summary = [
      [],
      ['summary'],
      ['totalRows', report.totalRows],
      ['validRows', report.validRows],
      ['invalidRows', report.invalidRows],
      ['processedRows', report.processedRows],
      ['failedProcessingRows', report.failedProcessingRows],
      ['employeesCreated', report.employeesCreated],
      ['employeesExtended', report.employeesExtended],
      ['skillsAdded', report.skillsAdded],
      ['certificationsAdded', report.certificationsAdded],
    ];
    return buildCsv([header, ...rows, ...summary]);
  }
}
