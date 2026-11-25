
"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition, type SubmitEvent } from "react";
import { SearchPending } from "./search-pending";
import { RESULTS_PATH } from "@/lib/search/urls";

export function SearchBar({ query = "", action = RESULTS_PATH, fields = [], prominent = false, scope }: {
  query?: string;
  action?: string;
  fields?: [string, string][];
  prominent?: boolean;
  scope?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = data.get("q");
    if (typeof value !== "string" || !value.trim()) return;
    const params = new URLSearchParams(fields);
    params.set("q", value.trim());
    startTransition(() => router.push(action + "?" + params));
  }

  return (
    <form action={action} method="get" onSubmit={submit} role="search"
      aria-label={scope ? "جست‌وجو در " + scope : "جست‌وجوی دوره‌های آموزشی"}
      className={"search-form" + (prominent ? " search-form-prominent" : "")}>
      {fields.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <input key={query} name="q" type="search" required autoComplete="off" dir="auto"
        aria-label="عبارت جست‌وجو" defaultValue={query}
        placeholder={prominent ? "نام مهارت، درس یا دوره" : scope ? "جست‌وجو در " + scope : "جست‌وجوی دوره‌های آموزشی"} />
      <button type="submit" aria-label="جست‌وجو" className="search-submit">
        <Search size={19} aria-hidden="true" /><span>جست‌وجو</span>
      </button>
      <SearchPending pending={pending} />
    </form>
  );
}
