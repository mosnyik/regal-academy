"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { releaseRecordings } from "./actions";

export function ReleaseButton({ cohortId, cohortName, enabled, note }: { cohortId: string; cohortName: string; enabled: boolean; note?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function release() {
    start(async () => {
      const result = await releaseRecordings(cohortId);
      if (!result.ok) return setError(result.error ?? "Try again.");
      ref.current?.close();
    });
  }

  return (
    <>
      <Button size="lg" disabled={!enabled} title={note} onClick={() => ref.current?.showModal()} className="shrink-0 self-start lg:self-auto">
        Release recordings
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="release-title"
        className="m-auto w-[min(100%-2rem,480px)] rounded-2xl bg-white p-7 text-ink backdrop:bg-ink/60 sm:p-9"
      >
        <h2 id="release-title" className="text-2xl">
          Release {cohortName}&apos;s recordings?
        </h2>
        <p className="mt-3 leading-relaxed text-muted">
          Every student in this cohort can watch them from today. They stay protected: signed links, DRM and the
          watermark. This can&apos;t be undone from here.
        </p>
        {error && (
          <p role="alert" className="mt-4 text-danger">
            {error}
          </p>
        )}
        <form method="dialog" className="mt-8 flex flex-wrap justify-end gap-3">
          <Button type="submit" variant="outline">
            Cancel
          </Button>
          <Button type="button" onClick={release} disabled={pending}>
            {pending ? "Releasing…" : "Release"}
          </Button>
        </form>
      </dialog>
    </>
  );
}
