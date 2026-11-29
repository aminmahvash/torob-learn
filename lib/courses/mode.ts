export const privateCatalogModes = ["reference", "demo", "acquisition"] as const;
export type CatalogMode = "production" | (typeof privateCatalogModes)[number];

export function isPrivateCatalogMode(mode: unknown): mode is (typeof privateCatalogModes)[number] {
  return privateCatalogModes.some((value) => value === mode);
}

export const demoNotice = "محیط آزمایشی — اطلاعات نمونه و غیرواقعی";
export const referenceNotice = "پیش‌نمایش مراجع آموزشی — دسترسی و قیمت تأیید نشده";
export const acquisitionNotice = "پیش‌نمایش بررسی داده‌ها — قیمت‌ها و وضعیت دوره‌ها ممکن است نیازمند تأیید باشند.";

export interface ObservedPrice {
  amountToman: number;
  checkedAt: string;
  distinctOfferTiers: boolean;
}
