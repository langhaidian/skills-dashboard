import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Agentation } from "agentation";
import { ThemeProvider } from "../components/ThemeProvider";
import { LocaleProvider } from "../components/LocaleProvider";
import { CloudSyncProvider } from "../components/CloudSyncProvider";
import { AppShell } from "../components/AppShell";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Skills.sh Dashboard",
  description: "Cursor IDE-inspired developer skills explorer and dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <head>
        <link href="https://fonts.googleapis.com/icon?family=Material+Icons+Outlined" rel="stylesheet" />
      </head>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} antialiased h-screen overflow-hidden bg-background text-text-primary selection:bg-accent selection:text-accent-fg`}
      >
        <ThemeProvider>
          <LocaleProvider>
            <CloudSyncProvider>
              <AppShell>
                {children}
              </AppShell>
            </CloudSyncProvider>
          </LocaleProvider>
        </ThemeProvider>
        {process.env.NODE_ENV === "development" && <Agentation />}
      </body>
    </html>
  );
}
