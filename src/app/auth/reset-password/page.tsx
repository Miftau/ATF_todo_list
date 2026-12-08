import { isNeonAuthConfigured } from "@/lib/auth/server";
import { isDatabaseConfigured } from "@/lib/db";
import { AuthCard } from "@/components/auth/auth-card";

export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  return (
    <AuthCard
      initialMode="forgot-password"
      neonAuthConfigured={isNeonAuthConfigured()}
      databaseConfigured={isDatabaseConfigured()}
    />
  );
}
