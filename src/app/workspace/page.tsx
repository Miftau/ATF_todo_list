import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import {
  getSharedLists,
  getUserPreferences,
  listUserTaskLists,
  listUserTasks,
  seedDemoWorkspace,
} from "@/lib/db/repository";
import { isDatabaseConfigured } from "@/lib/db";
import { isNeonAuthConfigured } from "@/lib/auth/server";
import { getGroqModel, isGroqConfigured } from "@/lib/ai/groq";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in");
  }

  if (user.isDemo) {
    await seedDemoWorkspace(user.id, false);
  }

  const [tasks, lists, preferences, sharedLists] = await Promise.all([
    listUserTasks(user.id),
    listUserTaskLists(user.id),
    getUserPreferences(user.id),
    user.isDemo ? [] : getSharedLists(user.email),
  ]);

  return (
    <WorkspaceShell
      user={user}
      initialTasks={tasks}
      initialLists={lists}
      sharedLists={sharedLists}
      initialPreferences={preferences}
      capabilities={{
        databaseConfigured: isDatabaseConfigured(),
        neonAuthConfigured: isNeonAuthConfigured(),
        groqConfigured: isGroqConfigured(),
        groqModel: getGroqModel(),
      }}
    />
  );
}
