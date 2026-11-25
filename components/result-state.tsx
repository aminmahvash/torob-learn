import { CircleAlert, Library, Search, SearchX } from "lucide-react";
import type { ReactNode } from "react";

const icons = {
  prompt: Search,
  noResults: SearchX,
  emptyCatalog: Library,
  error: CircleAlert,
};

export function ResultState({
  kind,
  title,
  description,
  children,
}: {
  kind: keyof typeof icons;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const Icon = icons[kind];

  return (
    <section
      aria-labelledby="result-state-title"
      className="rounded-card border border-border bg-background px-4 py-11 text-center sm:py-15"
    >
      <span className="inline-grid size-12 place-items-center rounded-card bg-primary-soft text-accent-foreground">
        <Icon className="size-6" aria-hidden="true" strokeWidth={1.7} />
      </span>
      <h2 id="result-state-title" className="mt-4 text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-prose text-sm text-secondary-foreground">{description}</p>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
