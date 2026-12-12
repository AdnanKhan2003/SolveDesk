import type { Metadata } from "next";
import { Suspense } from "react";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Sidebar } from "@/components/layout/sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/providers/query-provider";
import { ReduxProvider } from "@/providers/redux-provider";
import { SmoothScrollProvider } from "@/providers/smooth-scroll-provider";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
  title: {
    default: "SolveDesk | Intelligent PYQ & Revision Workspace",
    template: "%s | SolveDesk",
  },
  description:
    "A clean, minimal workspace for solving Previous Year Questions (PYQs), linking formulas, and crafting revision-ready notes.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
  },
  openGraph: {
    title: "SolveDesk | Intelligent PYQ & Revision Workspace",
    description:
      "Organize courses and subjects, snip PDF questions, write LaTeX solutions, and build last-minute revision sheets.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SolveDesk | Intelligent PYQ & Revision Workspace",
    description:
      "Organize courses and subjects, snip PDF questions, write LaTeX solutions, and build last-minute revision sheets.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Google+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,700&family=Google+Sans+Text:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="h-full flex bg-background text-foreground overflow-hidden antialiased font-sans">
        <ReduxProvider>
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
                    <Suspense fallback={null}>
                      <SmoothScrollProvider>{children}</SmoothScrollProvider>
                    </Suspense>
                  </main>
                </SidebarProvider>
              </TooltipProvider>
              <Toaster richColors position="bottom-right" />
            </ThemeProvider>
          </QueryProvider>
        </ReduxProvider>
      </body>
    </html>
  );
}
