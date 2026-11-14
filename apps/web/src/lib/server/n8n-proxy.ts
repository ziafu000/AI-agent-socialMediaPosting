import "server-only";

export type N8nEndpoint = keyof typeof n8nEndpointEnv;

const n8nEndpointEnv = {
  "create-customer": "N8N_CREATE_CUSTOMER_WEBHOOK_URL",
  "list-customers": "N8N_LIST_CUSTOMERS_WEBHOOK_URL",
  "get-customer-detail": "N8N_GET_CUSTOMER_DETAIL_WEBHOOK_URL",
  "save-brand-profile": "N8N_SAVE_BRAND_PROFILE_WEBHOOK_URL",
  "list-brand-profiles": "N8N_LIST_BRAND_PROFILES_WEBHOOK_URL",
  "update-brand-profile": "N8N_UPDATE_BRAND_PROFILE_WEBHOOK_URL",
  "create-post": "N8N_CREATE_POST_WEBHOOK_URL",
  "generate-content-ideas": "N8N_GENERATE_CONTENT_IDEAS_WEBHOOK_URL",
  "generate-caption": "N8N_GENERATE_CAPTION_WEBHOOK_URL",
  "rewrite-caption": "N8N_REWRITE_CAPTION_WEBHOOK_URL",
  "update-post": "N8N_UPDATE_POST_WEBHOOK_URL",
  "schedule-post": "N8N_SCHEDULE_POST_WEBHOOK_URL",
  "review-post": "N8N_REVIEW_POST_WEBHOOK_URL",
  "list-posts": "N8N_LIST_POSTS_WEBHOOK_URL",
  "list-workflow-logs": "N8N_LIST_WORKFLOW_LOGS_WEBHOOK_URL",
  "list-scheduled-posts": "N8N_LIST_SCHEDULED_POSTS_WEBHOOK_URL",
  "run-schedule-simulation": "N8N_RUN_SCHEDULE_SIMULATION_WEBHOOK_URL",
  "dashboard-summary": "N8N_DASHBOARD_SUMMARY_WEBHOOK_URL",
} as const;

export function isN8nEndpoint(endpoint: string): endpoint is N8nEndpoint {
  return endpoint in n8nEndpointEnv;
}

function getWebhookUrl(endpoint: N8nEndpoint) {
  const envName = n8nEndpointEnv[endpoint];

  return process.env[envName];
}

type N8nErrorResponse = {
  success?: boolean;
  message?: unknown;
  error?: unknown;
};

function toN8nErrorMessage(data: unknown, fallbackMessage: string) {
  if (!data || typeof data !== "object") {
    return fallbackMessage;
  }

  const errorData = data as N8nErrorResponse;
  const message =
    typeof errorData.message === "string" ? errorData.message : fallbackMessage;
  const error = typeof errorData.error === "string" ? errorData.error : "";

  return error ? `${message}: ${error}` : message;
}

export async function proxyToN8n(
  endpoint: N8nEndpoint,
  payload: unknown,
  userId: string,
) {
  const webhookUrl = getWebhookUrl(endpoint);
  const internalSecret = process.env.N8N_INTERNAL_API_SECRET;

  if (!webhookUrl) {
    return Response.json(
      { success: false, error: `Missing webhook URL for ${endpoint}` },
      { status: 500 },
    );
  }

  if (!internalSecret) {
    return Response.json(
      { success: false, error: "Missing N8N_INTERNAL_API_SECRET" },
      { status: 500 },
    );
  }

  const requestPayload = {
    ...(payload && typeof payload === "object" ? payload : {}),
    user_id: userId,
  };

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-Auth": internalSecret,
    },
    body: JSON.stringify(requestPayload),
  });

  const rawBody = await response.text();
  let data: unknown = null;

  try {
    data = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    return Response.json(
      { success: false, error: "n8n returned an invalid JSON response" },
      { status: 502 },
    );
  }

  if (!response.ok || (data as N8nErrorResponse | null)?.success === false) {
    return Response.json(
      {
        success: false,
        error: toN8nErrorMessage(data, `n8n ${endpoint} request failed`),
      },
      { status: response.ok ? 502 : response.status },
    );
  }

  return Response.json(data, { status: response.status });
}

