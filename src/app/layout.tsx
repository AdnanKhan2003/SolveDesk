import type { Metadata } from "next";
import { Google_Sans } from "next/font/google";
import { Suspense } from "react";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Sidebar } from "@/components/layout/sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/providers/query-provider";

const googleSans = Google_Sans({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-google-sans",
  display: "swap",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "SolveDesk | Intelligent PYQ & Revision Workspace",
  description:
    "A clean, minimal workspace for solving Previous Year Questions (PYQs), linking formulas, and crafting revision-ready notes.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`h-full ${googleSans.variable}`}>
      <body className="h-full flex bg-background text-foreground overflow-hidden antialiased font-sans">
          <QueryProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="dark"
              enableSystem
              disableTransitionOnChange
            >
              <TooltipProvider>
                <SidebarProvider>
                  <Suspense
                    fallback={
                      <aside className="w-64 border-r border-border bg-card/60 shrink-0 h-screen hidden md:block" />
                    }
                  >
                    <Sidebar />
                  </Suspense>
                  <main className="flex-1 h-full overflow-auto bg-background min-w-0">
                    {children}
                  </main>
                </SidebarProvider>
              </TooltipProvider>
            </ThemeProvider>
          </QueryProvider>
      </body>
    </html>
  );
}
