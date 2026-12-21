"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export type AccentId = "teal" | "blue" | "emerald" | "amber" | "rose" | "slate";

export const ACCENT_THEMES: {
  id: AccentId;
  label: string;
  swatch: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}[] = [
  {
    id: "teal",
    label: "Teal",
    swatch: "#0f766e",
    light: {
      "--accent": "#0f766e",
      "--accent-hover": "#0d9488",
      "--accent-soft": "#ecfdf8",
      "--accent-ink": "#ffffff",
    },
    dark: {
      "--accent": "#14b8a6",
      "--accent-hover": "#2dd4bf",
      "--accent-soft": "rgba(20, 184, 166, 0.12)",
      "--accent-ink": "#03211e",
    },
  },
  {
    id: "blue",
    label: "Sapphire",
    swatch: "#2563eb",
    light: {
      "--accent": "#2563eb",
      "--accent-hover": "#1d4ed8",
      "--accent-soft": "#eff6ff",
      "--accent-ink": "#ffffff",
    },
    dark: {
      "--accent": "#60a5fa",
      "--accent-hover": "#93c5fd",
      "--accent-soft": "rgba(96, 165, 250, 0.14)",
      "--accent-ink": "#0f172a",
    },
  },
  {
    id: "emerald",
    label: "Emerald",
    swatch: "#059669",
    light: {
      "--accent": "#059669",
      "--accent-hover": "#047857",
      "--accent-soft": "#ecfdf5",
      "--accent-ink": "#ffffff",
    },
    dark: {
      "--accent": "#34d399",
      "--accent-hover": "#6ee7b7",
      "--accent-soft": "rgba(52, 211, 153, 0.14)",
      "--accent-ink": "#022c22",
    },
  },
  {
    id: "amber",
    label: "Amber",
    swatch: "#d97706",
    light: {
      "--accent": "#d97706",
      "--accent-hover": "#b45309",
      "--accent-soft": "#fffbeb",
      "--accent-ink": "#ffffff",
    },
    dark: {
      "--accent": "#fbbf24",
      "--accent-hover": "#fcd34d",
      "--accent-soft": "rgba(251, 191, 36, 0.14)",
      "--accent-ink": "#1f1300",
    },
  },
  {
    id: "rose",
    label: "Rose",
    swatch: "#e11d48",
    light: {
      "--accent": "#e11d48",
      "--accent-hover": "#be123c",
      "--accent-soft": "#fff1f2",
      "--accent-ink": "#ffffff",
    },
    dark: {
      "--accent": "#fb7185",
      "--accent-hover": "#fda4af",
      "--accent-soft": "rgba(251, 113, 133, 0.14)",
      "--accent-ink": "#2b050f",
    },
  },
  {
    id: "slate",
    label: "Monochrome",
    swatch: "#0f172a",
    light: {
      "--accent": "#0f172a",
      "--accent-hover": "#1e293b",
      "--accent-soft": "#f1f5f9",
      "--accent-ink": "#ffffff",
    },
    dark: {
      "--accent": "#e2e8f0",
      "--accent-hover": "#f8fafc",
      "--accent-soft": "rgba(226, 232, 240, 0.14)",
      "--accent-ink": "#0f172a",
    },
  },
];

export function applyAccentCssVars(accentId: AccentId) {
  if (typeof document === "undefined") return;
  const preset = ACCENT_THEMES.find((t) => t.id === accentId) ?? ACCENT_THEMES[0];
  const isDark = document.documentElement.classList.contains("dark");
  const vars = isDark ? preset.dark : preset.light;
  for (const [k, v] of Object.entries(vars)) {
    document.documentElement.style.setProperty(k, v);
  }
}

export function AccentWatcher() {
  React.useEffect(() => {
    const readAndApply = () => {
      const saved = (localStorage.getItem("tapsync-accent") as AccentId) || "teal";
      applyAccentCssVars(saved);
    };
    readAndApply();
    const observer = new MutationObserver(readAndApply);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    window.addEventListener("tapsync-accent-change", readAndApply);
    return () => {
      observer.disconnect();
      window.removeEventListener("tapsync-accent-change", readAndApply);
    };
  }, []);
  return null;
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <AccentWatcher />
      {children}
    </NextThemesProvider>
  );
}
