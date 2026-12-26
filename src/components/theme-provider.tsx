"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export type AccentId = "teal" | "blue" | "emerald" | "amber" | "rose" | "slate";

export const ACCENT_THEMES: {
  id: AccentId;
  label: string;
  swatch: string;
}[] = [
  { id: "teal", label: "Botanical", swatch: "#2c5e4f" },
  { id: "blue", label: "Royal Slate", swatch: "#2e5378" },
  { id: "emerald", label: "Forest", swatch: "#3d6338" },
  { id: "amber", label: "Champagne", swatch: "#9e6e24" },
  { id: "rose", label: "Terracotta", swatch: "#a64d3d" },
  { id: "slate", label: "Ink", swatch: "#1e1b18" },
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
