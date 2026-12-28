import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@apps/shell";
import { PeekHost } from "./PeekHost";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  title: "M-Pick",
  description: "수업·강의실·반 편성을 한 화면에서 관리하는 학원 일정 대시보드 목업",
  manifest: `${BASE}/manifest.webmanifest`,
  appleWebApp: { capable: true, title: "M-Pick", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: `${BASE}/favicon.ico`, sizes: "any" },
      { url: `${BASE}/favicon-32.png`, sizes: "32x32", type: "image/png" },
      { url: `${BASE}/favicon-512.png`, sizes: "512x512", type: "image/png" },
    ],
    apple: { url: `${BASE}/app-180.png`, sizes: "180x180" },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // 홈 화면에 설치했을 때 아래 막대 자리는 --safe-b로 비운다
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#141218" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/sun-typeface/SUIT@2.0.5/fonts/variable/woff2/SUIT-Variable.css"
        />
      </head>
      <body>
        <ThemeProvider>{children}<PeekHost /></ThemeProvider>
      </body>
    </html>
  );
}
