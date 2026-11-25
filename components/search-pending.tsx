"use client";

import { useLinkStatus } from "next/link";

export function SearchPending({ pending }: { pending: boolean }) {
  return (
    <span role="status" className="pointer-events-none absolute inset-x-2 bottom-0.5">
      {pending && (
        <>
          <span className="sr-only">در حال بارگیری نتایج جست‌وجو…</span>
          <span aria-hidden="true" className="block h-0.5 rounded-full bg-primary motion-safe:animate-pulse" />
        </>
      )}
    </span>
  );
}

export function SearchLinkPending() {
  const { pending } = useLinkStatus();
  return <SearchPending pending={pending} />;
}
