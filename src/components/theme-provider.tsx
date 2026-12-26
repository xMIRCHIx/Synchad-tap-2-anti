"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export type AccentId = "teal" | "blue" | "emerald" | "amber" | "rose" | "slate";

export const ACCENT_THEMES: {
  id: AccentId;
  label: string;
  swatch: string;
}[] = [
  { id: "teal", label: "Donezo Forest", swatch: "#146c43" },
  { id: "blue", label: "Royal Blue", swatch: "#1d4ed8" },
  { id: "emerald", label: "Teal Mint", swatch: "#0f766e" },
  { id: "amber", label: "Warm Amber", swatch: "#b45309" },
  { id: "rose", label: "Crimson", swatch: "#be123c" },
  { id: "slate", label: "Carbon", swatch: "#111827" },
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
