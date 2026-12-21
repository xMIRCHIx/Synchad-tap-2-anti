"use client";

import * as React from "react";
import {
  Copy,
  Nfc,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  ExternalLink,
  Radio,
} from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Badge, Switch } from "@/components/ui/primitives";
import { estimateNdefBytes } from "@/lib/utils";
import { updateProductDetailsAction } from "@/lib/actions";

interface NDEFReaderInstance {
  write: (message: {
    records: { recordType: string; data: string }[];
  }) => Promise<void>;
}

declare global {
  interface Window {
    NDEFReader?: new () => NDEFReaderInstance;
  }
}

export function NfcProgrammer({
  productId,
  productCode,
  nfcLink,
  nfcWritten,
  onWrittenChange,
}: {
  productId: string;
  productCode: string;
  nfcLink: string;
  nfcWritten: boolean;
  onWrittenChange: (val: boolean) => void;
}) {
  const [webNfcSupported, setWebNfcSupported] = React.useState(false);
  const [writing, setWriting] = React.useState(false);
  const [writeState, setWriteState] = React.useState<"idle" | "waiting" | "done" | "error">("idle");
  const [savingFlag, setSavingFlag] = React.useState(false);

  React.useEffect(() => {
    setWebNfcSupported(typeof window !== "undefined" && "NDEFReader" in window);
  }, []);

  const chipInfo = React.useMemo(() => estimateNdefBytes(nfcLink), [nfcLink]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(nfcLink);
      toast.success("NFC URL copied — paste it into NFC Tools!");
    } catch {
      toast.error("Copy failed");
    }
  }

  async function handleToggleWritten(next: boolean) {
    setSavingFlag(true);
    const res = await updateProductDetailsAction(productId, { nfc_written: next });
    setSavingFlag(false);
    if (res.error) toast.error(res.error);
    else {
      onWrittenChange(next);
      toast.success(next ? "Marked NFC tag as written" : "Marked NFC tag pending");
    }
  }

  async function handleWebNfcWrite() {
    if (!window.NDEFReader) {
      toast.error("Web NFC is only supported in Chrome on Android.");
      return;
    }
    setWriting(true);
    setWriteState("waiting");
    try {
      const ndef = new window.NDEFReader();
      await ndef.write({
        records: [{ recordType: "url", data: nfcLink }],
      });
      setWriteState("done");
      toast.success(`Successfully wrote ${productCode} to NFC tag!`);
      if (!nfcWritten) {
        await handleToggleWritten(true);
      }
    } catch (err) {
      setWriteState("error");
      toast.error(err instanceof Error ? err.message : "NFC write cancelled or failed");
    } finally {
      setWriting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main Programmer Card */}
      <Card className="p-6 lg:col-span-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Permanent NFC Link
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Write this URL once to your physical sticker/card. Never rewrite it again when destinations change.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border bg-surface-muted/60 px-3 py-1">
            <span className="text-xs font-medium text-foreground">NFC Written</span>
            <Switch
              checked={nfcWritten}
              disabled={savingFlag}
              onCheckedChange={handleToggleWritten}
            />
          </div>
        </div>

        {/* URL Copy Box */}
        <div className="flex flex-col gap-2 rounded-xl border border-blue-500/25 bg-nfc-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-nfc">
              NDEF URL Record
            </div>
            <div className="mt-0.5 truncate font-mono text-sm font-medium text-foreground">
              {nfcLink}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="primary" size="sm" onClick={handleCopy}>
              <Copy className="h-3.5 w-3.5" /> Copy Link
            </Button>
            <a
              href={nfcLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Test <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Chip Compatibility */}
        <div className="rounded-xl border border-border bg-surface-muted/30 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">NFC Chip Capacity Check</span>
            <span className="font-mono font-medium text-muted">
              ~{chipInfo.bytes} bytes NDEF
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge
              className={
                chipInfo.fitsNtag213
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-rose-500/25 bg-rose-500/10 text-rose-600"
              }
            >
              {chipInfo.fitsNtag213 ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <AlertCircle className="h-3 w-3" />
              )}
              NTAG213 (144B)
            </Badge>
            <Badge className="border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> NTAG215 (504B)
            </Badge>
            <Badge className="border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> NTAG216 (888B)
            </Badge>
          </div>
        </div>

        {/* Direct Web NFC Writer */}
        <div className="rounded-xl border border-border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-nfc-soft text-nfc">
                <Radio className={`h-5 w-5 ${writeState === "waiting" ? "animate-pulse" : ""}`} />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">
                  Write directly from browser (Web NFC)
                </div>
                <div className="text-xs text-muted">
                  {webNfcSupported
                    ? "Your device supports Web NFC! Tap Write and hold an NFC tag behind your phone."
                    : "Web NFC works on Chrome for Android over HTTPS/localhost. On desktop or iPhone, use NFC Tools."}
                </div>
              </div>
            </div>
            <Button
              variant={webNfcSupported ? "primary" : "outline"}
              disabled={!webNfcSupported}
              loading={writing}
              onClick={handleWebNfcWrite}
            >
              <Nfc className="h-4 w-4" />
              {writeState === "waiting"
                ? "Hold Tag Near Phone..."
                : writeState === "done"
                  ? "Write Again"
                  : "Write Tag"}
            </Button>
          </div>
        </div>
      </Card>

      {/* NFC Tools Guide */}
      <Card className="p-6 lg:col-span-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Smartphone className="h-5 w-5 text-accent" />
          <h3 className="text-sm font-semibold text-foreground">
            How to write with NFC Tools
          </h3>
        </div>
        <ol className="space-y-3 text-xs leading-relaxed text-muted">
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted font-mono text-[10px] font-semibold text-foreground">
              1
            </span>
            <span>
              Click <strong className="text-foreground">Copy Link</strong> on the left.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted font-mono text-[10px] font-semibold text-foreground">
              2
            </span>
            <span>
              Open <strong className="text-foreground">NFC Tools</strong> app (iOS / Android) → go to{" "}
              <strong className="text-foreground">Write → Add a record → URL / URI</strong>.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted font-mono text-[10px] font-semibold text-foreground">
              3
            </span>
            <span>
              Paste the copied permanent URL (do <strong className="text-foreground">not</strong> add the Google Review link directly — always write the TapSync link!).
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted font-mono text-[10px] font-semibold text-foreground">
              4
            </span>
            <span>
              Tap <strong className="text-foreground">Write</strong> and hold your NTAG213/215 sticker against your phone. Optionally turn on{" "}
              <strong className="text-foreground">NFC Written</strong> checklist once done.
            </span>
          </li>
        </ol>
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
          <strong>Pro tip for production:</strong> Always test with your own phone after setting a real destination URL. Do NOT lock the tag until you finalize your live domain in <code className="font-mono">.env</code>!
        </div>
      </Card>
    </div>
  );
}
