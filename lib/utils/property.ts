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
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
  const safeDeposit = Number.isFinite(deposit) ? Math.min(100, Math.max(0, deposit)) : 20;
  const safeRate = Number.isFinite(annualRate) ? Math.min(40, Math.max(0, annualRate)) : 0;
  const safeYears = Number.isFinite(years) ? Math.min(40, Math.max(1, Math.round(years))) : 1;

  const upfront = (safePrice * safeDeposit) / 100;
  const principal = Math.max(0, safePrice - upfront);
  const rate = safeRate / 1200;
  const months = safeYears * 12;
  const monthly =
    principal === 0
      ? 0
      : rate === 0
        ? principal / months
        : (principal * rate) / -Math.expm1(-months * Math.log1p(rate));
  const interest = Math.max(0, monthly * months - principal);
  const loanRepayment = principal + interest;
  return {
    upfront,
    principal,
    monthly,
    interest,
    loanRepayment,
    total: safePrice + interest,
  };
}
