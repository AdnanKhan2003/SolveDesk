"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

interface SmoothScrollProviderProps {
  children: React.ReactNode;
}

/**
 * Global Lenis smooth-scroll provider configured for Next.js App Router
 * and nested scrollable workspace containers (Dashboard, Papers, PDF Viewer).
 */
export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      smoothWheel: true,
      anchors: true,
      allowNestedScroll: "smooth",
      stopInertiaOnNavigate: true,
      respectReducedMotion: true,
      prevent: (node) =>
        node.hasAttribute("data-lenis-prevent") ||
        node.closest("[role='dialog']") !== null,
    });

    lenisRef.current = lenis;

    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Reset scroll inertia cleanly on Next.js App Router navigation
  useEffect(() => {
    lenisRef.current?.reset();
  }, [pathname]);

  return <>{children}</>;
}
