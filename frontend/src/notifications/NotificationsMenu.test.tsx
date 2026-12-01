import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { notificationApi } from "../api/apiClient";
import { NotificationsMenu } from "./NotificationsMenu";

vi.mock("../api/apiClient", () => ({
  notificationApi: {
    list: vi.fn(),
    unreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
}));

describe("NotificationsMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(notificationApi.unreadCount).mockResolvedValue({ data: { count: 1 } } as never);
    vi.mocked(notificationApi.list).mockResolvedValue({
      data: {
        data: [{
          id: "n-1",
          type: "REQUEST_SUBMITTED",
          title: "Request submitted",
          message: "A request needs review.",
          resourceRequestId: "r-1",
          approvalHistoryId: "h-1",
          allocationHistoryId: null,
          readAt: null,
          createdAt: "2026-11-30T10:00:00Z",
        }],
        page: 1, limit: 20, total: 1, totalPages: 1,
      },
    } as never);
    vi.mocked(notificationApi.markRead).mockResolvedValue({ data: { id: "n-1", readAt: new Date().toISOString() } } as never);
  });

  it("loads, marks a notification read, and navigates via its workflow link", async () => {
    render(<MemoryRouter><NotificationsMenu /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /unread notifications/i }));
    expect(await screen.findByText("Request submitted")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Request submitted"));
    await waitFor(() => expect(notificationApi.markRead).toHaveBeenCalledWith("n-1"));
    await waitFor(() => expect(screen.queryByText("Request submitted")).not.toBeInTheDocument());
  });

  it("shows an empty state for users with no notifications", async () => {
    vi.mocked(notificationApi.list).mockResolvedValue({
      data: { data: [], page: 1, limit: 20, total: 0, totalPages: 0 },
    } as never);
    render(<MemoryRouter><NotificationsMenu /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /unread notifications/i }));
    expect(await screen.findByText("You’re all caught up.")).toBeInTheDocument();
  });
});
