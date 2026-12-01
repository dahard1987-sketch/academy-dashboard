import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { classes } from "@/lib/mock";
import { ClassDetail, ClassMenu } from "./ClassDetail";

export function generateStaticParams() {
  return classes.map((c) => ({ id: c.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = classes.find((x) => x.id === id);
  if (!c) notFound();
  return (
    <AppShell role="teacher" page={c.name} productMenu={<ClassMenu id={id} />}>
      <ClassDetail id={id} />
    </AppShell>
  );
}
