import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getUserPreferences } from "@/lib/db/repository";
import { isDatabaseConfigured } from "@/lib/db";
import { isNeonAuthConfigured } from "@/lib/auth/server";
import { getGroqModel, isGroqConfigured } from "@/lib/ai/groq";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  const preferences = user ? await getUserPreferences(user.id) : null;

  return NextResponse.json({
    user,
    preferences,
    capabilities: {
      databaseConfigured: isDatabaseConfigured(),
      neonAuthConfigured: isNeonAuthConfigured(),
      groqConfigured: isGroqConfigured(),
      groqModel: getGroqModel(),
    },
  });
}
