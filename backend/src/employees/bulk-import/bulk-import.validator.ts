import {
  BulkRowError,
  BulkRowWarning,
  BulkValidationResult,
  CERTIFICATION_LEVELS,
  EmployeeGroup,
  ParsedBulkRow,
  RowValidationResult,
  SHIFTS,
  WORK_MODES,
} from './bulk-import.schema';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ExistingEmployeeSnapshot {
  id: string;
  employeeNumber: string;
  email: string;
  phone: string | null;
  status: string;
  skills: Array<{ skillId: string; skillName: string }>;
  certifications: Array<{ name: string }>;
}

export interface ValidationContext {
  /** Employees matching any uploaded employeeNumber/email/phone. */
  existingByNumber: Map<string, ExistingEmployeeSnapshot>;
  existingByEmail: Map<string, ExistingEmployeeSnapshot>;
  existingByPhone: Map<string, ExistingEmployeeSnapshot>;
  allowExisting: boolean;
}

function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  // Reject rollovers like 2026-02-31.
  if (date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

function parseNumber(value: string): number | null {
  if (!/^-?\d+(\.\d+)?$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Pure validation phase (BRD rule 8): validates the entire upload against
 * pre-fetched database snapshots before any write happens.
 */
export function validateBulkRows(
  fileName: string,
  rows: ParsedBulkRow[],
  context: ValidationContext,
): BulkValidationResult {
  const results: RowValidationResult[] = rows.map((row) => ({
    row: row.row,
    employeeNumber: row.values.employeeNumber ?? '',
    valid: true,
    errors: [],
    warnings: [],
  }));
  const byRow = new Map(results.map((result) => [result.row, result]));

  const addError = (row: number, field: string, message: string) => {
    byRow.get(row)!.errors.push({ row, field, message });
  };
  const addWarning = (row: number, field: string, message: string) => {
    byRow.get(row)!.warnings.push({ row, field, message });
  };

  const groups = new Map<string, EmployeeGroup>();
  const numberOwnerEmail = new Map<string, string>();
  const emailOwnerNumber = new Map<string, string>();
  const phoneOwnerNumber = new Map<string, string>();
  const seenSkillPerEmployee = new Map<string, number>();
  const seenCertPerEmployee = new Map<string, number>();
  const profileSignature = new Map<string, string>();

  for (const { row, values } of rows) {
    const employeeNumber = values.employeeNumber ?? '';
    const email = (values.email ?? '').toLowerCase();

    // --- Required profile fields ---
    if (!employeeNumber) {
      addError(row, 'employeeNumber', 'employeeNumber is required');
    }
    if (!values.firstName) addError(row, 'firstName', 'firstName is required');
    if (!values.lastName) addError(row, 'lastName', 'lastName is required');
    if (!email) {
      addError(row, 'email', 'email is required');
    } else if (!EMAIL_PATTERN.test(email)) {
      addError(row, 'email', 'email is not a valid email address');
    }

    const hireDate = values.hireDate ? parseDate(values.hireDate) : null;
    if (!values.hireDate) {
      addError(row, 'hireDate', 'hireDate is required (YYYY-MM-DD)');
    } else if (!hireDate) {
      addError(row, 'hireDate', 'hireDate must be a valid YYYY-MM-DD date');
    }

    // --- Optional profile fields ---
    const workMode = values.workMode || 'ON_SITE';
    if (!WORK_MODES.includes(workMode as any)) {
      addError(row, 'workMode', `workMode must be one of ${WORK_MODES.join(', ')}`);
    }
    const shift = values.shift || 'MORNING';
    if (!SHIFTS.includes(shift as any)) {
      addError(row, 'shift', `shift must be one of ${SHIFTS.join(', ')}`);
    }
    let availability = 100;
    if (values.availabilityPercentage) {
      const parsed = parseNumber(values.availabilityPercentage);
      if (parsed === null || parsed <= 0 || parsed > 100) {
        addError(
          row,
          'availabilityPercentage',
          'availabilityPercentage must be a number greater than 0 and at most 100',
        );
      } else {
        availability = parsed;
      }
    }

    // --- In-file identity consistency and duplicates ---
    if (employeeNumber && email) {
      const priorEmail = numberOwnerEmail.get(employeeNumber);
      if (priorEmail && priorEmail !== email) {
        addError(
          row,
          'email',
          `employeeNumber ${employeeNumber} appears with conflicting emails in this file`,
        );
      } else {
        numberOwnerEmail.set(employeeNumber, email);
      }
      const priorNumber = emailOwnerNumber.get(email);
      if (priorNumber && priorNumber !== employeeNumber) {
        addError(
          row,
          'email',
          `email ${email} appears with conflicting employeeNumbers in this file`,
        );
      } else {
        emailOwnerNumber.set(email, employeeNumber);
      }
    }
    if (values.phone && employeeNumber) {
      const priorPhoneOwner = phoneOwnerNumber.get(values.phone);
      if (priorPhoneOwner && priorPhoneOwner !== employeeNumber) {
        addError(
          row,
          'phone',
          `phone ${values.phone} appears for multiple employees in this file`,
        );
      } else {
        phoneOwnerNumber.set(values.phone, employeeNumber);
      }
    }

    // --- Existing employee conflicts (never silently overwritten) ---
    const existingByNumber = employeeNumber
      ? context.existingByNumber.get(employeeNumber)
      : undefined;
    const existingByEmail = email
      ? context.existingByEmail.get(email)
      : undefined;

    if (existingByNumber && existingByEmail && existingByNumber.id !== existingByEmail.id) {
      addError(
        row,
        'employeeNumber',
        'employeeNumber and email belong to different existing employees',
      );
    }
    if (existingByNumber && email && existingByNumber.email.toLowerCase() !== email) {
      addError(
        row,
        'email',
        `employeeNumber ${employeeNumber} already exists with a different email`,
      );
    }
    if (existingByEmail && employeeNumber && existingByEmail.employeeNumber !== employeeNumber) {
      addError(
        row,
        'employeeNumber',
        `email ${email} already belongs to employee ${existingByEmail.employeeNumber}`,
      );
    }
    if (values.phone) {
      const phoneOwner = context.existingByPhone.get(values.phone);
      if (phoneOwner && phoneOwner.employeeNumber !== employeeNumber) {
        addError(
          row,
          'phone',
          `phone ${values.phone} already belongs to employee ${phoneOwner.employeeNumber}`,
        );
      }
    }

    const existing = existingByNumber ?? existingByEmail;
    if (existing && !context.allowExisting) {
      addError(
        row,
        'employeeNumber',
        `Employee ${existing.employeeNumber} already exists. Re-upload with allowExisting=true to add missing skills/certifications only; profile fields are never overwritten.`,
      );
    }
    if (existing && existing.status !== 'ACTIVE') {
      addError(
        row,
        'employeeNumber',
        `Employee ${existing.employeeNumber} is ${existing.status}; only ACTIVE employees can be extended`,
      );
    }

    // --- Group profile consistency across repeated rows ---
    if (employeeNumber) {
      const signature = JSON.stringify([
        values.firstName, values.lastName, email, values.phone ?? '',
        values.title ?? '', workMode, shift, values.location ?? '',
        availability, values.hireDate,
      ]);
      const prior = profileSignature.get(employeeNumber);
      if (prior && prior !== signature) {
        addError(
          row,
          'employeeNumber',
          `Profile columns for ${employeeNumber} are inconsistent across rows in this file`,
        );
      } else {
        profileSignature.set(employeeNumber, signature);
      }
    }

    // --- Skill columns ---
    const hasSkill = Boolean(
      values.skillName || values.proficiencyLevel ||
      values.yearsOfExperience || values.primarySkill,
    );
    let skill: EmployeeGroup['skills'][number] | null = null;
    if (hasSkill) {
      if (!values.skillName) {
        addError(row, 'skillName', 'skillName is required when skill columns are provided');
      }
      const proficiency = values.proficiencyLevel
        ? parseNumber(values.proficiencyLevel)
        : null;
      if (proficiency === null || !Number.isInteger(proficiency) || proficiency < 1 || proficiency > 5) {
        addError(row, 'proficiencyLevel', 'proficiencyLevel must be an integer from 1 to 5');
      }
      let years: number | undefined;
      if (values.yearsOfExperience) {
        const parsedYears = parseNumber(values.yearsOfExperience);
        if (parsedYears === null || !Number.isInteger(parsedYears) || parsedYears < 0 || parsedYears > 60) {
          addError(row, 'yearsOfExperience', 'yearsOfExperience must be an integer from 0 to 60');
        } else {
          years = parsedYears;
        }
      }
      let primary = false;
      if (values.primarySkill) {
        if (!['true', 'false'].includes(values.primarySkill.toLowerCase())) {
          addError(row, 'primarySkill', 'primarySkill must be true or false');
        } else {
          primary = values.primarySkill.toLowerCase() === 'true';
        }
      }
      if (values.skillName && employeeNumber) {
        const key = `${employeeNumber}::skill::${values.skillName.toLowerCase()}`;
        const priorRow = seenSkillPerEmployee.get(key);
        if (priorRow !== undefined) {
          addError(
            row,
            'skillName',
            `Duplicate skill "${values.skillName}" for ${employeeNumber} (already on row ${priorRow})`,
          );
        } else {
          seenSkillPerEmployee.set(key, row);
        }
        if (
          existing &&
          existing.skills.some(
            (skillRow) => skillRow.skillName.toLowerCase() === values.skillName.toLowerCase(),
          )
        ) {
          addWarning(
            row,
            'skillName',
            `Skill "${values.skillName}" already exists for ${employeeNumber}; it will be skipped, not modified`,
          );
        }
      }
      if (values.skillName && proficiency !== null) {
        skill = {
          row,
          name: values.skillName,
          proficiencyLevel: proficiency,
          yearsOfExperience: years,
          primarySkill: primary,
        };
      }
    }

    // --- Certification columns ---
    const hasCert = Boolean(
      values.certificationName || values.certificationIssuer ||
      values.certificationIssueDate || values.certificationExpiryDate ||
      values.certificationLevel,
    );
    let certification: EmployeeGroup['certifications'][number] | null = null;
    if (hasCert) {
      if (!values.certificationName) {
        addError(row, 'certificationName', 'certificationName is required when certification columns are provided');
      }
      const issueDate = values.certificationIssueDate
        ? parseDate(values.certificationIssueDate)
        : null;
      const expiryDate = values.certificationExpiryDate
        ? parseDate(values.certificationExpiryDate)
        : null;
      if (!issueDate) {
        addError(row, 'certificationIssueDate', 'certificationIssueDate is required (YYYY-MM-DD) when a certification is provided');
      }
      if (!expiryDate) {
        addError(row, 'certificationExpiryDate', 'certificationExpiryDate is required (YYYY-MM-DD) when a certification is provided');
      }
      if (issueDate && expiryDate && expiryDate < issueDate) {
        addError(row, 'certificationExpiryDate', 'certificationExpiryDate cannot be before certificationIssueDate');
      }
      const level = values.certificationLevel || 'INTERNAL';
      if (!CERTIFICATION_LEVELS.includes(level as any)) {
        addError(row, 'certificationLevel', `certificationLevel must be one of ${CERTIFICATION_LEVELS.join(', ')}`);
      }
      if (values.certificationName && employeeNumber) {
        const key = `${employeeNumber}::cert::${values.certificationName.toLowerCase()}`;
        const priorRow = seenCertPerEmployee.get(key);
        if (priorRow !== undefined) {
          addError(
            row,
            'certificationName',
            `Duplicate certification "${values.certificationName}" for ${employeeNumber} (already on row ${priorRow})`,
          );
        } else {
          seenCertPerEmployee.set(key, row);
        }
        if (
          existing &&
          existing.certifications.some(
            (cert) => cert.name.toLowerCase() === values.certificationName.toLowerCase(),
          )
        ) {
          addWarning(
            row,
            'certificationName',
            `Certification "${values.certificationName}" already exists for ${employeeNumber}; it will be skipped, not modified`,
          );
        }
      }
      if (values.certificationName && issueDate && expiryDate) {
        certification = {
          row,
          name: values.certificationName,
          issuingOrganization: values.certificationIssuer || undefined,
          issueDate,
          expiryDate,
          level,
        };
      }
    }

    if (!hasSkill && !hasCert && existing && context.allowExisting) {
      addWarning(
        row,
        'employeeNumber',
        'Row contains no new skill or certification data; nothing will change',
      );
    }

    // --- Build the employee group ---
    if (employeeNumber) {
      let group = groups.get(employeeNumber);
      if (!group) {
        group = {
          employeeNumber,
          rows: [],
          profile: {
            employeeNumber,
            firstName: values.firstName ?? '',
            lastName: values.lastName ?? '',
            email,
            phone: values.phone || undefined,
            title: values.title || undefined,
            workMode,
            shift,
            location: values.location || undefined,
            availabilityPercentage: availability,
            hireDate: hireDate ?? new Date(NaN),
          },
          skills: [],
          certifications: [],
        };
        groups.set(employeeNumber, group);
      }
      group.rows.push(row);
      if (skill) group.skills.push(skill);
      if (certification) group.certifications.push(certification);
    }
  }

  // Employee-level atomicity: if any row of an employee group is invalid,
  // every row of that group is marked invalid so a failed employee import
  // can never leave partial skill/certification records.
  for (const group of groups.values()) {
    const groupErrors = group.rows.flatMap(
      (row) => byRow.get(row)!.errors,
    );
    if (groupErrors.length) {
      for (const row of group.rows) {
        const result = byRow.get(row)!;
        if (!result.errors.length) {
          result.errors.push({
            row,
            message: `Rejected because another row for employee ${group.employeeNumber} is invalid (employee rows are processed atomically)`,
          });
        }
      }
    }
  }

  for (const result of results) {
    result.valid = result.errors.length === 0;
  }

  const validRows = results.filter((result) => result.valid).length;
  return {
    fileName,
    totalRows: rows.length,
    validRows,
    invalidRows: rows.length - validRows,
    employeeCount: groups.size,
    results,
    groups: [...groups.values()],
  };
}
