import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icons } from "./Icons";

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ---------------------------------------------------------------- Logo */

export function Logo({ tone = "color", className }: { tone?: "color" | "on-dark"; className?: string }) {
  return (
    <Image
      src={tone === "color" ? "/brand/logo-color.png" : "/brand/logo-on-dark.png"}
      alt="Regal Cyber Academy"
      width={1128}
      height={254}
      priority
      className={cx("h-auto w-[200px]", className)}
    />
  );
}

/* ---------------------------------------------------------------- Button */

type ButtonVariant = "primary" | "light" | "outline" | "outline-dark" | "danger";
type ButtonSize = "md" | "lg";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-white hover:bg-ink-2",
  light: "bg-white text-ink hover:bg-teal-soft",
  outline: "border border-line-strong text-ink hover:bg-surface",
  "outline-dark": "border border-line-dark text-white hover:bg-white/10",
  /* Stops or ends something for everyone: End class, Stop recording. */
  danger: "bg-rec-strong text-white hover:bg-rec-deep",
};

const buttonSizes: Record<ButtonSize, string> = {
  md: "h-11 px-6 text-[0.95rem]",
  lg: "h-14 px-8 text-base",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cx(buttonBase, buttonVariants[variant], buttonSizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  arrow?: boolean;
  /* Shows a spinner in place of the arrow and blocks clicks while true. */
  loading?: boolean;
  /* Optional label while loading, e.g. "Signing in". Defaults to children. */
  loadingText?: ReactNode;
};

export function Button({ variant, size, arrow, loading, loadingText, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && loadingText ? loadingText : children}
      {loading ? <Spinner /> : arrow && Icons.arrowRight}
    </button>
  );
}

/* A small spinning ring that inherits the text colour. */
export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("size-5 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; arrow?: boolean };

export function ButtonLink({ variant, size, arrow, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {children}
      {arrow && Icons.arrowRight}
    </Link>
  );
}

/* A teal text link with a trailing arrow: "Continue →" */
export function ArrowLink({ className, children, ...rest }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cx(
        "group inline-flex items-center gap-1.5 font-medium text-teal-deep hover:text-teal",
        className,
      )}
      {...rest}
    >
      {children}
      <span className="transition-transform group-hover:translate-x-0.5">{Icons.arrowRight}</span>
    </Link>
  );
}

/* ---------------------------------------------------------------- Surfaces */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-xl border border-line bg-white", className)}>{children}</div>;
}

/* The light grey band that features one thing on a page: the next live
   class, this week's lab, the recordings notice. Like the grey sections of
   regalcyberacademy.com; the app stays mostly white (about 75%). */
export function FeaturePanel({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx("rounded-xl border border-line bg-surface text-ink", className)}>{children}</section>;
}

/* ---------------------------------------------------------------- Small pieces */

type ChipTone = "mint" | "teal" | "neutral" | "danger";

const chipTones: Record<ChipTone, string> = {
  mint: "bg-mint-soft text-teal-deep",
  teal: "bg-teal-soft text-teal-deep",
  neutral: "bg-surface text-muted",
  danger: "bg-danger-soft text-danger",
};

export function Chip({ tone = "mint", children }: { tone?: ChipTone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-3 py-1 text-sm", chipTones[tone])}>
      {children}
    </span>
  );
}

export function Avatar({ name, tone = "ink" }: { name: string; tone?: "ink" | "teal" }) {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-medium text-white",
        tone === "ink" ? "bg-ink" : "bg-teal",
      )}
    >
      {initials}
    </span>
  );
}

/* Small teal label above a title: "Spring Cohort · Week 4 of 12" */
export function Eyebrow({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cx("text-[0.95rem] font-medium text-teal-deep", className)}>{children}</p>;
}

/* Page header: eyebrow, large title, and an optional action or aside on the right. */
export function PageHeader({ eyebrow, title, aside }: { eyebrow?: ReactNode; title: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
        <h1 className="text-4xl md:text-5xl">{title}</h1>
      </div>
      {aside && <div className="pb-1.5">{aside}</div>}
    </header>
  );
}

/* Section title with an optional link on the right, over a hairline. */
export function SectionHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line pb-5">
      <h2 className="text-2xl">{title}</h2>
      {action}
    </div>
  );
}
