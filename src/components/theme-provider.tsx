"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export type AccentId = "teal" | "blue" | "emerald" | "amber" | "rose" | "slate";

export const ACCENT_THEMES: {
  id: AccentId;
  label: string;
  swatch: string;
}[] = [
  { id: "teal", label: "Teal", swatch: "#0f766e" },
  { id: "blue", label: "Sapphire", swatch: "#2563eb" },
  { id: "emerald", label: "Emerald", swatch: "#059669" },
  { id: "amber", label: "Amber", swatch: "#d97706" },
  { id: "rose", label: "Rose", swatch: "#e11d48" },
  { id: "slate", label: "Monochrome", swatch: "#0f172a" },
];

/**
 * Sets `data-accent` on <html>. Actual colors live in globals.css so
 * light <-> dark mode flips in a single frame with zero JS style recalculation.
 */
export function applyAccentCssVars(accentId: AccentId) {
  if (typeof document === "undefined") return;
  if (accentId === "teal") {
    document.documentElement.removeAttribute("data-accent");
  } else {
    document.documentElement.setAttribute("data-accent", accentId);
  }
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      {children}
    </NextThemesProvider>
  );
}
