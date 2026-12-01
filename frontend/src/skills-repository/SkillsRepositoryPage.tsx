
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
} from "@mui/material";
import { useState, useEffect, useCallback } from "react";
import { apiClient } from "../api/apiClient";

interface Skill {
  id: string;
  name: string;
  category: string;
  levelScale: string;
  employeeCount: number;
  description?: string;
}

export const SkillsRepositoryPage = () => {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filterCategory, setFilterCategory] = useState("");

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
            </TableRow>
          </TableHead>

          <TableBody>
            {skills.map((skill) => (
              <TableRow key={skill.id}>
                <TableCell>{skill.name}</TableCell>
                <TableCell>{categoryChip(skill.category)}</TableCell>
                <TableCell>{skill.levelScale}</TableCell>
                <TableCell>{skill.employeeCount}</TableCell>
              </TableRow>
            ))}
            {skills.length === 0 && <TableRow><TableCell colSpan={4} align="center">No skills found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
};

export default SkillsRepositoryPage;
