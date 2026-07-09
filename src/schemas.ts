import type { InputSchemaMetaType, OutputSchemaMetaType, SecretSchemaMetaType } from "@fastgpt-plugin/sdk-factory";
import z from "zod";

const idSchema = z.string().min(1).max(256);
const optionalTextSchema = z.string().max(32_768).optional().nullable();
const fieldsJsonSchema = z.string().max(65_536).optional().nullable().meta({
  title: "Additional fields JSON",
  description: "Optional JSON object merged into Jira fields for custom fields. Do not include credentials or endpoint override data.",
  toolDescription: "Optional JSON object for custom Jira fields.",
} satisfies InputSchemaMetaType);

export const jiraSecretSchema = z.object({
  siteUrl: z.string().min(1).max(512).meta({
    title: "Jira Cloud site URL",
    description: "HTTPS Jira Cloud site URL, for example https://example.atlassian.net. Only *.atlassian.net hosts are accepted.",
    isSecret: false,
  } satisfies SecretSchemaMetaType),
  email: z.string().email().meta({
    title: "Atlassian account email",
    description: "Email address for Jira Cloud basic authentication.",
    isSecret: false,
  } satisfies SecretSchemaMetaType),
  apiToken: z.string().min(1).meta({
    title: "Atlassian API token",
    description: "Jira Cloud API token. Store it as a secret.",
    isSecret: true,
  } satisfies SecretSchemaMetaType),
});

export const searchIssuesInputSchema = z.object({
  jql: z.string().min(1).max(16_384).meta({
    title: "JQL",
    description: "Jira Query Language expression, for example project = ENG ORDER BY updated DESC.",
    toolDescription: "JQL search expression.",
  } satisfies InputSchemaMetaType),
  maxResults: z.number().int().min(1).max(100).optional().nullable().meta({
    title: "Max results",
    description: "Maximum issues to return. Defaults to 25.",
    toolDescription: "Maximum issue count, 1-100.",
  } satisfies InputSchemaMetaType),
  fields: z.array(z.string().min(1).max(128)).max(50).optional().nullable().meta({
    title: "Fields",
    description: "Optional Jira field names/IDs to request. Defaults to a compact issue summary field set.",
    toolDescription: "Optional Jira fields to include.",
  } satisfies InputSchemaMetaType),
});

export const getIssueInputSchema = z.object({
  issueIdOrKey: idSchema.meta({
    title: "Issue ID or key",
    description: "Jira issue key or numeric issue ID.",
    toolDescription: "Issue key or ID.",
  } satisfies InputSchemaMetaType),
  fields: z.array(z.string().min(1).max(128)).max(50).optional().nullable().meta({
    title: "Fields",
    description: "Optional Jira field names/IDs to request.",
    toolDescription: "Optional Jira fields to include.",
  } satisfies InputSchemaMetaType),
});

export const createIssueInputSchema = z.object({
  projectKey: z.string().min(1).max(64).meta({
    title: "Project key",
    description: "Jira project key where the issue will be created.",
    toolDescription: "Destination Jira project key.",
  } satisfies InputSchemaMetaType),
  issueTypeName: z.string().min(1).max(128).meta({
    title: "Issue type",
    description: "Jira issue type name, for example Task, Bug, or Story.",
    toolDescription: "Issue type name.",
  } satisfies InputSchemaMetaType),
  summary: z.string().min(1).max(255).meta({
    title: "Summary",
    description: "Issue summary/title.",
    toolDescription: "Issue summary/title.",
  } satisfies InputSchemaMetaType),
  description: optionalTextSchema.meta({
    title: "Description",
    description: "Optional plain-text description. It is converted to Jira Atlassian Document Format.",
    toolDescription: "Optional plain-text description.",
  } satisfies InputSchemaMetaType),
  additionalFieldsJson: fieldsJsonSchema,
});

export const updateIssueInputSchema = z.object({
  issueIdOrKey: idSchema.meta({
    title: "Issue ID or key",
    description: "Jira issue key or numeric issue ID to update.",
    toolDescription: "Issue key or ID.",
  } satisfies InputSchemaMetaType),
  summary: z.string().min(1).max(255).optional().nullable().meta({
    title: "Summary",
    description: "New issue summary/title.",
    toolDescription: "New issue summary/title.",
  } satisfies InputSchemaMetaType),
  description: optionalTextSchema.meta({
    title: "Description",
    description: "New plain-text issue description, converted to Jira Atlassian Document Format.",
    toolDescription: "New plain-text description.",
  } satisfies InputSchemaMetaType),
  issueTypeName: z.string().min(1).max(128).optional().nullable().meta({
    title: "Issue type",
    description: "Optional new issue type name.",
    toolDescription: "Optional new issue type name.",
  } satisfies InputSchemaMetaType),
  assigneeAccountId: z.string().min(1).max(256).optional().nullable().meta({
    title: "Assignee account ID",
    description: "Optional Jira account ID to assign the issue to.",
    toolDescription: "Optional assignee account ID.",
  } satisfies InputSchemaMetaType),
  transitionId: z.string().min(1).max(64).optional().nullable().meta({
    title: "Transition ID",
    description: "Optional Jira workflow transition ID to apply after field updates.",
    toolDescription: "Optional workflow transition ID.",
  } satisfies InputSchemaMetaType),
  fieldsJson: fieldsJsonSchema,
}).superRefine((input, ctx) => {
  const hasUpdate = [input.summary, input.description, input.issueTypeName, input.assigneeAccountId, input.transitionId, input.fieldsJson]
    .some((value) => value !== undefined && value !== null && value !== "");
  if (!hasUpdate) {
    ctx.addIssue({ code: "custom", message: "Provide at least one field or transition to update." });
  }
});

export const listProjectsInputSchema = z.object({
  query: z.string().min(1).max(256).optional().nullable().meta({
    title: "Query",
    description: "Optional project key/name query.",
    toolDescription: "Optional project search query.",
  } satisfies InputSchemaMetaType),
  maxResults: z.number().int().min(1).max(100).optional().nullable().meta({
    title: "Max results",
    description: "Maximum projects to return. Defaults to 25.",
    toolDescription: "Maximum project count, 1-100.",
  } satisfies InputSchemaMetaType),
});

export const listSprintsInputSchema = z.object({
  boardId: z.number().int().positive().meta({
    title: "Board ID",
    description: "Jira board ID whose sprints should be listed.",
    toolDescription: "Jira board ID.",
  } satisfies InputSchemaMetaType),
  state: z.enum(["active", "future", "closed", "all"]).optional().nullable().meta({
    title: "State",
    description: "Sprint state filter. Defaults to active.",
    toolDescription: "Sprint state: active, future, closed, or all.",
  } satisfies InputSchemaMetaType),
  maxResults: z.number().int().min(1).max(100).optional().nullable().meta({
    title: "Max results",
    description: "Maximum sprints to return. Defaults to 25.",
    toolDescription: "Maximum sprint count, 1-100.",
  } satisfies InputSchemaMetaType),
});

export const issueOutputSchema = z.object({
  id: z.string().optional().meta({ title: "Issue ID" } satisfies OutputSchemaMetaType),
  key: z.string().meta({ title: "Issue key" } satisfies OutputSchemaMetaType),
  self: z.string().optional().meta({ title: "API URL" } satisfies OutputSchemaMetaType),
  url: z.string().optional().meta({ title: "Web URL" } satisfies OutputSchemaMetaType),
  summary: z.string().optional().meta({ title: "Summary" } satisfies OutputSchemaMetaType),
  status: z.string().optional().meta({ title: "Status" } satisfies OutputSchemaMetaType),
  issueType: z.string().optional().meta({ title: "Issue type" } satisfies OutputSchemaMetaType),
  projectKey: z.string().optional().meta({ title: "Project key" } satisfies OutputSchemaMetaType),
  assigneeName: z.string().optional().meta({ title: "Assignee" } satisfies OutputSchemaMetaType),
  updated: z.string().optional().meta({ title: "Updated" } satisfies OutputSchemaMetaType),
});

export const issueListOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  total: z.number().int().nonnegative().optional().meta({ title: "Total" } satisfies OutputSchemaMetaType),
  returnedCount: z.number().int().nonnegative().meta({ title: "Returned count" } satisfies OutputSchemaMetaType),
  issues: z.array(issueOutputSchema).meta({ title: "Issues" } satisfies OutputSchemaMetaType),
});

export const issueActionOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  issue: issueOutputSchema,
});

export const projectOutputSchema = z.object({
  id: z.string().optional().meta({ title: "Project ID" } satisfies OutputSchemaMetaType),
  key: z.string().meta({ title: "Project key" } satisfies OutputSchemaMetaType),
  name: z.string().meta({ title: "Name" } satisfies OutputSchemaMetaType),
  projectTypeKey: z.string().optional().meta({ title: "Project type" } satisfies OutputSchemaMetaType),
  url: z.string().optional().meta({ title: "Web URL" } satisfies OutputSchemaMetaType),
});

export const projectListOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  returnedCount: z.number().int().nonnegative().meta({ title: "Returned count" } satisfies OutputSchemaMetaType),
  projects: z.array(projectOutputSchema).meta({ title: "Projects" } satisfies OutputSchemaMetaType),
});

export const sprintOutputSchema = z.object({
  id: z.number().int().optional().meta({ title: "Sprint ID" } satisfies OutputSchemaMetaType),
  name: z.string().meta({ title: "Name" } satisfies OutputSchemaMetaType),
  state: z.string().optional().meta({ title: "State" } satisfies OutputSchemaMetaType),
  startDate: z.string().optional().meta({ title: "Start date" } satisfies OutputSchemaMetaType),
  endDate: z.string().optional().meta({ title: "End date" } satisfies OutputSchemaMetaType),
  completeDate: z.string().optional().meta({ title: "Complete date" } satisfies OutputSchemaMetaType),
  originBoardId: z.number().int().optional().meta({ title: "Origin board ID" } satisfies OutputSchemaMetaType),
});

export const sprintListOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  returnedCount: z.number().int().nonnegative().meta({ title: "Returned count" } satisfies OutputSchemaMetaType),
  sprints: z.array(sprintOutputSchema).meta({ title: "Sprints" } satisfies OutputSchemaMetaType),
});

export type JiraSecrets = z.output<typeof jiraSecretSchema>;
export type SearchIssuesInput = z.output<typeof searchIssuesInputSchema>;
export type GetIssueInput = z.output<typeof getIssueInputSchema>;
export type CreateIssueInput = z.output<typeof createIssueInputSchema>;
export type UpdateIssueInput = z.output<typeof updateIssueInputSchema>;
export type ListProjectsInput = z.output<typeof listProjectsInputSchema>;
export type ListSprintsInput = z.output<typeof listSprintsInputSchema>;
export type IssueOutput = z.output<typeof issueOutputSchema>;
export type IssueListOutput = z.output<typeof issueListOutputSchema>;
export type IssueActionOutput = z.output<typeof issueActionOutputSchema>;
export type ProjectOutput = z.output<typeof projectOutputSchema>;
export type ProjectListOutput = z.output<typeof projectListOutputSchema>;
export type SprintOutput = z.output<typeof sprintOutputSchema>;
export type SprintListOutput = z.output<typeof sprintListOutputSchema>;
