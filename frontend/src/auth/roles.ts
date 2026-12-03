export const USER_ROLES = {
  EMPLOYEE: "EMPLOYEE",
  PROJECT_MANAGER: "PROJECT_MANAGER",
  RESOURCE_MANAGER: "RESOURCE_MANAGER",
  LEARNING_AND_DEVELOPMENT: "LEARNING_AND_DEVELOPMENT",
  ADMIN: "ADMIN",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ROLE_LABELS: Record<string, string> = {
  EMPLOYEE: "Employee",
  PROJECT_MANAGER: "Project Manager",
  RESOURCE_MANAGER: "Resource Manager",
  LEARNING_AND_DEVELOPMENT: "Learning & Development",
  LEARNING_DEVELOPMENT: "Learning & Development",
  ADMIN: "Administrator",
};

export const canonicalRole = (role: string) =>
  role === "LEARNING_DEVELOPMENT"
    ? USER_ROLES.LEARNING_AND_DEVELOPMENT
    : role;

export const userRoles = (roles: string[] | undefined) =>
  Array.from(new Set((roles ?? []).map(canonicalRole)));

export const hasRole = (
  roles: string[] | undefined,
  allowedRoles: string[],
) => {
  const assigned = userRoles(roles);
  return allowedRoles.some((role) => assigned.includes(canonicalRole(role)));
};

export const landingPathForRoles = (roles: string[] | undefined) => {
  const assigned = userRoles(roles);
  if (assigned.includes(USER_ROLES.ADMIN)) return "/admin/users";
  if (assigned.includes(USER_ROLES.RESOURCE_MANAGER)) return "/resource-requests";
  if (assigned.includes(USER_ROLES.PROJECT_MANAGER)) return "/projects";
  if (assigned.includes(USER_ROLES.LEARNING_AND_DEVELOPMENT)) {
    return "/skills-repository";
  }
  if (assigned.includes(USER_ROLES.EMPLOYEE)) return "/my-profile";
  return "/forbidden";
};

export const roleLabel = (role: string) =>
  ROLE_LABELS[role] ?? role.replaceAll("_", " ");
