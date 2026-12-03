import type { ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { hasRole } from "./roles";
import { ForbiddenPage } from "../pages/ForbiddenPage";

interface PermissionGuardProps {
  anyOf?: string[];
  roles?: string[];
  requireEmployeeProfile?: boolean;
  children: ReactNode;
}

export function PermissionGuard({
  anyOf = [],
  roles = [],
  requireEmployeeProfile = false,
  children,
}: PermissionGuardProps) {
  const { user, hasPermission } = useAuth();
  const permitted =
    (!anyOf.length || hasPermission(anyOf)) &&
    (!roles.length || hasRole(user?.roles, roles)) &&
    (!requireEmployeeProfile || Boolean(user?.employeeId));

  if (!permitted) {
    return <ForbiddenPage />;
  }

  return <>{children}</>;
}
