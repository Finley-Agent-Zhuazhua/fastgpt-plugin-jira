import { jiraRequest, normalizeJiraSiteUrl, type JiraAuth } from "./client";
import type {
  CreateIssueInput,
  GetIssueInput,
  IssueActionOutput,
  IssueListOutput,
  IssueOutput,
  ListProjectsInput,
  ListSprintsInput,
  ProjectListOutput,
  ProjectOutput,
  SearchIssuesInput,
  SprintListOutput,
  SprintOutput,
  UpdateIssueInput,
} from "./schemas";

const DEFAULT_ISSUE_FIELDS = ["summary", "status", "issuetype", "project", "assignee", "updated"];

export async function searchIssues(input: SearchIssuesInput & JiraAuth): Promise<IssueListOutput> {
  const body = await jiraRequest("/rest/api/3/search", authFromInput(input), {
    query: {
      jql: input.jql,
      maxResults: input.maxResults ?? 25,
      fields: input.fields?.length ? input.fields : DEFAULT_ISSUE_FIELDS,
    },
  });
  return normalizeIssueList(body, input.siteUrl);
}

export async function getIssue(input: GetIssueInput & JiraAuth): Promise<IssueActionOutput> {
  const issue = await jiraRequest(`/rest/api/3/issue/${encodePathSegment(input.issueIdOrKey)}`, authFromInput(input), {
    query: {
      fields: input.fields?.length ? input.fields : DEFAULT_ISSUE_FIELDS,
    },
  });
  return {
    success: true,
    issue: normalizeIssue(issue, input.siteUrl),
  };
}

export async function createIssue(input: CreateIssueInput & JiraAuth): Promise<IssueActionOutput> {
  const fields: Record<string, unknown> = {
    project: { key: input.projectKey },
    issuetype: { name: input.issueTypeName },
    summary: input.summary,
    ...parseOptionalObject(input.additionalFieldsJson, "additionalFieldsJson"),
  };

  if (input.description) {
    fields.description = toAdfDocument(input.description);
  }

  const issue = await jiraRequest("/rest/api/3/issue", authFromInput(input), {
    method: "POST",
    body: { fields },
  });

  return {
    success: true,
    issue: normalizeIssue(issue, input.siteUrl),
  };
}

export async function updateIssue(input: UpdateIssueInput & JiraAuth): Promise<IssueActionOutput> {
  const auth = authFromInput(input);
  const fields: Record<string, unknown> = {
    ...parseOptionalObject(input.fieldsJson, "fieldsJson"),
  };

  if (input.summary) {
    fields.summary = input.summary;
  }
  if (input.description) {
    fields.description = toAdfDocument(input.description);
  }
  if (input.issueTypeName) {
    fields.issuetype = { name: input.issueTypeName };
  }
  if (input.assigneeAccountId) {
    fields.assignee = { accountId: input.assigneeAccountId };
  }

  if (Object.keys(fields).length > 0) {
    await jiraRequest(`/rest/api/3/issue/${encodePathSegment(input.issueIdOrKey)}`, auth, {
      method: "PUT",
      body: { fields },
    });
  }

  if (input.transitionId) {
    await jiraRequest(`/rest/api/3/issue/${encodePathSegment(input.issueIdOrKey)}/transitions`, auth, {
      method: "POST",
      body: { transition: { id: input.transitionId } },
    });
  }

  const issue = await jiraRequest(`/rest/api/3/issue/${encodePathSegment(input.issueIdOrKey)}`, auth, {
    query: {
      fields: DEFAULT_ISSUE_FIELDS,
    },
  });

  return {
    success: true,
    issue: normalizeIssue(issue, input.siteUrl),
  };
}

export async function listProjects(input: ListProjectsInput & JiraAuth): Promise<ProjectListOutput> {
  const body = await jiraRequest("/rest/api/3/project/search", authFromInput(input), {
    query: {
      query: input.query,
      maxResults: input.maxResults ?? 25,
    },
  });
  const projects = normalizeProjects(body, input.siteUrl).slice(0, input.maxResults ?? 25);
  return {
    success: true,
    returnedCount: projects.length,
    projects,
  };
}

export async function listSprints(input: ListSprintsInput & JiraAuth): Promise<SprintListOutput> {
  const body = await jiraRequest(`/rest/agile/1.0/board/${input.boardId}/sprint`, authFromInput(input), {
    query: {
      state: input.state && input.state !== "all" ? input.state : undefined,
      maxResults: input.maxResults ?? 25,
    },
  });
  const sprints = normalizeSprints(body).slice(0, input.maxResults ?? 25);
  return {
    success: true,
    returnedCount: sprints.length,
    sprints,
  };
}

function authFromInput(input: JiraAuth): JiraAuth {
  return {
    siteUrl: input.siteUrl,
    email: input.email,
    apiToken: input.apiToken,
  };
}

function normalizeIssueList(value: unknown, siteUrl: string): IssueListOutput {
  const row = asRecord(value);
  const issues = Array.isArray(row.issues) ? row.issues.map((item) => normalizeIssue(item, siteUrl)).filter((issue) => issue.key) : [];
  return {
    success: true,
    total: numberValue(row.total),
    returnedCount: issues.length,
    issues,
  };
}

function normalizeIssue(value: unknown, siteUrl: string): IssueOutput {
  const row = asRecord(value);
  const fields = asRecord(row.fields);
  const status = asRecord(fields.status);
  const issueType = asRecord(fields.issuetype);
  const project = asRecord(fields.project);
  const assignee = asRecord(fields.assignee);
  const key = stringValue(row.key) ?? "";
  return {
    id: stringValue(row.id),
    key,
    self: stringValue(row.self),
    url: key ? `${normalizeJiraSiteUrl(siteUrl)}/browse/${encodeURIComponent(key)}` : undefined,
    summary: stringValue(fields.summary),
    status: stringValue(status.name),
    issueType: stringValue(issueType.name),
    projectKey: stringValue(project.key),
    assigneeName: stringValue(assignee.displayName) ?? stringValue(assignee.emailAddress),
    updated: stringValue(fields.updated),
  };
}

function normalizeProjects(value: unknown, siteUrl: string): ProjectOutput[] {
  const row = asRecord(value);
  const values = Array.isArray(row.values) ? row.values : Array.isArray(value) ? value : [];
  return values.map((item) => normalizeProject(item, siteUrl)).filter((project) => project.key && project.name);
}

function normalizeProject(value: unknown, siteUrl: string): ProjectOutput {
  const row = asRecord(value);
  const key = stringValue(row.key) ?? "";
  return {
    id: stringValue(row.id),
    key,
    name: stringValue(row.name) ?? "",
    projectTypeKey: stringValue(row.projectTypeKey),
    url: key ? `${normalizeJiraSiteUrl(siteUrl)}/jira/software/projects/${encodeURIComponent(key)}` : undefined,
  };
}

function normalizeSprints(value: unknown): SprintOutput[] {
  const row = asRecord(value);
  const values = Array.isArray(row.values) ? row.values : Array.isArray(value) ? value : [];
  return values.map(normalizeSprint).filter((sprint) => sprint.name);
}

function normalizeSprint(value: unknown): SprintOutput {
  const row = asRecord(value);
  return {
    id: numberValue(row.id),
    name: stringValue(row.name) ?? "",
    state: stringValue(row.state),
    startDate: stringValue(row.startDate),
    endDate: stringValue(row.endDate),
    completeDate: stringValue(row.completeDate),
    originBoardId: numberValue(row.originBoardId),
  };
}

export function parseOptionalObject(value: string | null | undefined, label: string): Record<string, unknown> {
  if (value === undefined || value === null || value.trim() === "") return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON object`);
  }
  return parsed as Record<string, unknown>;
}

export function toAdfDocument(text: string): Record<string, unknown> {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => ({
      type: "paragraph",
      content: [{ type: "text", text: paragraph }],
    }));

  return {
    type: "doc",
    version: 1,
    content: paragraphs.length > 0 ? paragraphs : [{ type: "paragraph", content: [] }],
  };
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
