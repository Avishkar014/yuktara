export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  employeeId: string | null;
  roles: string[];
  permissions: string[];
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}
