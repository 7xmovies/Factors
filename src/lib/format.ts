export function formatCredits(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0
  }).format(value);
}

export function formatPower(megawatts: number): string {
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2
  }).format(megawatts)} MW`;
}
