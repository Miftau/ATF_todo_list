import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { deleteTaskList } from "@/lib/db/repository";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(_request: Request, ctx: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  await deleteTaskList(user.id, id);
  return NextResponse.json({ ok: true });
}
