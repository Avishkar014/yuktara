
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
import { useState, useEffect } from "react";
import { apiClient } from "../api/apiClient";

interface Skill {
  id: string;
  name: string;
  category: string;
  levelScale: string;
  employeeCount: number;
}

export const SkillsRepositoryPage = () => {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState("");

  useEffect(() => {
    fetchSkills();
  }, [filterCategory]);

  const fetchSkills = async () => {
    try {
      setLoading(true);

      const response = await apiClient.get("/skills", {
        params: filterCategory ? { category: filterCategory } : undefined,
      });

      setSkills(response.data);
    } catch (error) {
      console.error("Error fetching skills:", error);
    } finally {
      setLoading(false);
    }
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
            <MenuItem value="Certification">Certification</MenuItem>
          </TextField>

          <Button variant="outlined">Export</Button>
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
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
};

export default SkillsRepositoryPage;
