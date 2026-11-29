
import Link from "next/link";

export const brandName = "ترب لرن";

export function BrandGlyph({ size = 24, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" fill={color}>
      <path d="M5 7.25c3.67 0 6.86.89 9.5 2.84v15.05C11.95 23.6 8.74 22.8 5 22.8a1 1 0 0 1-1-1V8.25a1 1 0 0 1 1-1Z" />
      <path d="M17.5 11.02c2.34-1.75 5.4-2.74 8.5-2.93v8.28c-3.32.31-6.22 1.3-8.5 2.86v-8.21Zm0 11.58c2.36-1.9 5.51-3.06 9.5-3.32 1.62-.1 2.36-2.03.98-3.04l-.48-.35V8.72a1 1 0 0 1 1.5.86v12.2a1 1 0 0 1-1 1c-4.12 0-7.62.79-10.5 2.35V22.6Z" />
    </svg>
  );
}

export function BrandIdentity() {
  return (
    <>
      <span className="brand-symbol"><BrandGlyph /></span>
      <span className="brand-name">ترب <strong>لرن</strong></span>
    </>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className={compact ? "brand brand-compact" : "brand"} aria-label={brandName + "، صفحهٔ اصلی"}>
      <BrandIdentity />
    </Link>
  );
}
