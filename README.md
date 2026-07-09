# Jira FastGPT Plugin

A FastGPT community toolset for Jira Cloud issue and project workflows.

## Tools

- `searchIssues` — search Jira issues with JQL.
- `getIssue` — read one issue by key or ID.
- `createIssue` — create an issue with project key, issue type, summary, description, and optional custom fields JSON.
- `updateIssue` — update issue fields and optionally transition an issue.
- `listProjects` — list Jira projects visible to the authenticated account.
- `listSprints` — list sprints for a Jira board through the Agile API.

## Secrets

- `siteUrl` — your Jira Cloud site URL, for example `https://example.atlassian.net`.
- `email` — Atlassian account email.
- `apiToken` — Atlassian API token.

The plugin validates that `siteUrl` is HTTPS and belongs to `*.atlassian.net`; arbitrary endpoint overrides are not accepted.

## Development

```bash
pnpm install --ignore-workspace
pnpm run type-check
pnpm test
pnpm build
pnpm check
pnpm run pack
```

Remote dev debugging is intentionally not run in CI/automation because it requires a live FastGPT connection key and real Jira Cloud credentials.
