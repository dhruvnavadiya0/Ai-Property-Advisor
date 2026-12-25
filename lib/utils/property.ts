import type { ListingRow } from '@/lib/db/database.types';

export const rupees = (value: number) =>
  '₹' + Math.round(value).toLocaleString('en-IN');

export const pricePerFoot = (home: ListingRow) =>
  home.price_paise / 100 / home.carpet_sqft;

export function compareHomes(home: ListingRow, listings: ListingRow[]) {
  const peers = listings.filter(other =>
    other.id !== home.id && other.available && other.area === home.area &&
    other.bhk === home.bhk && other.property_type === home.property_type
  );
  const rates = peers.map(pricePerFoot).sort((a,b) => a-b);
  const middle = Math.floor(rates.length / 2);
  const median = !rates.length ? null : rates.length % 2
    ? rates[middle] : (rates[middle-1] + rates[middle]) / 2;
  const difference = (other: ListingRow) =>
    Math.abs(other.price_paise / home.price_paise - 1) +
    Math.abs(other.carpet_sqft / home.carpet_sqft - 1);
  return {
    count: peers.length,
    median,
    closest: peers.sort((a,b) => difference(a)-difference(b)).slice(0,3),
  };
}

export function loanEstimate(price: number, deposit: number, annualRate: number, years: number) {
  const upfront = price * deposit / 100;
  const principal = price - upfront;
  const rate = annualRate / 1200;
  const months = years * 12;
  const monthly = rate === 0 ? principal / months
    : principal * rate / -Math.expm1(-months * Math.log1p(rate));
  const interest = Math.max(0, monthly * months - principal);
  return { upfront, principal, monthly, interest, total: price + interest };
}
