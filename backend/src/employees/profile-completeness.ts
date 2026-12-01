/**
 * Single source of truth for employee profile completeness.
 *
 * The checklist intentionally matches the employee-dashboard calculation in
 * the analytics module so the backend and every frontend surface report the
 * same score for the same profile. The frontend mirrors this logic in
 * frontend/src/employees/profileCompleteness.ts.
 */

export interface ProfileCompletenessInput {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  title?: string | null;
  location?: string | null;
  workMode?: string | null;
  shift?: string | null;
  skills?: unknown[];
  certifications?: unknown[];
}

export interface ProfileCompletenessResult {
  completionPercentage: number;
  completedItems: number;
  totalItems: number;
  missingInformation: string[];
  missingSkills: string[];
}

const round = (value: number, decimals = 1) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export function computeProfileCompleteness(
  employee: ProfileCompletenessInput,
): ProfileCompletenessResult {
  const checklist = [
    { label: 'First name', complete: Boolean(employee.firstName) },
    { label: 'Last name', complete: Boolean(employee.lastName) },
    { label: 'Email', complete: Boolean(employee.email) },
    { label: 'Phone', complete: Boolean(employee.phone) },
    { label: 'Job title', complete: Boolean(employee.title) },
    { label: 'Location', complete: Boolean(employee.location) },
    { label: 'Work mode', complete: Boolean(employee.workMode) },
    { label: 'Shift', complete: Boolean(employee.shift) },
    {
      label: 'At least one skill',
      complete: (employee.skills?.length ?? 0) > 0,
    },
    {
      label: 'At least one certification',
      complete: (employee.certifications?.length ?? 0) > 0,
    },
  ];

  const completedItems = checklist.filter((item) => item.complete).length;

  return {
    completionPercentage: round((completedItems / checklist.length) * 100, 1),
    completedItems,
    totalItems: checklist.length,
    missingInformation: checklist
      .filter((item) => !item.complete)
      .map((item) => item.label),
    missingSkills:
      (employee.skills?.length ?? 0) === 0
        ? ['No skills have been added to the profile.']
        : [],
  };
}
