import { auth } from "@clerk/nextjs/server";
import { isN8nEndpoint, proxyToN8n } from "@/lib/server/n8n-proxy";

type RouteContext = {
  params: Promise<{
    endpoint: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return Response.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const { endpoint } = await context.params;

  if (!isN8nEndpoint(endpoint)) {
    return Response.json(
      { success: false, error: "Unknown n8n endpoint" },
      { status: 404 },
    );
  }

  let payload: unknown = {};

  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { success: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  return proxyToN8n(endpoint, payload, userId);
}
