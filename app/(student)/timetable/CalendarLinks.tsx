"use client";

import { useState } from "react";
import { Icons } from "@/components/Icons";
import { buttonClass } from "@/components/ui";

/* Buttons that subscribe the student's calendar app to their own class feed
   (feedPath holds their private token). URLs are built on click because
   they need the site's own origin. */
export function CalendarLinks({ calendarName, feedPath }: { calendarName: string; feedPath: string }) {
  const [copied, setCopied] = useState(false);

  const feed = () => `${window.location.origin}${feedPath}`;
  const webcal = () => feed().replace(/^https?:/, "webcal:");

  const providers = [
    {
      label: "Google Calendar",
      variant: "primary" as const,
      open: () =>
        window.open(`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal())}`, "_blank", "noopener"),
    },
    { label: "Apple", variant: "outline" as const, open: () => window.location.assign(webcal()) },
    {
      label: "Outlook",
      variant: "outline" as const,
      open: () =>
        window.open(
          `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feed())}&name=${encodeURIComponent(calendarName)}`,
          "_blank",
          "noopener",
        ),
    },
  ];

  async function copyFeed() {
    try {
      await navigator.clipboard.writeText(feed());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this calendar feed link:", feed());
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {providers.map((p) => (
        <button key={p.label} type="button" onClick={p.open} className={buttonClass(p.variant, "lg")}>
          {p.label}
        </button>
      ))}
      <button
        type="button"
        onClick={copyFeed}
        className="ml-2 inline-flex items-center gap-2 font-medium text-teal-deep hover:text-teal"
      >
        {copied ? Icons.check : Icons.copy}
        <span aria-live="polite">{copied ? "Link copied" : "Copy feed link"}</span>
      </button>
    </div>
  );
}
