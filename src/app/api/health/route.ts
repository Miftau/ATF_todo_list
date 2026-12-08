import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db";
import { isNeonAuthConfigured } from "@/lib/auth/server";
import { getGroqModel, isGroqConfigured } from "@/lib/ai/groq";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    capabilities: {
      databaseConfigured: isDatabaseConfigured(),
      neonAuthConfigured: isNeonAuthConfigured(),
      groqConfigured: isGroqConfigured(),
      groqModel: getGroqModel(),
    },
  });
}
