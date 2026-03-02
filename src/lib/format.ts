export function formatCurrency(n: number) {
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(n);
}

export function formatCurrency2(n: number) {
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(n);
}

export function formatNumber(n: number, digits = 0) {
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n);
}

export function formatPct(n: number, digits = 0) {
  if (!Number.isFinite(n)) return "—";
  return `${formatNumber(n, digits)}%`;
}

export function formatMonths(n: number) {
  if (!Number.isFinite(n)) return "No payback";
  if (n === Number.POSITIVE_INFINITY) return "No payback";
  return `${formatNumber(n, 1)} mo`;
}

