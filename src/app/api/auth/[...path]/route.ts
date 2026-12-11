import { NextResponse } from "next/server";
import { getAuth, isNeonAuthConfigured } from "@/lib/auth/server";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function unconfiguredResponse() {
  return NextResponse.json(
    {
      message:
        "NEON_AUTH_BASE_URL is not configured yet. Add your Neon Auth URL in .env.local for live registration/login, or click 'Try Interactive Demo' to explore immediately.",
      code: "NEON_AUTH_NOT_CONFIGURED",
    },
    { status: 503 }
  );
}

export async function GET(req: Request, ctx: RouteContext) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getAuth().handler().GET(req, ctx);
}

export async function POST(req: Request, ctx: RouteContext) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getAuth().handler().POST(req, ctx);
}

export async function PUT(req: Request, ctx: RouteContext) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getAuth().handler().PUT(req, ctx);
}

export async function DELETE(req: Request, ctx: RouteContext) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getAuth().handler().DELETE(req, ctx);
}

export async function PATCH(req: Request, ctx: RouteContext) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getAuth().handler().PATCH(req, ctx);
}
