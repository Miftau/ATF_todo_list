import { isOverdue } from "@/lib/utils";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getSharedItems, getSharedLists } from "@/lib/db/repository";

export default async function SharedListPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/auth/sign-in");
  if (user.isDemo) notFound();
  const { id } = await params;
  const list = (await getSharedLists(user.email)).find(list => list.id === id);
  if (!list) notFound();
  const items = await getSharedItems(user.email, id);
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-6">
      <Link href="/workspace" className="underline">Back to workspace</Link>
      <h1 className="font-editorial text-3xl">{list.name}</h1>
      <p>Shared with you · View only · {items.filter(item => !item.completed).length} open</p>
      <ul className="space-y-2">{items.map(item => (
        <li key={item.id} className="paper p-3">
          <span className="sr-only">{item.completed ? "Done" : "Open"}: </span>
          <span className={item.completed ? "line-through" : ""}>{item.title}</span>
          {item.dueDate && <small className={isOverdue(item.dueDate, item.completed) ? "ml-3 text-[var(--danger-primary)]" : "ml-3"}>{isOverdue(item.dueDate, item.completed) ? "Overdue" : "Due"} {item.dueDate}</small>}
        </li>
      ))}</ul>
    </main>
  );
}
