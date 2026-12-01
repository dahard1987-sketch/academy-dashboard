"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Field, Input } from "@/components/ui";
import { NOW, classOf, fmt, roomOf, sessions } from "@/lib/mock";

const ROLES = [
  { id: "teacher", label: "선생님", desc: "김서연 · 영어" },
  { id: "student", label: "학생", desc: "정하윤 · 가람중" },
  { id: "parent", label: "학부모", desc: "정하윤 보호자" },
  { id: "director", label: "원장", desc: "오정민" },
] as const;

export default function Login() {
  const router = useRouter();
  const [role, setRole] = useState<(typeof ROLES)[number]["id"]>("teacher");
  const [phone, setPhone] = useState("010-2481-1093");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const live = sessions.filter((s) => s.day === NOW.day && s.start <= NOW.minutes && NOW.minutes < s.end);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length > 0 && code.length < 6) return setError("6자리");
    setError(undefined);
    setLoading(true);
    setTimeout(() => router.push(`/${role}`), 300);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-16 items-center justify-between px-6 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <div className="flex flex-1">
        <main className="flex flex-1 flex-shrink-0 flex-col items-center px-5 pb-12">
          <form onSubmit={submit} className="flex w-full max-w-[384px] flex-1 flex-col justify-center">
            <div className="mb-8">
              <h1 className="mt-8 text-2xl text-foreground lg:text-3xl">로그인</h1>
            </div>

            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="sr-only">역할</legend>
              {ROLES.map((r) => (
                <label key={r.id}
                  className={clsx("flex cursor-pointer flex-col rounded-md border px-3 py-2.5 transition-colors",
                    role === r.id ? "border-foreground-muted bg-surface-200" : "border-border-strong bg-background-button hover:border-border-stronger")}>
                  <input type="radio" name="role" value={r.id} checked={role === r.id} onChange={() => setRole(r.id)} className="sr-only" />
                  <span className="flex items-center justify-between text-sm text-foreground">
                    {r.label}
                    <span className={clsx("h-3.5 w-3.5 rounded-full border", role === r.id ? "border-[4px] border-brand" : "border-border-stronger")} />
                  </span>
                  <span className="mt-0.5 truncate text-xs text-foreground-lighter">{r.desc}</span>
                </label>
              ))}
            </fieldset>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border-strong" /></div>
                          </div>

            <div className="space-y-4">
              <Field label="휴대폰 번호">
                <Input inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              <Field label="인증번호" error={error}>
                <div className="flex gap-2">
                  <Input inputMode="numeric" maxLength={6} placeholder="••••••" value={code} invalid={!!error}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
                  <Button type="button" size="small">받기</Button>
                </div>
              </Field>
            </div>

            <Button type="submit" variant="primary" size="large" block loading={loading} className="mt-6">
              로그인
            </Button>
          </form>
        </main>

        <aside className="hidden flex-1 flex-shrink basis-1/4 items-center justify-center border-l bg-background-alternative xl:flex">
          <div className="relative flex max-w-md flex-col gap-6 px-8">
            <p className="tabular text-5xl text-foreground">{fmt(NOW.minutes)}</p>
            <ul className="space-y-2">
              {live.map((s) => (
                <li key={s.id} className="flex items-center gap-3 rounded-md border bg-surface-100 px-3 py-2 text-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" />
                  <span className="text-foreground">{roomOf(s.roomId).name}</span>
                  <span className="min-w-0 flex-1 truncate text-foreground-light">{classOf(s.classId).name}</span>
                  <span className="tabular text-xs text-foreground-lighter">~{fmt(s.end)}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
