import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  userApi,
  type ManagedUser,
  type PermissionDefinition,
  type UserRoleDefinition,
} from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";
import { roleLabel } from "../auth/roles";

const errorMessage = (error: unknown) => {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response
    ?.data?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) return message.join("; ");
  return "The user administration request could not be completed.";
};

export function UserManagementPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<UserRoleDefinition[]>([]);
  const [permissions, setPermissions] = useState<PermissionDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [permissionRole, setPermissionRole] = useState<UserRoleDefinition | null>(
    null,
  );
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>(
    [],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [userResponse, roleResponse] = await Promise.all([
        userApi.list(),
        userApi.listRoles(),
      ]);
      setUsers(userResponse.data.data);
      setRoles(roleResponse.data.roles);
      setPermissions(roleResponse.data.permissions);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (managedUser) =>
        managedUser.displayName.toLowerCase().includes(term) ||
        managedUser.email.toLowerCase().includes(term) ||
        managedUser.roles.some((role) =>
          role.name.toLowerCase().includes(term),
        ),
    );
  }, [search, users]);

  const openRoleDialog = (managedUser: ManagedUser) => {
    setSelectedUser(managedUser);
    setSelectedRoleIds(managedUser.roles.map((role) => role.id));
    setDialogError("");
  };

  const saveRoles = async () => {
    if (!selectedUser) return;
    setSaving(true);
    setDialogError("");
    try {
      const response = await userApi.assignRoles(
        selectedUser.id,
        selectedRoleIds,
      );
      setUsers((current) =>
        current.map((managedUser) =>
          managedUser.id === response.data.id ? response.data : managedUser,
        ),
      );
      setSelectedUser(null);
      setSuccess(`Roles updated for ${response.data.displayName}.`);
    } catch (requestError) {
      setDialogError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (managedUser: ManagedUser, active: boolean) => {
    setError("");
    setSuccess("");
    try {
      const response = active
        ? await userApi.activate(managedUser.id)
        : await userApi.deactivate(managedUser.id);
      setUsers((current) =>
        current.map((entry) =>
          entry.id === response.data.id ? response.data : entry,
        ),
      );
      setSuccess(
        `${managedUser.displayName} is now ${response.data.status.toLowerCase()}.`,
      );
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  const openPermissionDialog = (role: UserRoleDefinition) => {
    setPermissionRole(role);
    setSelectedPermissionIds(
      permissions
        .filter((permission) => role.permissions.includes(permission.key))
        .map((permission) => permission.id),
    );
    setDialogError("");
  };

  const saveRolePermissions = async () => {
    if (!permissionRole) return;
    setSaving(true);
    setDialogError("");
    try {
      const response = await userApi.updateRolePermissions(
        permissionRole.id,
        selectedPermissionIds,
      );
      setRoles(response.data.roles);
      setPermissions(response.data.permissions);
      setPermissionRole(null);
      setSuccess(`Permissions updated for ${permissionRole.name}.`);
    } catch (requestError) {
      setDialogError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container maxWidth="xl" sx={{ py: 2 }}>
      <Stack spacing={2.5}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 900 }}>
            User & Role Administration
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Manage platform access without allowing users to change their own
            roles.
          </Typography>
        </Box>

        {error && <Alert severity="error">{error}</Alert>}
        {success && <Alert severity="success">{success}</Alert>}

        <Card>
          <CardContent>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{ mb: 2, justifyContent: "space-between" }}
            >
              <TextField
                label="Search users or roles"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                size="small"
                sx={{ minWidth: { sm: 320 } }}
              />
              <Button onClick={() => void load()} disabled={loading}>
                Refresh
              </Button>
            </Stack>

            {loading ? (
              <Stack sx={{ alignItems: "center", py: 6 }} role="status">
                <CircularProgress />
                <Typography color="text.secondary" sx={{ mt: 1 }}>
                  Loading users...
                </Typography>
              </Stack>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>User</TableCell>
                      <TableCell>Assigned roles</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Last login</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredUsers.map((managedUser) => {
                      const isSelf = managedUser.id === user?.id;
                      return (
                        <TableRow key={managedUser.id} hover>
                          <TableCell>
                            <Typography sx={{ fontWeight: 700 }}>
                              {managedUser.displayName}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {managedUser.email}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack
                              sx={{
                                flexDirection: "row",
                                gap: 0.75,
                                flexWrap: "wrap",
                              }}
                            >
                              {managedUser.roles.length ? (
                                managedUser.roles.map((role) => (
                                  <Chip
                                    key={role.id}
                                    size="small"
                                    label={roleLabel(role.name)}
                                  />
                                ))
                              ) : (
                                <Chip
                                  size="small"
                                  color="warning"
                                  label="No role"
                                />
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              color={
                                managedUser.status === "ACTIVE"
                                  ? "success"
                                  : "warning"
                              }
                              label={managedUser.status}
                            />
                          </TableCell>
                          <TableCell>
                            {managedUser.lastLoginAt
                              ? new Date(
                                  managedUser.lastLoginAt,
                                ).toLocaleString()
                              : "Never"}
                          </TableCell>
                          <TableCell align="right">
                            <Stack
                              sx={{
                                flexDirection: "row",
                                gap: 1,
                                justifyContent: "flex-end",
                              }}
                            >
                              <Button
                                size="small"
                                disabled={isSelf}
                                onClick={() => openRoleDialog(managedUser)}
                              >
                                Roles
                              </Button>
                              <Button
                                size="small"
                                color={
                                  managedUser.status === "ACTIVE"
                                    ? "warning"
                                    : "success"
                                }
                                disabled={isSelf}
                                onClick={() =>
                                  void setActive(
                                    managedUser,
                                    managedUser.status !== "ACTIVE",
                                  )
                                }
                              >
                                {managedUser.status === "ACTIVE"
                                  ? "Deactivate"
                                  : "Activate"}
                              </Button>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {!filteredUsers.length && (
                      <TableRow>
                        <TableCell colSpan={5} align="center">
                          No users match the current search.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              Role & Permission Management
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
              Adjust non-administrator role permissions. The ADMIN role is
              protected from self-modification.
            </Typography>
            <Stack spacing={1.5}>
              {roles.map((role) => (
                <Box
                  key={role.id}
                  sx={{
                    display: "flex",
                    alignItems: { xs: "flex-start", sm: "center" },
                    justifyContent: "space-between",
                    gap: 2,
                    p: 1.5,
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 2,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700 }}>
                      {roleLabel(role.name)}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 0.5 }}
                    >
                      {role.permissions.join(", ") || "No permissions"}
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    disabled={role.name === "ADMIN"}
                    onClick={() => openPermissionDialog(role)}
                  >
                    Edit permissions
                  </Button>
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <Dialog
        open={Boolean(selectedUser)}
        onClose={() => !saving && setSelectedUser(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Assign roles to {selectedUser?.displayName}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            {roles.map((role) => (
              <Box key={role.id}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={selectedRoleIds.includes(role.id)}
                      onChange={(event) =>
                        setSelectedRoleIds((current) =>
                          event.target.checked
                            ? [...current, role.id]
                            : current.filter((id) => id !== role.id),
                        )
                      }
                    />
                  }
                  label={roleLabel(role.name)}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", ml: 4 }}
                >
                  {role.permissions.join(", ")}
                </Typography>
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedUser(null)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void saveRoles()}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save roles"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(permissionRole)}
        onClose={() => !saving && setPermissionRole(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Permissions for {permissionRole ? roleLabel(permissionRole.name) : ""}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1} sx={{ mt: 1 }}>
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            {permissions.map((permission) => (
              <FormControlLabel
                key={permission.id}
                control={
                  <Checkbox
                    checked={selectedPermissionIds.includes(permission.id)}
                    onChange={(event) =>
                      setSelectedPermissionIds((current) =>
                        event.target.checked
                          ? [...current, permission.id]
                          : current.filter((id) => id !== permission.id),
                      )
                    }
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {permission.key}
                    </Typography>
                    {permission.description && (
                      <Typography variant="caption" color="text.secondary">
                        {permission.description}
                      </Typography>
                    )}
                  </Box>
                }
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPermissionRole(null)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void saveRolePermissions()}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save permissions"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
