import { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Popover,
  Typography,
} from "@mui/material";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { useNavigate } from "react-router-dom";
import {
  notificationApi,
  type InAppNotification,
} from "../api/apiClient";

export function NotificationsMenu() {
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const open = Boolean(anchor);

  const refreshCount = useCallback(async () => {
    try {
      const response = await notificationApi.unreadCount();
      setCount(response.data.count);
    } catch {
      // Keep the last known count; opening the panel surfaces a retry action.
    }
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [list, unread] = await Promise.all([
        notificationApi.list(),
        notificationApi.unreadCount(),
      ]);
      setItems(list.data.data);
      setCount(unread.data.count);
    } catch {
      setError("Notifications could not be loaded. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => void refreshCount(), 0);
    const timer = window.setInterval(() => void refreshCount(), 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [refreshCount]);

  const markAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      setItems((current) =>
        current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })),
      );
      setCount(0);
    } catch {
      setError("Could not mark notifications as read. Please retry.");
    }
  };

  const openNotification = async (item: InAppNotification) => {
    if (!item.readAt) {
      try {
        await notificationApi.markRead(item.id);
        setCount((current) => Math.max(0, current - 1));
        setItems((current) =>
          current.map((entry) =>
            entry.id === item.id
              ? { ...entry, readAt: new Date().toISOString() }
              : entry,
          ),
        );
      } catch {
        setError("Could not update the notification. Please retry.");
        return;
      }
    }
    setAnchor(null);
    if (item.resourceRequestId) {
      navigate("/resource-requests");
    } else if (item.certificationReimbursementId) {
      navigate("/my-reimbursements");
    } else if (item.type.startsWith("ALLOCATION_")) {
      navigate("/allocations");
    }
  };

  return (
    <>
      <IconButton
        color="inherit"
        aria-label={`${count} unread notifications`}
        onClick={(event) => {
          setAnchor(event.currentTarget);
          void loadItems();
        }}
        sx={{ bgcolor: "rgba(255,255,255,0.14)", "&:hover": { bgcolor: "rgba(255,255,255,0.24)" } }}
      >
        <Badge badgeContent={count} color="error" max={99}>
          <NotificationsIcon />
        </Badge>
      </IconButton>
      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { width: { xs: "calc(100vw - 24px)", sm: 390 }, maxHeight: 520, mt: 1 } } }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2, py: 1.5 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Notifications</Typography>
          <Button size="small" disabled={!count} onClick={() => void markAllRead()}>
            Mark all read
          </Button>
        </Box>
        <Divider />
        {error && (
          <Box role="alert" sx={{ p: 2 }}>
            <Typography color="error" variant="body2">{error}</Typography>
            <Button size="small" onClick={() => void loadItems()}>Retry</Button>
          </Box>
        )}
        {loading ? (
          <Box sx={{ display: "grid", placeItems: "center", p: 4 }}><CircularProgress size={24} /></Box>
        ) : items.length ? (
          <List disablePadding>
            {items.map((item) => (
              <ListItemButton
                key={item.id}
                onClick={() => void openNotification(item)}
                sx={{ alignItems: "flex-start", bgcolor: item.readAt ? "background.paper" : "action.hover", borderBottom: "1px solid", borderColor: "divider" }}
              >
                <ListItemText
                  primary={<Typography sx={{ fontWeight: item.readAt ? 500 : 800 }}>{item.title}</Typography>}
                  secondary={
                    <>
                      <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block" }}>{item.message}</Typography>
                      <Typography component="span" variant="caption" color="text.disabled">{new Date(item.createdAt).toLocaleString()}</Typography>
                    </>
                  }
                />
              </ListItemButton>
            ))}
          </List>
        ) : !error ? (
          <Typography color="text.secondary" sx={{ p: 4, textAlign: "center" }}>You’re all caught up.</Typography>
        ) : null}
      </Popover>
    </>
  );
}
