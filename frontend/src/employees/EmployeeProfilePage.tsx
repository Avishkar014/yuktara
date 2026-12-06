import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Checkbox,
  Container,
  Divider,
  FormControlLabel,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import {
  apiClient,
  employeeApi,
  type AddCertificationDto,
  type AddSkillDto,
  type CreateDomainExperienceDto,
  type EmployeeFormData,
  type EmployeePreference,
  type EmployeeProfile,
  type SkillCatalogEntry,
  type UpdateCertificationDto,
  type UpdateEmployeePreferenceDto,
  type WorkMode,
} from "../api/apiClient";
import { EmployeeDocumentsSection } from "./EmployeeDocumentsSection";
import { LearningRecommendationsSection } from "../learning/LearningRecommendationsSection";
import { calculateProfileCompleteness } from "./profileCompleteness";
import { PageHeader } from "../components/enterprise/PageHeader";
import { StatusBadge } from "../components/enterprise/StatusBadge";

type ProfileForm = {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  title: string;
  workMode: "ON_SITE" | "REMOTE" | "HYBRID";
  shift: "MORNING" | "AFTERNOON" | "NIGHT";
  location: string;
  availabilityPercentage: number;
  hireDate: string;
  careerInterests: string;
};

const emptyForm: ProfileForm = {
  employeeNumber: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  title: "",
  workMode: "ON_SITE",
  shift: "MORNING",
  location: "",
  availabilityPercentage: 100,
  hireDate: "",
  careerInterests: "",
};

const toForm = (employee: EmployeeProfile): ProfileForm => ({
  employeeNumber: employee.employeeNumber,
  firstName: employee.firstName,
  lastName: employee.lastName,
  email: employee.email,
  phone: employee.phone ?? "",
  title: employee.title ?? "",
  workMode: employee.workMode,
  shift: employee.shift ?? "MORNING",
  location: employee.location ?? "",
  availabilityPercentage: employee.availabilityPercentage,
  hireDate: employee.hireDate.slice(0, 10),
  careerInterests: employee.careerInterests ?? "",
});

const safeError = (error: unknown) => {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (typeof message === "string" && message.length < 250) {
    return message;
  }
  if (Array.isArray(message)) {
    const details = message
      .filter((item): item is string => typeof item === "string")
      .join("; ");
    if (details && details.length < 250) {
      return details;
    }
  }
  return "The request could not be completed. Please try again.";
};

type EmployeeMatchingPreferencesSectionProps = {
  preference?: EmployeePreference | null;
  mayEdit: boolean;
  isSaving: boolean;
  onSave: (data: UpdateEmployeePreferenceDto) => void;
};

const EmployeeMatchingPreferencesSection = ({
  preference,
  mayEdit,
  isSaving,
  onSave,
}: EmployeeMatchingPreferencesSectionProps) => {
  const [preferenceForm, setPreferenceForm] = useState({
    preferredLocations: (preference?.preferredLocations ?? []).join(", "),
    preferredWorkModes: preference?.preferredWorkModes ?? [],
    preferredDomains: (preference?.preferredDomains ?? []).join(", "),
    preferredRoles: (preference?.preferredRoles ?? []).join(", "),
  });

  const split = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" sx={{ mb: 1.5 }}>Matching preferences</Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Preferred locations"
            helperText="Comma-separated"
            value={preferenceForm.preferredLocations}
            onChange={(event) => setPreferenceForm((old) => ({ ...old, preferredLocations: event.target.value }))}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Preferred domains"
            helperText="Comma-separated"
            value={preferenceForm.preferredDomains}
            onChange={(event) => setPreferenceForm((old) => ({ ...old, preferredDomains: event.target.value }))}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Preferred roles"
            helperText="Comma-separated"
            value={preferenceForm.preferredRoles}
            onChange={(event) => setPreferenceForm((old) => ({ ...old, preferredRoles: event.target.value }))}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            select
            fullWidth
            label="Preferred work modes"
            value={preferenceForm.preferredWorkModes}
            onChange={(event) => {
              const value = event.target.value;
              const modes = (typeof value === "string" ? value.split(",") : value) as WorkMode[];
              setPreferenceForm((old) => ({ ...old, preferredWorkModes: modes }));
            }}
            slotProps={{ select: { multiple: true } }}
          >
            {["ON_SITE", "HYBRID", "REMOTE"].map((mode) => (
              <MenuItem key={mode} value={mode}>
                <Checkbox checked={preferenceForm.preferredWorkModes.includes(mode as WorkMode)} />
                {mode.replace("_", " ")}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
      </Grid>
      {mayEdit && (
        <Button
          sx={{ mt: 2 }}
          variant="contained"
          disabled={isSaving}
          onClick={() => onSave({
            preferredLocations: split(preferenceForm.preferredLocations),
            preferredWorkModes: preferenceForm.preferredWorkModes,
            preferredDomains: split(preferenceForm.preferredDomains),
            preferredRoles: split(preferenceForm.preferredRoles),
          })}
        >
          Save matching preferences
        </Button>
      )}
    </Paper>
  );
};

export const EmployeeProfilePage = ({ selfService = false }: { selfService?: boolean }) => {
  const { id } = useParams<{ id: string }>();
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const canManage = hasPermission(["employees.manage"]);
  const canSelfUpdate = hasPermission(["employees.update.own"]);
  const canReadDocuments = selfService
    ? hasPermission(["employees.read.own", "employees.update.own"])
    : Boolean(user?.roles.some((role) =>
        ["PROJECT_MANAGER", "RESOURCE_MANAGER", "ADMIN"].includes(role),
      )) && hasPermission(["employees.read.all"]);
  const canManageDocuments = selfService
    ? canSelfUpdate
    : canManage &&
      Boolean(user?.roles.some((role) =>
        ["RESOURCE_MANAGER", "ADMIN"].includes(role),
      ));
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ProfileForm>(emptyForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [skillId, setSkillId] = useState("");
  const [proficiency, setProficiency] = useState(3);
  const [experience, setExperience] = useState(0);
  const [primarySkill, setPrimarySkill] = useState(false);
  const [cert, setCert] = useState({
    name: "", issuingOrganization: "", issueDate: "", expiryDate: "", level: "INTERNAL" as AddCertificationDto["level"],
  });
  const [editingCertId, setEditingCertId] = useState("");
  const [certEdit, setCertEdit] = useState({
    name: "", issuingOrganization: "", issueDate: "", expiryDate: "", level: "INTERNAL" as AddCertificationDto["level"],
  });
  const [domainExperience, setDomainExperience] = useState({
    domain: "",
    yearsOfExperience: 0,
    evidenceProjectReference: "",
  });
  const [editingDomainExperienceId, setEditingDomainExperienceId] = useState("");

  const queryKey = selfService ? ["/employees/me"] : ["/employees", id];
  const { data: employee, error: queryError, isLoading, isError, refetch } = useQuery<EmployeeProfile>({
    queryKey,
    queryFn: async () => (selfService
      ? (await employeeApi.getMyProfile()).data
      : (await employeeApi.getEmployeeById(id!)).data as EmployeeProfile),
    enabled: selfService
      ? hasPermission(["employees.read.own"]) && Boolean(user?.employeeId)
      : Boolean(id) && (canManage || hasPermission(["employees.read.all", "employees.read.own"])),
  });

  const { data: skillsCatalog = [] } = useQuery<SkillCatalogEntry[]>({
    queryKey: ["/skills", "profile-picker"],
    queryFn: async () => {
      const result = await apiClient.get<{ data: SkillCatalogEntry[] }>("/skills");
      return result.data.data;
    },
    enabled: Boolean(employee) && (selfService ? canSelfUpdate : canManage),
  });

  const mutateProfile = useMutation({
    mutationFn: async (values: ProfileForm) => {
      if (selfService) {
        return (await employeeApi.updateMyProfile({
          phone: values.phone,
          workMode: values.workMode,
          shift: values.shift,
          location: values.location,
          availabilityPercentage: Number(values.availabilityPercentage),
          careerInterests: values.careerInterests,
        })).data;
      }
      return (await employeeApi.updateEmployee(id!, {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
        title: values.title,
        workMode: values.workMode,
        shift: values.shift,
        location: values.location,
        availabilityPercentage: Number(values.availabilityPercentage),
        hireDate: values.hireDate,
        careerInterests: values.careerInterests,
      })).data;
    },
    onSuccess: async () => {
      setSuccess("Profile changes saved.");
      setError("");
      setEditing(false);
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const createEmployee = useMutation({
    mutationFn: (values: ProfileForm) => employeeApi.createEmployee({
      employeeNumber: values.employeeNumber,
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      phone: values.phone || undefined,
      title: values.title || undefined,
      workMode: values.workMode,
      shift: values.shift,
      location: values.location || undefined,
      availabilityPercentage: Number(values.availabilityPercentage),
      hireDate: values.hireDate,
      careerInterests: values.careerInterests || undefined,
    } satisfies EmployeeFormData).then((response) => response.data),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["/employees"] });
      navigate(`/employees/${created.id}`);
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const addSkill = useMutation({
    mutationFn: (data: AddSkillDto) => selfService
      ? employeeApi.addMySkill(data)
      : employeeApi.addEmployeeSkill(id!, data.skillId, data.proficiencyLevel, data.yearsOfExperience, data.primarySkill),
    onSuccess: async () => {
      setSkillId("");
      setSuccess("Skill added.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const addCertification = useMutation({
    mutationFn: (data: AddCertificationDto) => selfService
      ? employeeApi.addMyCertification(data)
      : employeeApi.addCertification(id!, data),
    onSuccess: async () => {
      setCert({ name: "", issuingOrganization: "", issueDate: "", expiryDate: "", level: "INTERNAL" });
      setSuccess("Certification added.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });
  const updateCertification = useMutation({
    mutationFn: ({ certId, data }: { certId: string; data: UpdateCertificationDto }) => selfService
      ? employeeApi.updateMyCertification(certId, data)
      : employeeApi.updateCertification(id!, certId, data),
    onSuccess: async () => {
      setEditingCertId("");
      setSuccess("Certification updated.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const addDomainExperience = useMutation({
    mutationFn: (data: CreateDomainExperienceDto) => selfService
      ? employeeApi.addMyDomainExperience(data)
      : employeeApi.addEmployeeDomainExperience(id!, data),
    onSuccess: async () => {
      setDomainExperience({ domain: "", yearsOfExperience: 0, evidenceProjectReference: "" });
      setSuccess("Domain experience added.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const updateDomainExperience = useMutation({
    mutationFn: ({ experienceId, data }: { experienceId: string; data: Partial<CreateDomainExperienceDto> }) => selfService
      ? employeeApi.updateMyDomainExperience(experienceId, data)
      : employeeApi.updateEmployeeDomainExperience(id!, experienceId, data),
    onSuccess: async () => {
      setEditingDomainExperienceId("");
      setDomainExperience({ domain: "", yearsOfExperience: 0, evidenceProjectReference: "" });
      setSuccess("Domain experience updated.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const updatePreference = useMutation({
    mutationFn: (data: UpdateEmployeePreferenceDto) => selfService
      ? employeeApi.updateMyPreference(data)
      : employeeApi.updateEmployeePreference(id!, data),
    onSuccess: async () => {
      setSuccess("Matching preferences saved.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const deactivate = useMutation({
    mutationFn: () => employeeApi.softDeleteEmployee(id!),
    onSuccess: async () => {
      setSuccess("Employee deactivated.");
      await queryClient.invalidateQueries({ queryKey: ["/employees"] });
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });
  const activate = useMutation({
    mutationFn: () => employeeApi.activateEmployee(id!),
    onSuccess: async () => {
      setSuccess("Employee activated.");
      await queryClient.invalidateQueries({ queryKey: ["/employees"] });
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (cause) => setError(safeError(cause)),
  });

  const completeness = useMemo(
    () => employee ? employee.profileCompleteness ?? calculateProfileCompleteness(employee) : null,
    [employee],
  );

  const mayEdit = selfService ? canSelfUpdate : canManage;
  const setField = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) =>
    setForm((old) => ({ ...old, [key]: value }));

  if (!selfService && !canManage && !hasPermission(["employees.read.all", "employees.read.own"])) {
    return <Container sx={{ pt: 6 }}><Alert severity="error">You are not authorized to view this employee profile.</Alert></Container>;
  }
  if (selfService && !hasPermission(["employees.read.own"])) {
    return <Container sx={{ pt: 6 }}><Alert severity="error">You are not authorized to view a self-service profile.</Alert></Container>;
  }
  if (selfService && !user?.employeeId) {
    return (
      <Container sx={{ pt: 6 }}>
        <Alert severity="info">
          No employee profile is linked to your account. Contact HR to link or create your employee profile.
        </Alert>
      </Container>
    );
  }

  if (!selfService && !id) {
    if (!canManage) return <Container sx={{ pt: 6 }}><Alert severity="error">Employee management permission is required.</Alert></Container>;
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <PageHeader
          eyebrow="People operations"
          title="Create employee profile"
          description="Add the core employment record. Additional skills, certifications, and matching preferences can be completed after creation."
        />
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Paper sx={{ p: 3 }}>
          <ProfileFields form={form} setField={setField} admin isNew />
          <Button sx={{ mt: 2 }} variant="contained" disabled={createEmployee.isPending} onClick={() => {
            if (!form.employeeNumber.trim() || !form.firstName.trim() || !form.lastName.trim() || !form.email.trim() || !form.hireDate) {
              setError("Employee number, first name, last name, email and hire date are required.");
              return;
            }
            setError("");
            createEmployee.mutate(form);
          }}>Create employee</Button>
        </Paper>
      </Container>
    );
  }

  if (isLoading) return <Container sx={{ py: 5 }}><LinearProgress /><Typography sx={{ mt: 2 }}>Loading employee profile…</Typography></Container>;
  if (isError || !employee) {
    const message = safeError(queryError);
    return (
      <Container sx={{ py: 5 }}>
        <Alert severity="error" action={<Button onClick={() => void refetch()}>Retry</Button>}>
          {message}
        </Alert>
      </Container>
    );
  }

  const editingForm = editing ? form : toForm(employee);
  const writeEnabled = mayEdit && !mutateProfile.isPending && !addSkill.isPending && !addCertification.isPending;

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1, md: 2 }, pb: 6 }}>
      <Stack spacing={2.5}>
        <PageHeader
          eyebrow={selfService ? "My workforce profile" : "Employee profile"}
          title={selfService ? "My employee profile" : `${employee.firstName} ${employee.lastName}`}
          description={`${employee.employeeNumber} · ${employee.title || "Title not set"} · ${employee.location || "Location not set"}`}
          actions={
            <>
            {!editing && mayEdit && <Button variant="contained" onClick={() => { setForm(toForm(employee)); setEditing(true); setError(""); setSuccess(""); }}>Edit profile</Button>}
            {canManage && !selfService && (
              <Button color={employee.status === "ACTIVE" ? "error" : "success"} variant="outlined"
                disabled={deactivate.isPending || activate.isPending}
                onClick={() => employee.status === "ACTIVE"
                  ? (window.confirm("Deactivate this employee? Active assignments can prevent deactivation.") && deactivate.mutate())
                  : activate.mutate()}>
                {employee.status === "ACTIVE" ? "Deactivate" : "Activate"}
              </Button>
            )}
            {!selfService && <Button component={Link} to="/employee-directory" variant="outlined">Directory</Button>}
            </>
          }
        />

        {success && <Alert severity="success" onClose={() => setSuccess("")}>{success}</Alert>}
        {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, lg: 8 }}>
            <Paper sx={{ p: 3 }}>
              <Stack spacing={2}>
                <Typography variant="h6">{editing ? "Profile details" : "Employment & preferences"}</Typography>
                {editing
                  ? <ProfileFields form={editingForm} setField={setField} admin={!selfService} isNew={false} />
                  : <Grid container spacing={2}>
                    <Info label="Email" value={employee.email} />
                    <Info label="Phone" value={employee.phone || "Not provided"} />
                    <Info label="Work mode" value={employee.workMode.replace("_", " ")} />
                    <Info label="Shift" value={employee.shift || "Not set"} />
                    <Info label="Availability" value={`${employee.availabilityPercentage}%`} />
                    <Info label="Hire date" value={new Date(employee.hireDate).toLocaleDateString()} />
                    <Info label="Career interests" value={employee.careerInterests || "Not provided"} />
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Status</Typography>
                      <Box sx={{ mt: 0.5 }}>
                        <StatusBadge status={employee.status} />
                      </Box>
                    </Grid>
                  </Grid>}
                {editing && <Stack direction="row" spacing={1}>
                  <Button variant="contained" disabled={!writeEnabled} onClick={() => mutateProfile.mutate(form)}>Save changes</Button>
                  <Button onClick={() => setEditing(false)}>Cancel</Button>
                </Stack>}
              </Stack>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, lg: 4 }}>
            <Card>
              <CardContent>
                <Typography variant="h6">Profile completeness</Typography>
                <Typography variant="h4" color="primary" sx={{ mt: 1 }}>{completeness?.completionPercentage ?? 0}%</Typography>
                <LinearProgress variant="determinate" value={completeness?.completionPercentage ?? 0} sx={{ my: 1.5, height: 9, borderRadius: 9 }} />
                <Typography variant="body2" color="text.secondary">{completeness?.completedItems ?? 0} of {completeness?.totalItems ?? 0} profile items completed</Typography>
                {completeness?.missingInformation.length ? (
                  <Box sx={{ mt: 2 }}><Typography variant="subtitle2">Suggested next steps</Typography>
                    <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                      {completeness.missingInformation.map((item) => <Typography key={item} variant="body2">• Add {item.toLowerCase()}</Typography>)}
                    </Stack>
                  </Box>
                ) : <Chip color="success" label="Profile complete" sx={{ mt: 2 }} />}
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>Domain experience</Typography>
          {!employee.domainExperiences?.length && <Typography color="text.secondary" sx={{ mb: 2 }}>No domain experience has been added yet.</Typography>}
          <Stack spacing={1}>
            {employee.domainExperiences?.map((item) => <Box key={item.id} sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 1, borderBottom: "1px solid", borderColor: "divider", pb: 1 }}>
              <Box><Typography sx={{ fontWeight: 700 }}>{item.domain}</Typography><Typography variant="body2" color="text.secondary">{item.yearsOfExperience} years{item.evidenceProjectReference ? ` · ${item.evidenceProjectReference}` : ""}</Typography></Box>
              {mayEdit && <Button color="error" size="small" onClick={() => {
                const request = selfService
                  ? employeeApi.removeMyDomainExperience(item.id)
                  : employeeApi.removeEmployeeDomainExperience(employee.id, item.id);
                void request.then(() => queryClient.invalidateQueries({ queryKey })).catch((cause) => setError(safeError(cause)));
              }}>Remove</Button>}
              {mayEdit && <Button size="small" onClick={() => {
                setEditingDomainExperienceId(editingDomainExperienceId === item.id ? "" : item.id);
                setDomainExperience({
                  domain: item.domain,
                  yearsOfExperience: item.yearsOfExperience,
                  evidenceProjectReference: item.evidenceProjectReference ?? "",
                });
              }}>{editingDomainExperienceId === item.id ? "Close" : "Edit"}</Button>}
            </Box>)}
          </Stack>
          {mayEdit && <Box component="form" sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 2 }} onSubmit={(event) => {
            event.preventDefault();
            if (domainExperience.domain.trim().length < 2) {
              setError("Domain must contain at least 2 characters.");
              return;
            }
            setError("");
            const payload = {
              domain: domainExperience.domain.trim(),
              yearsOfExperience: Number(domainExperience.yearsOfExperience),
              evidenceProjectReference: domainExperience.evidenceProjectReference.trim() || undefined,
            };
            if (editingDomainExperienceId) {
              updateDomainExperience.mutate({ experienceId: editingDomainExperienceId, data: payload });
            } else {
              addDomainExperience.mutate(payload);
            }
          }}>
            <TextField required label="Domain" value={domainExperience.domain} onChange={(event) => setDomainExperience((old) => ({ ...old, domain: event.target.value }))} />
            <TextField required type="number" label="Years" value={domainExperience.yearsOfExperience} slotProps={{ htmlInput: { min: 0, max: 80 } }} onChange={(event) => setDomainExperience((old) => ({ ...old, yearsOfExperience: Number(event.target.value) }))} />
            <TextField label="Evidence / project reference" value={domainExperience.evidenceProjectReference} onChange={(event) => setDomainExperience((old) => ({ ...old, evidenceProjectReference: event.target.value }))} />
            <Button type="submit" variant="contained" disabled={addDomainExperience.isPending || updateDomainExperience.isPending}>{editingDomainExperienceId ? "Save domain experience" : "Add domain experience"}</Button>
          </Box>}
        </Paper>

        <EmployeeMatchingPreferencesSection
          key={`${employee.id}-${employee.preference?.id ?? "none"}-${employee.preference?.preferredLocations.join(",") ?? ""}-${employee.preference?.preferredWorkModes.join(",") ?? ""}-${employee.preference?.preferredDomains.join(",") ?? ""}-${employee.preference?.preferredRoles.join(",") ?? ""}`}
          preference={employee.preference}
          mayEdit={mayEdit}
          isSaving={updatePreference.isPending}
          onSave={(data) => updatePreference.mutate(data)}
        />

        {canReadDocuments && (
          <EmployeeDocumentsSection
            employeeId={employee.id}
            selfService={selfService}
            mayManage={canManageDocuments}
          />
        )}

        {selfService && <LearningRecommendationsSection />}

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>Skills</Typography>
          {!employee.skills?.length && <Typography color="text.secondary" sx={{ mb: 2 }}>No skills have been added yet.</Typography>}
          <Stack spacing={1.25}>
            {employee.skills?.map((item) => <Box key={item.id} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, borderBottom: "1px solid", borderColor: "divider", pb: 1 }}>
              <Box><Typography sx={{ fontWeight: 700 }}>{item.skill?.name ?? item.skillId}</Typography><Typography variant="body2" color="text.secondary">Proficiency {item.proficiencyLevel}/5 · {item.yearsOfExperience ?? 0} years{item.primarySkill ? " · Primary" : ""}</Typography></Box>
              {mayEdit && <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <TextField select size="small" label="Level" value={item.proficiencyLevel} sx={{ width: 95 }} onChange={(event) => {
                  const value = Number(event.target.value);
                  const request = selfService
                    ? employeeApi.updateMySkill(item.skillId, { proficiencyLevel: value, yearsOfExperience: item.yearsOfExperience })
                    : employeeApi.updateEmployeeSkillProficiency(employee.id, item.skillId, value, item.yearsOfExperience);
                  void request.then(() => queryClient.invalidateQueries({ queryKey })).catch((cause) => setError(safeError(cause)));
                }}>{[1, 2, 3, 4, 5].map((level) => <MenuItem key={level} value={level}>{level}</MenuItem>)}</TextField>
                <TextField type="number" size="small" label="Years" defaultValue={item.yearsOfExperience ?? 0}
                  slotProps={{ htmlInput: { min: 0 } }} sx={{ width: 100 }}
                  onBlur={(event) => {
                    const value = Math.max(0, Number(event.target.value));
                    if (value === (item.yearsOfExperience ?? 0)) return;
                    const request = selfService
                      ? employeeApi.updateMySkill(item.skillId, { proficiencyLevel: item.proficiencyLevel, yearsOfExperience: value })
                      : employeeApi.updateEmployeeSkillProficiency(employee.id, item.skillId, item.proficiencyLevel, value);
                    void request.then(() => queryClient.invalidateQueries({ queryKey })).catch((cause) => setError(safeError(cause)));
                  }} />
                <Button color="error" size="small" onClick={() => {
                  const request = selfService ? employeeApi.removeMySkill(item.skillId) : employeeApi.removeEmployeeSkill(employee.id, item.skillId);
                  void request.then(() => queryClient.invalidateQueries({ queryKey })).catch((cause) => setError(safeError(cause)));
                }}>Remove</Button>
              </Stack>}
            </Box>)}
          </Stack>
          {mayEdit && <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
            <TextField select label="Add skill" value={skillId} onChange={(event) => setSkillId(event.target.value)} sx={{ minWidth: 220 }}>
              {skillsCatalog.filter((skill) => !employee.skills?.some((item) => item.skillId === skill.id)).map((skill) => <MenuItem key={skill.id} value={skill.id}>{skill.name}</MenuItem>)}
            </TextField>
            <TextField select label="Proficiency" value={proficiency} onChange={(event) => setProficiency(Number(event.target.value))} sx={{ width: { sm: 150 } }}>
              {[1, 2, 3, 4, 5].map((level) => <MenuItem key={level} value={level}>{level} / 5</MenuItem>)}
            </TextField>
            <TextField type="number" label="Years experience" value={experience} slotProps={{ htmlInput: { min: 0 } }} onChange={(event) => setExperience(Math.max(0, Number(event.target.value)))} sx={{ width: { sm: 170 } }} />
            <FormControlLabel control={<Checkbox checked={primarySkill} onChange={(event) => setPrimarySkill(event.target.checked)} />} label="Primary skill" />
            <Button variant="contained" disabled={!skillId || addSkill.isPending} onClick={() => addSkill.mutate({ skillId, proficiencyLevel: proficiency, yearsOfExperience: experience, primarySkill })}>Add skill</Button>
          </Stack>}
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>Certifications</Typography>
          {!employee.certifications?.length && <Typography color="text.secondary" sx={{ mb: 2 }}>No certifications have been added yet.</Typography>}
          <Stack spacing={1}>
            {employee.certifications?.map((item) => <Box key={item.id} sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 1, borderBottom: "1px solid", borderColor: "divider", pb: 1 }}>
              <Box sx={{ minWidth: 180 }}><Typography sx={{ fontWeight: 700 }}>{item.name}</Typography><Typography variant="body2" color="text.secondary">{item.issuingOrganization || "Issuer not specified"} · expires {item.expiryDate ? new Date(item.expiryDate).toLocaleDateString() : "not set"} · {item.level}</Typography></Box>
              {mayEdit && <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Button size="small" onClick={() => {
                  setEditingCertId(editingCertId === item.id ? "" : item.id);
                  setCertEdit({
                    name: item.name,
                    issuingOrganization: item.issuingOrganization ?? "",
                    issueDate: item.issueDate.slice(0, 10),
                    expiryDate: item.expiryDate?.slice(0, 10) ?? "",
                    level: (item.level ?? "INTERNAL") as AddCertificationDto["level"],
                  });
                }}>{editingCertId === item.id ? "Close" : "Edit"}</Button>
                <Button color="error" size="small" onClick={() => {
                const request = selfService ? employeeApi.removeMyCertification(item.id) : employeeApi.removeCertification(employee.id, item.id);
                void request.then(() => queryClient.invalidateQueries({ queryKey })).catch((cause) => setError(safeError(cause)));
              }}>Remove</Button>
              </Stack>}
              {editingCertId === item.id && mayEdit && <Box sx={{ width: "100%", display: "flex", flexWrap: "wrap", gap: 1, pt: 1 }}>
                <TextField label="Name" value={certEdit.name} onChange={(event) => setCertEdit((old) => ({ ...old, name: event.target.value }))} />
                <TextField label="Issuer" value={certEdit.issuingOrganization} onChange={(event) => setCertEdit((old) => ({ ...old, issuingOrganization: event.target.value }))} />
                <TextField type="date" label="Issue date" slotProps={{ inputLabel: { shrink: true } }} value={certEdit.issueDate} onChange={(event) => setCertEdit((old) => ({ ...old, issueDate: event.target.value }))} />
                <TextField type="date" label="Expiry date" slotProps={{ inputLabel: { shrink: true } }} value={certEdit.expiryDate} onChange={(event) => setCertEdit((old) => ({ ...old, expiryDate: event.target.value }))} />
                <TextField select label="Level" value={certEdit.level} onChange={(event) => setCertEdit((old) => ({ ...old, level: event.target.value as AddCertificationDto["level"] }))}>
                  {["INTERNAL", "PROFESSIONAL", "VENDOR", "ACADEMIC"].map((level) => <MenuItem key={level} value={level}>{level}</MenuItem>)}
                </TextField>
                <Button variant="contained" disabled={updateCertification.isPending} onClick={() => {
                  if (!certEdit.name.trim() || !certEdit.issueDate || !certEdit.expiryDate || certEdit.issueDate > certEdit.expiryDate) {
                    setError("Enter a certification name and valid issue/expiry dates.");
                    return;
                  }
                  updateCertification.mutate({
                    certId: item.id,
                    data: {
                      name: certEdit.name.trim(),
                      issuingOrganization: certEdit.issuingOrganization || undefined,
                      issueDate: certEdit.issueDate,
                      expiryDate: certEdit.expiryDate,
                      level: certEdit.level,
                    },
                  });
                }}>Save certification</Button>
              </Box>}
            </Box>)}
          </Stack>
          {mayEdit && <Box component="form" sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 2 }} onSubmit={(event) => {
            event.preventDefault();
            if (!cert.name.trim() || !cert.issueDate || !cert.expiryDate) {
              setError("Certification name, issue date and expiry date are required.");
              return;
            }
            if (cert.issueDate > cert.expiryDate) {
              setError("Certification expiry date cannot be before its issue date.");
              return;
            }
            setError("");
            addCertification.mutate({
              name: cert.name.trim(),
              issuingOrganization: cert.issuingOrganization || undefined,
              issueDate: cert.issueDate,
              expiryDate: cert.expiryDate,
              level: cert.level,
            });
          }}>
            <TextField required label="Certification name" value={cert.name} onChange={(event) => setCert((old) => ({ ...old, name: event.target.value }))} />
            <TextField label="Issuing organization" value={cert.issuingOrganization} onChange={(event) => setCert((old) => ({ ...old, issuingOrganization: event.target.value }))} />
            <TextField required type="date" label="Issue date" slotProps={{ inputLabel: { shrink: true } }} value={cert.issueDate} onChange={(event) => setCert((old) => ({ ...old, issueDate: event.target.value }))} />
            <TextField required type="date" label="Expiry date" slotProps={{ inputLabel: { shrink: true } }} value={cert.expiryDate} onChange={(event) => setCert((old) => ({ ...old, expiryDate: event.target.value }))} />
            <TextField select label="Level" value={cert.level} onChange={(event) => setCert((old) => ({ ...old, level: event.target.value as AddCertificationDto["level"] }))}>
              {["INTERNAL", "PROFESSIONAL", "VENDOR", "ACADEMIC"].map((level) => <MenuItem key={level} value={level}>{level}</MenuItem>)}
            </TextField>
            <Button type="submit" variant="contained" disabled={addCertification.isPending}>Add certification</Button>
          </Box>}
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>Project history</Typography>
          {!employee.allocations?.length
            ? <Typography color="text.secondary">No project history is available for this employee.</Typography>
            : <Stack spacing={1}>{employee.allocations.map((allocation) => <Box key={allocation.id}>
              <Typography sx={{ fontWeight: 700 }}>{allocation.resourceRequest?.project?.name ?? allocation.resourceRequest?.title ?? "Project assignment"}</Typography>
              <Typography variant="body2" color="text.secondary">{new Date(allocation.startDate).toLocaleDateString()} – {allocation.endDate ? new Date(allocation.endDate).toLocaleDateString() : "Ongoing"} · {allocation.allocationPercentage}% · {allocation.status}</Typography>
              <Divider sx={{ mt: 1 }} />
            </Box>)}</Stack>}
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
            Project history is derived from allocation records; manual project-history entries are not supported by the current data model.
          </Typography>
        </Paper>
      </Stack>
    </Container>
  );
};

function ProfileFields({
  form,
  setField,
  admin,
  isNew,
}: {
  form: ProfileForm;
  setField: <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => void;
  admin: boolean;
  isNew: boolean;
}) {
  return (
    <Grid container spacing={2}>
      {admin && <>
        <Grid size={{ xs: 12, sm: 4 }}><TextField required fullWidth label="Employee number" value={form.employeeNumber} onChange={(event) => setField("employeeNumber", event.target.value)} disabled={!isNew} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField required fullWidth label="First name" value={form.firstName} onChange={(event) => setField("firstName", event.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField required fullWidth label="Last name" value={form.lastName} onChange={(event) => setField("lastName", event.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField required type="email" fullWidth label="Work email" value={form.email} onChange={(event) => setField("email", event.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField type="date" required fullWidth label="Hire date" slotProps={{ inputLabel: { shrink: true } }} value={form.hireDate} onChange={(event) => setField("hireDate", event.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Designation / title" value={form.title} onChange={(event) => setField("title", event.target.value)} /></Grid>
      </>}
      <>
        <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Phone" value={form.phone} onChange={(event) => setField("phone", event.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Location / preference" value={form.location} onChange={(event) => setField("location", event.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField select fullWidth label="Work mode" value={form.workMode} onChange={(event) => setField("workMode", event.target.value as ProfileForm["workMode"])}>{["ON_SITE", "HYBRID", "REMOTE"].map((mode) => <MenuItem key={mode} value={mode}>{mode.replace("_", " ")}</MenuItem>)}</TextField></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField select fullWidth label="Shift" value={form.shift} onChange={(event) => setField("shift", event.target.value as ProfileForm["shift"])}>{["MORNING", "AFTERNOON", "NIGHT"].map((shift) => <MenuItem key={shift} value={shift}>{shift}</MenuItem>)}</TextField></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField type="number" fullWidth label="Availability (%)" value={form.availabilityPercentage} slotProps={{ htmlInput: { min: 0, max: 100 } }} onChange={(event) => setField("availabilityPercentage", Number(event.target.value))} /></Grid>
        <Grid size={12}><TextField fullWidth multiline minRows={2} label="Career interests" value={form.careerInterests} onChange={(event) => setField("careerInterests", event.target.value)} helperText="Describe the roles, domains or skills you want to develop." /></Grid>
      </>
    </Grid>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <Grid size={{ xs: 12, sm: 6 }}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography>{value}</Typography></Grid>;
}

export default EmployeeProfilePage;
