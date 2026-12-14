import type { Price } from "./types";

export const MAX_PRICE = 1_000_000_000_000;

export function formatPrice(price: Price | null): string {
  if (price === null) return "No answer";
  if (price === "never") return "NEVER";
  return `$${price.toLocaleString("en-US")}`;
}

export function question(targetName: string, prompt: string): string {
  return `How much would ${targetName} need to ${prompt}?`;
}
