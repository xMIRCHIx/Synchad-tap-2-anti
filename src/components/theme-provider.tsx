"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export type AccentId = "teal" | "blue" | "emerald" | "amber" | "rose" | "slate";

export const ACCENT_THEMES: {
  id: AccentId;
  label: string;
  swatch: string;
}[] = [
  { id: "teal", label: "Sage", swatch: "#4a6b5d" },
  { id: "blue", label: "Dusty Blue", swatch: "#4b6584" },
  { id: "emerald", label: "Olive Moss", swatch: "#5e724a" },
  { id: "amber", label: "Honey", swatch: "#a67838" },
  { id: "rose", label: "Terracotta", swatch: "#ad614e" },
  { id: "slate", label: "Espresso", swatch: "#2a2520" },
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
