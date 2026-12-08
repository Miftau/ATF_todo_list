import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { isNeonAuthConfigured } from "@/lib/auth/server";
import { isDatabaseConfigured } from "@/lib/db";
import { AuthCard } from "@/components/auth/auth-card";

export const dynamic = "force-dynamic";

export default async function SignUpPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/workspace");
  }

  return (
    <AuthCard
      initialMode="sign-up"
      neonAuthConfigured={isNeonAuthConfigured()}
      databaseConfigured={isDatabaseConfigured()}
    />
  );
}
