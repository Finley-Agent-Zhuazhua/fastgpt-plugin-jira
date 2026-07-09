export const JIRA_ALLOWED_HOST_SUFFIX = ".atlassian.net";

export interface JiraAuth {
  siteUrl: string;
  email: string;
  apiToken: string;
}

type QueryPrimitive = string | number | boolean | null | undefined;
type QueryValue = QueryPrimitive | QueryPrimitive[];

interface JiraRequestOptions {
  method?: "GET" | "POST" | "PUT";
  query?: Record<string, QueryValue>;
  body?: Record<string, unknown>;
}

export async function jiraRequest(pathname: string, auth: JiraAuth, options: JiraRequestOptions = {}): Promise<unknown> {
  const baseUrl = normalizeJiraSiteUrl(auth.siteUrl);
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const url = new URL(normalizedPath, baseUrl);
  appendParams(url.searchParams, options.query);

  const init: RequestInit = {
    method: options.method ?? "GET",
    headers: {
      accept: "application/json",
      authorization: buildBasicAuth(auth.email, auth.apiToken),
      ...(options.body ? { "content-type": "application/json" } : {}),
    },
  };

  if (options.body) {
    init.body = JSON.stringify(options.body);
  }

  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Jira request failed (${response.status} ${response.statusText}): ${await readErrorBody(response)}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json() as Promise<unknown>;
}

export function normalizeJiraSiteUrl(value: string): string {
  const raw = value.trim();
  if (!raw) {
    throw new Error("Jira site URL is required");
  }
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  const url = new URL(withScheme);
  if (url.protocol !== "https:") {
    throw new Error("Jira site URL must use HTTPS");
  }
  const host = url.hostname.toLowerCase();
  if (!host.endsWith(JIRA_ALLOWED_HOST_SUFFIX) || host === JIRA_ALLOWED_HOST_SUFFIX.slice(1)) {
    throw new Error("Jira site URL must be a Jira Cloud *.atlassian.net host");
  }
  return url.origin;
}

function buildBasicAuth(email: string, apiToken: string): string {
  return `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;
}

function appendParams(searchParams: URLSearchParams, params: Record<string, QueryValue> | undefined): void {
  if (!params) return;
  for (const [key, value] of Object.entries(params)) {
    const normalized = normalizeQueryValue(value);
    if (normalized === undefined) continue;
    searchParams.set(key, normalized);
  }
}

function normalizeQueryValue(value: QueryValue): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) {
    const items = value
      .filter((item): item is string | number | boolean => item !== undefined && item !== null)
      .map((item) => String(item));
    return items.length > 0 ? items.join(",") : undefined;
  }
  return String(value);
}

async function readErrorBody(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 500);
  } catch {
    return "Unable to read response body";
  }
}
