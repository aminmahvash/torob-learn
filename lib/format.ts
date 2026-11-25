const numbers = new Intl.NumberFormat("fa-IR");
const dates = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});

export const formatNumber = numbers.format;

export function formatDate(date: string) {
  return dates.format(new Date(date));
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${formatNumber(hours)} ساعت`);
  if (remaining > 0) parts.push(`${formatNumber(remaining)} دقیقه`);
  return parts.join(" و ");
}
