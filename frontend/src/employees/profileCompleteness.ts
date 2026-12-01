import type { EmployeeProfile, ProfileCompleteness } from "../api/apiClient";

/**
 * Mirrors backend/src/employees/profile-completeness.ts and the employee
 * dashboard checklist. Use the server result when present; this identical
 * calculation is a safe fallback for older API responses.
 */
export const calculateProfileCompleteness = (
  employee: EmployeeProfile,
): ProfileCompleteness => {
  const checklist = [
    ["First name", Boolean(employee.firstName)],
    ["Last name", Boolean(employee.lastName)],
    ["Email", Boolean(employee.email)],
    ["Phone", Boolean(employee.phone)],
    ["Job title", Boolean(employee.title)],
    ["Location", Boolean(employee.location)],
    ["Work mode", Boolean(employee.workMode)],
    ["Shift", Boolean(employee.shift)],
    ["At least one skill", (employee.skills?.length ?? 0) > 0],
    ["At least one certification", (employee.certifications?.length ?? 0) > 0],
  ] as const;
  const completedItems = checklist.filter(([, complete]) => complete).length;
  const skillMissing = (employee.skills?.length ?? 0) === 0;
  return {
    completionPercentage: Math.round((completedItems / checklist.length) * 1000) / 10,
    completedItems,
    totalItems: checklist.length,
    missingInformation: checklist
      .filter(([, complete]) => !complete)
      .map(([label]) => label),
    missingSkills: skillMissing ? ["No skills have been added to the profile."] : [],
  };
};
