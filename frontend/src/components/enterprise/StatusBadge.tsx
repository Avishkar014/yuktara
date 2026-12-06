import { Chip } from "@mui/material";
import type { ChipProps } from "@mui/material";

type BadgeColor = NonNullable<ChipProps["color"]>;

const statusColorMap: Record<string, BadgeColor> = {
  ACTIVE: "success",
  APPROVED: "success",
  CONFIRMED: "success",
  COMPLETED: "success",
  FULFILLED: "success",
  PASSED: "success",
  PAID: "success",
  RELEASED: "info",
  SUBMITTED: "info",
  SCHEDULED: "info",
  PENDING: "warning",
  DRAFT: "default",
  INACTIVE: "default",
  EXPIRED: "default",
  REJECTED: "error",
  FAILED: "error",
  CANCELLED: "error",
  CANCEL: "error",
  TERMINATED: "error",
  ON_LEAVE: "warning",
  RETURNED_FOR_EDIT: "warning",
};

const titleCase = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

interface StatusBadgeProps {
  status: string;
  label?: string;
  color?: BadgeColor;
  size?: ChipProps["size"];
}

export function StatusBadge({
  status,
  label,
  color,
  size = "small",
}: StatusBadgeProps) {
  return (
    <Chip
      label={label ?? titleCase(status)}
      color={color ?? statusColorMap[status] ?? "default"}
      size={size}
      variant={color ? "filled" : "outlined"}
      sx={{
        borderWidth: 1,
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    />
  );
}
