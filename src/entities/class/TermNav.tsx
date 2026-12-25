"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { currentTermId, must, supabase, termName, to } from "@core";
import { Badge } from "@/components/ui";
import { ClassLink } from "./Link";

type Ref = { id: string; name: string; term_id: string };
const pill = "inline-flex h-[26px] items-center gap-1 rounded-md border border-border-strong px-2 text-xs text-foreground-light hover:text-foreground";

/** 반 화면 머리: 학기(지금 학기가 아니면), 이전 학기 반, 다음 학기 반, 교재 이력 */
export function ClassTermNav({ cls }: { cls: { id: string; term_id: string; prev_class_id: string | null } }) {
  const q = useQuery({
    queryKey: ["class", cls.id, "terms"],
    queryFn: async () => {
      const [prev, next] = await Promise.all([
        cls.prev_class_id ? supabase.from("classes").select("id,name,term_id").eq("id", cls.prev_class_id).maybeSingle() : { data: null, error: null },
        supabase.from("classes").select("id,name,term_id").eq("prev_class_id", cls.id).order("sort"),
      ]);
      return { prev: must<Ref | null>(prev), next: must<Ref[]>(next) ?? [] };
    },
  });
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {cls.term_id !== currentTermId() && <Badge>{termName(cls.term_id)}</Badge>}
      {q.data?.prev && <ClassLink c={q.data.prev} className={pill}><ChevronLeft size={14} />{termName(q.data.prev.term_id)} {q.data.prev.name}</ClassLink>}
      {q.data?.next.map((n) => <ClassLink key={n.id} c={n} className={pill}>{termName(n.term_id)} {n.name}<ChevronRight size={14} /></ClassLink>)}
      <Link href={to.books({ class: cls.id })} prefetch={false} aria-label="교재" className={pill}><BookOpen size={14} /></Link>
    </span>
  );
}
