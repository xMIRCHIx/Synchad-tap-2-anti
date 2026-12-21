import { PauseCircle, Link2Off, SearchX } from "lucide-react";

const STATUS_CONTENT = {
  paused: {
    title: "This link is temporarily paused",
    description:
      "The owner has temporarily deactivated this NFC tag / QR code. Please try again later.",
    Icon: PauseCircle,
    iconBg: "bg-amber-500/10 text-amber-500",
  },
  unassigned: {
    title: "Ready to be activated",
    description:
      "This smart product has been created, but no destination link has been assigned yet.",
    Icon: Link2Off,
    iconBg: "bg-sky-500/10 text-sky-500",
  },
  "not-found": {
    title: "Smart link not found",
    description:
      "We could not find an active product matching this code. Please double-check the QR or NFC tag.",
    Icon: SearchX,
    iconBg: "bg-rose-500/10 text-rose-500",
  },
} as const;

export default async function RedirectFallbackPage({
  params,
}: {
  params: Promise<{ status: string }>;
}) {
  const { status } = await params;
  const content =
    STATUS_CONTENT[status as keyof typeof STATUS_CONTENT] ?? STATUS_CONTENT["not-found"];
  const Icon = content.Icon;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
        <div
          className={`mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl ${content.iconBg}`}
        >
          <Icon className="h-7 w-7" strokeWidth={1.75} />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {content.title}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">
          {content.description}
        </p>
      </div>
    </main>
  );
}
