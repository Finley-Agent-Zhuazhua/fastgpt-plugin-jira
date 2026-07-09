import { createToolHandler, defineToolSet } from "@fastgpt-plugin/sdk-factory";
import { createIssue, getIssue, listProjects, listSprints, searchIssues, updateIssue } from "./src/operations";
import {
  createIssueInputSchema,
  getIssueInputSchema,
  issueActionOutputSchema,
  issueListOutputSchema,
  jiraSecretSchema,
  listProjectsInputSchema,
  listSprintsInputSchema,
  projectListOutputSchema,
  searchIssuesInputSchema,
  sprintListOutputSchema,
  updateIssueInputSchema,
  type JiraSecrets,
} from "./src/schemas";

function getSecrets(secrets: JiraSecrets | undefined): JiraSecrets {
  if (!secrets?.siteUrl?.trim()) {
    throw new Error("Jira siteUrl secret is required");
  }
  if (!secrets?.email?.trim()) {
    throw new Error("Jira email secret is required");
  }
  if (!secrets?.apiToken?.trim()) {
    throw new Error("Jira apiToken secret is required");
  }
  return {
    siteUrl: secrets.siteUrl,
    email: secrets.email,
    apiToken: secrets.apiToken,
  };
}

const searchIssuesHandler = createToolHandler({
  inputSchema: searchIssuesInputSchema,
  outputSchema: issueListOutputSchema,
  secretSchema: jiraSecretSchema,
  handler: async (input, ctx) => searchIssues({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const getIssueHandler = createToolHandler({
  inputSchema: getIssueInputSchema,
  outputSchema: issueActionOutputSchema,
  secretSchema: jiraSecretSchema,
  handler: async (input, ctx) => getIssue({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const createIssueHandler = createToolHandler({
  inputSchema: createIssueInputSchema,
  outputSchema: issueActionOutputSchema,
  secretSchema: jiraSecretSchema,
  handler: async (input, ctx) => createIssue({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const updateIssueHandler = createToolHandler({
  inputSchema: updateIssueInputSchema,
  outputSchema: issueActionOutputSchema,
  secretSchema: jiraSecretSchema,
  handler: async (input, ctx) => updateIssue({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const listProjectsHandler = createToolHandler({
  inputSchema: listProjectsInputSchema,
  outputSchema: projectListOutputSchema,
  secretSchema: jiraSecretSchema,
  handler: async (input, ctx) => listProjects({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const listSprintsHandler = createToolHandler({
  inputSchema: listSprintsInputSchema,
  outputSchema: sprintListOutputSchema,
  secretSchema: jiraSecretSchema,
  handler: async (input, ctx) => listSprints({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const toolSet = defineToolSet({
  manifest: {
    pluginId: "jira",
    name: {
      en: "Jira",
      "zh-CN": "Jira 工单",
    },
    description: {
      en: "Search, create, and update Jira Cloud issues, projects, and sprints.",
      "zh-CN": "搜索、创建和更新 Jira Cloud 工单、项目和冲刺。",
    },
    version: "0.1.0",
    versionDescription: {
      en: "Initial version with issue search/read/create/update plus project and sprint listing.",
      "zh-CN": "初始版本，支持工单搜索/读取/创建/更新，以及项目和冲刺列表。",
    },
    toolDescription:
      "Jira Cloud toolset for issue, project, and sprint workflows. Uses Jira Cloud REST APIs at the configured HTTPS *.atlassian.net site and rejects arbitrary endpoint overrides. Requires Atlassian email plus API token secrets.",
    tutorialUrl: "https://developer.atlassian.com/cloud/jira/platform/rest/v3/intro/",
    tags: ["tools", "productivity"],
    permission: [],
  },
  secretSchema: jiraSecretSchema,
  children: [
    {
      id: "searchIssues",
      name: {
        en: "Search Issues",
        "zh-CN": "搜索工单",
      },
      description: {
        en: "Search Jira issues with JQL and return compact issue summaries.",
        "zh-CN": "使用 JQL 搜索 Jira 工单，并返回简洁摘要。",
      },
      toolDescription: "Run a Jira JQL issue search and return normalized issue summaries.",
      handler: searchIssuesHandler,
    },
    {
      id: "getIssue",
      name: {
        en: "Get Issue",
        "zh-CN": "读取工单",
      },
      description: {
        en: "Read a Jira issue by key or ID.",
        "zh-CN": "按 key 或 ID 读取 Jira 工单。",
      },
      toolDescription: "Fetch a Jira issue by key or ID with optional field projection.",
      handler: getIssueHandler,
    },
    {
      id: "createIssue",
      name: {
        en: "Create Issue",
        "zh-CN": "创建工单",
      },
      description: {
        en: "Create a Jira issue in a project.",
        "zh-CN": "在 Jira 项目中创建工单。",
      },
      toolDescription: "Create a Jira issue with project key, issue type, summary, optional description, and optional custom fields JSON.",
      handler: createIssueHandler,
    },
    {
      id: "updateIssue",
      name: {
        en: "Update Issue",
        "zh-CN": "更新工单",
      },
      description: {
        en: "Update Jira issue fields and optionally apply a workflow transition.",
        "zh-CN": "更新 Jira 工单字段，并可选执行工作流流转。",
      },
      toolDescription: "Update Jira issue fields, custom fields, assignee, issue type, and/or transition the issue.",
      handler: updateIssueHandler,
    },
    {
      id: "listProjects",
      name: {
        en: "List Projects",
        "zh-CN": "列出项目",
      },
      description: {
        en: "List Jira projects visible to the authenticated account.",
        "zh-CN": "列出当前账号可见的 Jira 项目。",
      },
      toolDescription: "List Jira projects with optional project key/name query.",
      handler: listProjectsHandler,
    },
    {
      id: "listSprints",
      name: {
        en: "List Sprints",
        "zh-CN": "列出冲刺",
      },
      description: {
        en: "List sprints for a Jira board.",
        "zh-CN": "列出 Jira 看板中的冲刺。",
      },
      toolDescription: "List Jira Agile sprints for a board, filtered by active, future, closed, or all states.",
      handler: listSprintsHandler,
    },
  ],
});

export default toolSet;
