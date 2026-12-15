import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  api,
  ApiError,
  buildQueryString,
  getActiveOrganizationId,
  parseApiError,
  setActiveOrganizationId,
} from "./client";

describe("API Client", () => {
  beforeEach(() => {
    setActiveOrganizationId(null);
    vi.restoreAllMocks();
  });

  it("manages active organization ID in memory and injects header", async () => {
    expect(getActiveOrganizationId()).toBeNull();
    setActiveOrganizationId("org-1234");
    expect(getActiveOrganizationId()).toBe("org-1234");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const res = await api.get<{ status: string }>("/api/v1/test/");
    expect(res).toEqual({ status: "ok" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const callArgs = fetchSpy.mock.calls[0];
    const options = callArgs[1] as RequestInit;
    const headers = options.headers as Headers;
    expect(headers.get("X-Organization-ID")).toBe("org-1234");
  });

  it("injects CSRF token from cookie on POST requests", async () => {
    Object.defineProperty(document, "cookie", {
      writable: true,
      value: "csrftoken=mock-csrf-token-abc;",
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ created: true }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      })
    );

    const res = await api.post("/api/v1/test/", { name: "Sample" });
    expect(res).toEqual({ created: true });

    const callArgs = fetchSpy.mock.calls[0];
    const options = callArgs[1] as RequestInit;
    const headers = options.headers as Headers;
    expect(headers.get("X-CSRFToken")).toBe("mock-csrf-token-abc");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("sends PUT requests with CSRF token and serialized JSON body", async () => {
    Object.defineProperty(document, "cookie", {
      writable: true,
      value: "csrftoken=put-csrf-token;",
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ updated: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const res = await api.put("/api/v1/test/1/", { name: "Updated" });
    expect(res).toEqual({ updated: true });

    const options = fetchSpy.mock.calls[0][1] as RequestInit;
    expect(options.method).toBe("PUT");
    expect(options.body).toBe(JSON.stringify({ name: "Updated" }));
    expect((options.headers as Headers).get("X-CSRFToken")).toBe("put-csrf-token");
  });

  it("throws typed ApiError on 4xx/5xx responses", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ detail: "Insufficient stock available" }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          }
        )
      )
    );

    await expect(api.get("/api/v1/test/")).rejects.toThrow(ApiError);

    const caught = await api.get("/api/v1/test/").catch((err: unknown) => err);
    expect(caught).toBeInstanceOf(ApiError);
    const apiErr = caught as ApiError;
    expect(apiErr.status).toBe(400);
    expect(apiErr.message).toBe("Insufficient stock available");
  });

  it("handles 204 No Content gracefully", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 204 })
    );

    const res = await api.delete("/api/v1/test/item-1/");
    expect(res).toEqual({});
  });

  describe("buildQueryString", () => {
    it("returns empty string when params undefined or empty", () => {
      expect(buildQueryString()).toBe("");
      expect(buildQueryString({})).toBe("");
    });

    it("formats query parameters correctly, skipping null/undefined/empty string", () => {
      const qs = buildQueryString({
        limit: 50,
        offset: 0,
        status: "active",
        empty: "",
        nullVal: null,
        undefVal: undefined,
        boolVal: true,
      });
      expect(qs).toBe("?limit=50&offset=0&status=active&boolVal=true");
    });
  });

  describe("ApiError extraction", () => {
    it("extracts error property if present", () => {
      const err = new ApiError(400, { error: "Ledger out of balance" });
      expect(err.message).toBe("Ledger out of balance");
    });

    it("extracts field errors from serializer error objects", () => {
      const err = new ApiError(400, { code: ["This code is already taken."] });
      expect(err.message).toBe("code: This code is already taken.");
      expect(err.fieldErrors).toEqual({ code: "This code is already taken." });
    });

    it("extracts code and structured details from standard Abren One error envelopes", () => {
      const err = new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [
          { field: "code", message: "This field is required.", code: "required" },
          { field: "name", message: "Ensure this field has no more than 50 characters.", code: "max_length" },
        ],
      });
      expect(err.code).toBe("validation_error");
      expect(err.message).toBe("Validation failed.");
      expect(err.details).toHaveLength(2);
      expect(err.fieldErrors).toEqual({
        code: "This field is required.",
        name: "Ensure this field has no more than 50 characters.",
      });
    });
  });

  describe("parseApiError", () => {
    it("extracts message and fieldErrors from ApiError", () => {
      const apiErr = new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [
          { field: "code", message: "Duplicate code.", code: "unique" },
          { field: "non_field_errors", message: "Already exists.", code: "invalid" },
        ],
      });
      expect(parseApiError(apiErr, "Fallback")).toEqual({
        message: "Validation failed.",
        fieldErrors: {
          code: "Duplicate code.",
          non_field_errors: "Already exists.",
        },
      });
    });

    it("extracts legacy data detail and plain Error fallback", () => {
      expect(
        parseApiError({ data: { detail: "Invalid credentials" } }, "Fallback")
      ).toEqual({
        message: "Invalid credentials",
        fieldErrors: {},
      });

      expect(parseApiError(new Error("Network error"), "Fallback")).toEqual({
        message: "Network error",
        fieldErrors: {},
      });

      expect(parseApiError(null, "Fallback message")).toEqual({
        message: "Fallback message",
        fieldErrors: {},
      });
    });
  });
});
