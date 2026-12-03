import type { ClassRow, Student } from "@/lib/data";
import type { Profile } from "@/lib/session";

export type TabProps = { cls: ClassRow; students: Student[]; me: Profile };
