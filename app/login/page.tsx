"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getRole, setRole } from "@/lib/session";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Field, Input } from "@/components/ui";
import { NOW, classOf, fmt, roomOf, sessions } from "@/lib/mock";

// 목업 계정. 서버가 없으므로 브라우저에서만 확인한다(실제 보안 아님).
const ACCOUNTS: Record<string, { password: string; role: "teacher" | "student" | "parent" | "director" }> = {
  teacher: { password: "1234", role: "teacher" },
  student: { password: "1234", role: "student" },
  parent: { password: "1234", role: "parent" },
  director: { password: "1234", role: "director" },
};

export default function Login() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const live = sessions.filter((s) => s.day === NOW.day && s.start <= NOW.minutes && NOW.minutes < s.end);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const account = ACCOUNTS[id.trim().toLowerCase()];
    if (!account || account.password !== password) {
      setError("아이디 또는 비밀번호가 맞지 않습니다");
      return;
    }
    setError(undefined);
    setLoading(true);
    setRole(account.role);
    router.replace(`/${account.role}`);
  };

  // 이미 로그인한 상태면 자기 화면으로 바로 보낸다.
  useEffect(() => {
    const signedIn = getRole();
    if (signedIn) router.replace(`/${signedIn}`);
  }, [router]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-16 items-center justify-between px-6 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <div className="flex flex-1">
        <main className="flex flex-1 flex-shrink-0 flex-col items-center px-5 pb-12">
          <form onSubmit={submit} noValidate className="flex w-full max-w-[384px] flex-1 flex-col justify-center">
            <h1 className="mb-8 mt-8 text-2xl text-foreground lg:text-3xl">로그인</h1>

            <div className="space-y-4">
              <Field label="아이디">
                <Input autoComplete="username" autoCapitalize="none" spellCheck={false} value={id} invalid={!!error}
                  onChange={(e) => { setId(e.target.value); setError(undefined); }} />
              </Field>
              <Field label="비밀번호" error={error}>
                <Input type="password" autoComplete="current-password" value={password} invalid={!!error}
                  onChange={(e) => { setPassword(e.target.value); setError(undefined); }} />
              </Field>
            </div>

            <Button type="submit" variant="primary" size="large" block loading={loading} disabled={!id || !password} className="mt-6">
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
