import { describe, expect, it } from "vitest";
import {
  hasRole,
  landingPathForRoles,
  userRoles,
} from "./roles";

describe("role helpers", () => {
  it.each([
    [["EMPLOYEE"], "/my-profile"],
    [["PROJECT_MANAGER"], "/projects"],
    [["RESOURCE_MANAGER"], "/resource-requests"],
    [["LEARNING_DEVELOPMENT"], "/skills-repository"],
    [["LEARNING_AND_DEVELOPMENT"], "/skills-repository"],
    [["ADMIN"], "/admin/users"],
  ])("redirects %s to its role landing page", (roles, path) => {
    expect(landingPathForRoles(roles)).toBe(path);
  });

  it("supports users with multiple roles", () => {
    expect(
      hasRole(
        ["PROJECT_MANAGER", "LEARNING_DEVELOPMENT"],
        ["LEARNING_AND_DEVELOPMENT"],
      ),
    ).toBe(true);
    expect(userRoles(["LEARNING_DEVELOPMENT"])).toEqual([
      "LEARNING_AND_DEVELOPMENT",
    ]);
  });

  it("safely handles an account without roles", () => {
    expect(landingPathForRoles([])).toBe("/forbidden");
    expect(hasRole([], ["ADMIN"])).toBe(false);
  });
});
