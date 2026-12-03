
import {
  Box,
  Container,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  TextField,
  MenuItem,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Stack,
} from "@mui/material";
import { useState, useEffect, useCallback } from "react";
import { apiClient } from "../api/apiClient";
import { skillApi } from "../api/apiClient";
import { useAuth } from "../auth/AuthProvider";

interface Skill {
  id: string;
  name: string;
  category: string;
  levelScale: string;
  employeeCount: number;
  description?: string;
}

export const SkillsRepositoryPage = () => {
  const { hasPermission } = useAuth();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filterCategory, setFilterCategory] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [form, setForm] = useState({
    name: "",
    category: "Technical",
    levelScale: "1-5",
    description: "",
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const fetchSkills = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);

      const response = await apiClient.get("/skills", {
        params: filterCategory ? { category: filterCategory } : undefined,
      });

      const payload = response.data as Skill[] | { data?: Skill[] };
      setSkills(Array.isArray(payload) ? payload : payload.data ?? []);
    } catch (error) {
      console.error("Error fetching skills:", error);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [filterCategory]);

  useEffect(() => {
    const timerId = window.setTimeout(() => void fetchSkills(), 0);
    return () => window.clearTimeout(timerId);
  }, [fetchSkills]);

  const exportSkills = () => {
    const csv = [["Skill", "Category", "Level scale", "Employees"], ...skills.map((skill) => [skill.name, skill.category, skill.levelScale, skill.employeeCount])]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "yuktara-skills.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const categoryChip = (category: string) => {
    return <Chip label={category} size="small" />;
  };

  const openCreateDialog = () => {
    setEditingSkill(null);
    setForm({
      name: "",
      category: "Technical",
      levelScale: "1-5",
      description: "",
    });
    setSaveError("");
    setDialogOpen(true);
  };

  const openEditDialog = (skill: Skill) => {
    setEditingSkill(skill);
    setForm({
      name: skill.name,
      category: skill.category,
      levelScale: skill.levelScale,
      description: skill.description ?? "",
    });
    setSaveError("");
    setDialogOpen(true);
  };

  const saveSkill = async () => {
    if (form.name.trim().length < 2) {
      setSaveError("Skill name must contain at least 2 characters.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      if (editingSkill) {
        await skillApi.update(editingSkill.id, form);
      } else {
        await skillApi.create(form);
      }
      setDialogOpen(false);
      await fetchSkills();
    } catch (error) {
      const message = (error as { response?: { data?: { message?: unknown } } })
        ?.response?.data?.message;
      setSaveError(
        typeof message === "string"
          ? message
          : "The skill could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ pt: 4, textAlign: "center" }}>
        <Typography variant="body2">Loading skills...</Typography>
      </Box>
    );
  }

  if (error) {
    return <Container sx={{ pt: 6, textAlign: "center" }}><Typography color="error" sx={{ mb: 2 }}>Unable to load skills.</Typography><Button variant="contained" onClick={fetchSkills}>Retry</Button></Container>;
  }

  return (
    <Container sx={{ pt: 3, pb: 4 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 3,
        }}
      >
        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          Skills Repository
        </Typography>

        <Box sx={{ display: "flex", gap: 2 }}>
          <TextField
            select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            label="Filter by Category"
            size="small"
            fullWidth
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All</MenuItem>
            <MenuItem value="Technical">Technical</MenuItem>
            <MenuItem value="Soft Skill">Soft Skill</MenuItem>
            <MenuItem value="Leadership">Leadership</MenuItem>
          </TextField>

          <Button variant="outlined" onClick={exportSkills} disabled={!skills.length}>Export</Button>
          {hasPermission(["skills.manage"]) && (
            <Button variant="contained" onClick={openCreateDialog}>
              Add skill
            </Button>
          )}
        </Box>
      </Box>

      <TableContainer component={Paper}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Skill Name</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Level Scale</TableCell>
              <TableCell>Employees</TableCell>
              {hasPermission(["skills.manage"]) && <TableCell>Actions</TableCell>}
            </TableRow>
          </TableHead>

          <TableBody>
            {skills.map((skill) => (
              <TableRow key={skill.id}>
                <TableCell>{skill.name}</TableCell>
                <TableCell>{categoryChip(skill.category)}</TableCell>
                <TableCell>{skill.levelScale}</TableCell>
                <TableCell>{skill.employeeCount}</TableCell>
                {hasPermission(["skills.manage"]) && (
                  <TableCell>
                    <Button size="small" onClick={() => openEditDialog(skill)}>
                      Edit
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
              {skills.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={hasPermission(["skills.manage"]) ? 5 : 4}
                    align="center"
                  >
                    No skills found.
                  </TableCell>
                </TableRow>
              )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editingSkill ? `Edit ${editingSkill.name}` : "Add skill"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {saveError && <Alert severity="error">{saveError}</Alert>}
            <TextField
              label="Skill name"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              required
              fullWidth
            />
            <TextField
              label="Category"
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  category: event.target.value,
                }))
              }
              required
              fullWidth
            />
            <TextField
              label="Level scale"
              value={form.levelScale}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  levelScale: event.target.value,
                }))
              }
              required
              fullWidth
            />
            <TextField
              label="Description"
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              multiline
              minRows={3}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void saveSkill()}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save skill"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default SkillsRepositoryPage;
