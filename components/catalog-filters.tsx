
"use client";

import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode, type SubmitEvent } from "react";
import { parseBrowseNumber, type Facet } from "@/lib/discovery/browse";
import { Dialog } from "./dialog";

export function UrlForm({ path, anchor, className, children, onApply }: { path: string; anchor?: string; className?: string; children: ReactNode; onApply?: () => void }) {
  const router = useRouter();
  const hash = anchor ? "#" + anchor : "";
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) params.append(key, value.trim());
    }
    router.push((params.size ? path + "?" + params : path) + hash);
    onApply?.();
  }
  return <form action={path + hash} method="get" className={className} onSubmit={submit}>{children}</form>;
}

type Location = { mode: string; province: string | null; city: string | null };
type FilterProps = {
  path: string;
  stateKey: string;
  active: Partial<Record<Facet["key"], string>>;
  params: [string, string][];
  facets: Facet[];
  locations: Location[];
  providerScoped: boolean;
  missingPrice: boolean;
};

export function CatalogFilterField({ facet, value, options = facet.options, onChange }: {
  facet: Facet; value?: string; options?: Facet["options"]; onChange?: (next: string) => void;
}) {
  return (
    <label className="filter-field">
      <span>{facet.label}</span>
      {facet.kind === "select" ? (
        <span className="select-wrap">
          <select name={facet.key} defaultValue={value ?? ""} onChange={(event) => onChange?.(event.target.value)}>
            <option value="">همه</option>
            {value && !options.some((option) => option.value === value) && <option value={value}>{value}</option>}
            {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={15} />
        </span>
      ) : (
        <input name={facet.key} defaultValue={value ?? ""} placeholder={facet.kind === "number" ? "بدون محدودیت" : undefined}
          inputMode={facet.kind === "number" ? "numeric" : undefined}
          onChange={facet.kind === "number" ? (event) => {
            const input = event.currentTarget;
            input.setCustomValidity(input.value.trim() && parseBrowseNumber(input.value) === null ? "یک عدد صحیح و نامنفی وارد کنید." : "");
          } : undefined}
          type={facet.kind === "date" ? "date" : "text"} />
      )}
    </label>
  );
}

export function ProviderChoices({ facet, value: selected }: { facet: Facet; value?: string }) {
  return facet.options.map(({ value, label }) => <label key={value} className="flex items-center gap-2 text-sm">
    <input type="checkbox" name="provider" value={value} defaultChecked={selected?.split(",").includes(value)} />{label}
  </label>);
}

function FilterGroup({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="filter-group" open={open}>
      <summary>{title}<ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="filter-fields">{children}</div>
    </details>
  );
}

function FilterForm({ path, active, params, facets, locations, onApply, providerScoped, missingPrice }: FilterProps & { onApply?: () => void }) {
  const [mode, setMode] = useState(active.delivery ?? "");
  const [province, setProvince] = useState(active.province ?? "");
  const locationFacets = facets.filter((facet) => facet.group === "location");
  const inPerson = mode === "onsite" || mode === "hybrid";
  const matches = locations.filter((item) => item.mode === mode);
  const price = facets.filter((facet) => facet.group === "price");
  const primary = facets.filter((facet) => facet.group === "primary");
  const advanced = facets.filter((facet) => facet.group === "advanced");
  const showGeography = inPerson && matches.length > 0;

  return (
    <UrlForm path={path} className="filters-form" onApply={onApply}>
      {params.map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
      {missingPrice && <p className="filter-missing">قیمت تأییدشده برای این نتایج در دسترس نیست.</p>}
      {price.length > 0 && (
        <FilterGroup title="قیمت" open>
          {price.map((facet) => <CatalogFilterField key={facet.key} facet={facet} value={active[facet.key]} />)}
        </FilterGroup>
      )}
      {primary.map((facet) => (
        <FilterGroup title={facet.label} key={facet.key} open={Boolean(active[facet.key])}>
          {facet.key === "provider" ? <>
            {providerScoped && <p className="filter-missing">انتخاب ارائه‌دهندهٔ دیگر، جست‌وجوی سراسری را با همان فیلتر باز می‌کند.</p>}
            <ProviderChoices facet={facet} value={active.provider} />
          </> : <CatalogFilterField facet={facet} value={active[facet.key]} onChange={facet.key === "delivery" ? setMode : undefined} />}
        </FilterGroup>
      ))}
      {showGeography ? (
        <FilterGroup title="محل برگزاری" open>
          {locationFacets.map((facet) => {
            const available = new Set(matches.flatMap((item) =>
              facet.key === "province" ? item.province ?? [] : (!province || item.province === province) ? item.city ?? [] : [],
            ));
            if (!available.size) return active[facet.key]
              ? <input type="hidden" key={facet.key} name={facet.key} value={active[facet.key]} /> : null;
            return <CatalogFilterField key={facet.key + (facet.key === "city" ? province : "")} facet={facet}
              options={facet.options.filter((option) => available.has(option.value))}
              value={active[facet.key]}
              onChange={facet.key === "province" ? setProvince : undefined} />;
          })}
        </FilterGroup>
      ) : mode !== "online" && locationFacets.map(({ key }) => active[key] && <input key={key} type="hidden" name={key} value={active[key]} />)}
      {advanced.length > 0 && (
        <FilterGroup title="فیلترهای بیشتر" open={advanced.some((facet) => active[facet.key])}>
          {advanced.map((facet) => <CatalogFilterField key={facet.key} facet={facet} value={active[facet.key]} />)}
        </FilterGroup>
      )}
      <button type="submit" className="solid-button filter-apply">اعمال فیلترها</button>
    </UrlForm>
  );
}

export function DesktopFilters(props: FilterProps) {
  return (
    <div className="filter-card">
      <h2><SlidersHorizontal aria-hidden="true" size={19} /> فیلترها</h2>
      {props.facets.length ? <FilterForm key={props.stateKey} {...props} /> : <p className="filter-missing">فیلترها با ثبت اطلاعات دوره‌ها نمایش داده می‌شوند.</p>}
    </div>
  );
}

export function MobileFilters(props: FilterProps) {
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === props.stateKey;
  const close = () => setOpenFor(null);
  return (
    <div className="mobile-filters">
      <button type="button" className="outline-button" aria-haspopup="dialog" onClick={() => setOpenFor(props.stateKey)}>
        <SlidersHorizontal aria-hidden="true" size={16} /> فیلترها
      </button>
      <Dialog open={open} onClose={close} labelId="mobile-filter-title" className="filter-dialog">
        <section>
          <header className="dialog-heading">
            <h2 id="mobile-filter-title">فیلترها</h2>
            <button type="button" className="icon-button" onClick={close} aria-label="بستن فیلترها"><X aria-hidden="true" size={20} /></button>
          </header>
          {props.facets.length ? <FilterForm key={props.stateKey} {...props} onApply={close} /> : <p className="filter-missing">فیلترها با ثبت اطلاعات دوره‌ها نمایش داده می‌شوند.</p>}
        </section>
      </Dialog>
    </div>
  );
}
