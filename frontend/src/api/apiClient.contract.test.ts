import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import apiClient, {
  allocationApi,
  resourceRequestApi,
  type CreateAllocationPayload,
  type ResourceRequest,
  type ResourceRequestCreateStatus,
  type UpdateAllocationPayload,
  type UpdateResourceRequestPayload,
} from "./apiClient";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("API contract types and payloads", () => {
  it("locks required allocation creation fields and update date nullability", () => {
    expectTypeOf<CreateAllocationPayload["resourceRequestId"]>().toEqualTypeOf<string>();
    expectTypeOf<CreateAllocationPayload["endDate"]>().toEqualTypeOf<string>();
    expectTypeOf<UpdateAllocationPayload["endDate"]>().toEqualTypeOf<
      string | undefined
    >();
  });

  it("locks resource-request creation and update contracts", () => {
    expectTypeOf<ResourceRequestCreateStatus>().toEqualTypeOf<
      "DRAFT" | "SUBMITTED"
    >();
    type HasProjectId =
      "projectId" extends keyof UpdateResourceRequestPayload ? true : false;
    type HasStatus =
      "status" extends keyof UpdateResourceRequestPayload ? true : false;
    expectTypeOf<HasProjectId>().toEqualTypeOf<false>();
    expectTypeOf<HasStatus>().toEqualTypeOf<false>();
  });

  it("sends the exact allocation creation payload", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { id: "allocation-1" },
    } as never);
    const payload: CreateAllocationPayload = {
      employeeId: "employee-1",
      projectId: "project-1",
      resourceRequestId: "request-1",
      allocationPercentage: 50,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    };

    await allocationApi.create(payload);

    expect(post).toHaveBeenCalledWith("/allocations", payload);
  });

  it("sends only supported resource-request update fields", async () => {
    const put = vi.spyOn(apiClient, "put").mockResolvedValue({
      data: { id: "request-1" },
    } as never);
    const payload: UpdateResourceRequestPayload = {
      title: "Updated platform role",
      headcount: 2,
    };

    await resourceRequestApi.updateResourceRequest("request-1", payload);

    expect(put).toHaveBeenCalledWith("/resource-requests/request-1", payload);
  });

  it("types status updates as resource-request responses", async () => {
    vi.spyOn(apiClient, "patch").mockResolvedValue({
      data: { id: "request-1" },
    } as never);

    const response = await resourceRequestApi.updateStatus("request-1", {
      status: "APPROVED",
    });

    expectTypeOf(response.data).toEqualTypeOf<ResourceRequest>();
  });
});
