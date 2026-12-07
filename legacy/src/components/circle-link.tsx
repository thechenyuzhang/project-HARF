import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

/** The round-arrow call to action used across the site. */
export function CircleLink({
  href,
  children,
  tone = "dark",
  external,
}: {
  href: string;
  children: ReactNode;
  tone?: "dark" | "light";
  external?: boolean;
}) {
  const circle =
    tone === "light"
      ? "bg-card text-ink group-hover:bg-accent group-hover:text-card"
      : "bg-ink text-card group-hover:bg-accent";
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="group inline-flex items-center gap-3"
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${circle}`}>
        <ArrowRight aria-hidden className="size-5 transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="font-medium">{children}</span>
    </a>
  );
}
