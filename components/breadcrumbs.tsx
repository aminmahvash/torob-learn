
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="مسیر صفحه" className="breadcrumbs">
      <ol>
        <li><Link href="/">خانه</Link></li>
        {items.map((item, index) => (
          <li key={index}>
            <ChevronLeft size={14} aria-hidden="true" />
            {item.href ? <Link href={item.href}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
