"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { to } from "@core";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(to.login());
  }, [router]);
  return null;
}
