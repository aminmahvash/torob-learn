
"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition, type SubmitEvent } from "react";
import { homeSearchPlaceholder, useSearchPlaceholder } from "./search-placeholder";
import { SearchPending } from "./search-pending";
import { RESULTS_PATH } from "@/lib/search/urls";
import { maxQueryLength } from "@/lib/ai/types";

export function SearchBar({ query = "", fields = [], prominent = false }: {
  query?: string;
  fields?: [string, string][];
  prominent?: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  useSearchPlaceholder(inputRef, prominent);
  const [pending, startTransition] = useTransition();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = data.get("q");
    if (typeof value !== "string" || !value.trim()) return;
    const params = new URLSearchParams(fields);
    params.set("q", value.trim());
    startTransition(() => router.push(RESULTS_PATH + "?" + params));
  }

  return (
    <form action={RESULTS_PATH} method="get" onSubmit={submit} role="search"
      aria-label="جست‌وجوی دوره‌های آموزشی"
      className={"search-form" + (prominent ? " search-form-prominent" : "")}>
      {fields.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <input ref={inputRef} key={query} name="q" type="search" required maxLength={maxQueryLength} autoComplete="off" dir="auto"
        aria-label="عبارت جست‌وجو" defaultValue={query}
        placeholder={prominent ? homeSearchPlaceholder : "جست‌وجوی دوره‌های آموزشی"} />
      <button type="submit" aria-label="جست‌وجو" className="search-submit">
        <Search size={19} aria-hidden="true" /><span>جست‌وجو</span>
      </button>
      <SearchPending pending={pending} />
    </form>
  );
}
