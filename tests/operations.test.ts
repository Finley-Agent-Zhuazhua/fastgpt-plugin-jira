import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeJiraSiteUrl } from "../src/client";
import { createIssue, listProjects, listSprints, searchIssues, updateIssue } from "../src/operations";
import { updateIssueInputSchema } from "../src/schemas";

const auth = {
  siteUrl: "https://example.atlassian.net/wiki/ignored",
  email: "agent@example.com",
  apiToken: "unit-api-token",
};

const issueBody = {
  id: "10001",
  key: "ENG-7",
  self: "https://example.atlassian.net/rest/api/3/issue/10001",
  fields: {
    summary: "Ship Jira plugin",
    status: { name: "In Progress" },
    issuetype: { name: "Task" },
    project: { key: "ENG" },
    assignee: { displayName: "AI Maintainer" },
    updated: "2026-07-09T10:00:00.000+0000",
  },
};

describe("Jira operations", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("searches issues on an allowlisted Jira Cloud host", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ total: 1, issues: [issueBody] }));
    vi.stubGlobal("fetch", fetchMock);

    const output = await searchIssues({
      jql: "project = ENG ORDER BY updated DESC",
      maxResults: 5,
      ...auth,
    });

    expect(output).toMatchObject({ success: true, total: 1, returnedCount: 1 });
    expect(output.issues[0]).toMatchObject({ key: "ENG-7", summary: "Ship Jira plugin", status: "In Progress" });

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.origin).toBe("https://example.atlassian.net");
    expect(url.pathname).toBe("/rest/api/3/search");
    expect(url.searchParams.get("jql")).toBe("project = ENG ORDER BY updated DESC");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("fields")).toBe("summary,status,issuetype,project,assignee,updated");

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const expectedAuth = `Basic ${Buffer.from(`${auth.email}:${auth.apiToken}`).toString("base64")}`;
    expect((request.headers as Record<string, string>).authorization).toBe(expectedAuth);
  });

  it("rejects non-Jira endpoint overrides", () => {
    expect(() => normalizeJiraSiteUrl("https://evil.example.com")).toThrow(/atlassian\.net/);
    expect(() => normalizeJiraSiteUrl("http://example.atlassian.net")).toThrow(/HTTPS/);
    expect(normalizeJiraSiteUrl("example.atlassian.net/path")).toBe("https://example.atlassian.net");
  });

  it("creates issues with Jira fields and ADF descriptions", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(issueBody));
    vi.stubGlobal("fetch", fetchMock);

    const output = await createIssue({
      projectKey: "ENG",
      issueTypeName: "Task",
      summary: "Ship Jira plugin",
      description: "First paragraph\n\nSecond paragraph",
      additionalFieldsJson: '{"labels":["fastgpt"]}',
      ...auth,
    });

    expect(output.issue.key).toBe("ENG-7");
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/rest/api/3/issue");
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(request.method).toBe("POST");
    const body = JSON.parse(String(request.body)) as { fields: Record<string, unknown> };
    expect(body.fields.project).toEqual({ key: "ENG" });
    expect(body.fields.issuetype).toEqual({ name: "Task" });
    expect(body.fields.labels).toEqual(["fastgpt"]);
    expect(body.fields.description).toMatchObject({ type: "doc", version: 1 });
  });

  it("updates issues and requires at least one update field", async () => {
    expect(() => updateIssueInputSchema.parse({ issueIdOrKey: "ENG-7" })).toThrow(/at least one/);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ ...issueBody, fields: { ...issueBody.fields, summary: "Updated summary" } }));
    vi.stubGlobal("fetch", fetchMock);

    const output = await updateIssue({
      issueIdOrKey: "ENG-7",
      summary: "Updated summary",
      assigneeAccountId: "abc-123",
      ...auth,
    });

    expect(output.issue.summary).toBe("Updated summary");
    const updateUrl = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(updateUrl.pathname).toBe("/rest/api/3/issue/ENG-7");
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(request.method).toBe("PUT");
    const body = JSON.parse(String(request.body)) as { fields: Record<string, unknown> };
    expect(body.fields.summary).toBe("Updated summary");
    expect(body.fields.assignee).toEqual({ accountId: "abc-123" });
  });

  it("lists projects and sprints", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ values: [{ id: "10000", key: "ENG", name: "Engineering", projectTypeKey: "software" }] }))
      .mockResolvedValueOnce(jsonResponse({ values: [{ id: 12, name: "Sprint 12", state: "active", originBoardId: 99 }] }));
    vi.stubGlobal("fetch", fetchMock);

    const projects = await listProjects({ query: "eng", maxResults: 10, ...auth });
    const sprints = await listSprints({ boardId: 99, state: "active", maxResults: 10, ...auth });

    expect(projects.projects[0]).toMatchObject({ key: "ENG", name: "Engineering", projectTypeKey: "software" });
    expect(sprints.sprints[0]).toMatchObject({ id: 12, name: "Sprint 12", state: "active", originBoardId: 99 });
    expect(new URL(String(fetchMock.mock.calls[0]?.[0])).pathname).toBe("/rest/api/3/project/search");
    const sprintUrl = new URL(String(fetchMock.mock.calls[1]?.[0]));
    expect(sprintUrl.pathname).toBe("/rest/agile/1.0/board/99/sprint");
    expect(sprintUrl.searchParams.get("state")).toBe("active");
  });

  it("surfaces Jira API errors without leaking request URLs", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("bad token", { status: 401, statusText: "Unauthorized" })));

    await expect(searchIssues({ jql: "project = ENG", ...auth })).rejects.toThrow("Jira request failed (401 Unauthorized): bad token");
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
