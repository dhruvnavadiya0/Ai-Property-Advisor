export function formatInrClient(inr: number): string {
  if (inr >= 10_000_000) {
    const crores = inr / 10_000_000;
    const formatted = Number.isInteger(crores)
      ? crores.toFixed(0)
      : crores.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
    return `₹${formatted} Cr`;
  }
  if (inr >= 100_000) {
    const lakhs = inr / 100_000;
    const formatted = Number.isInteger(lakhs)
      ? lakhs.toFixed(0)
      : lakhs.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
    return `₹${formatted} L`;
  }
  return `₹${inr.toLocaleString('en-IN')}`;
}

export function formatPaiseClient(paise: number): string {
  return formatInrClient(Math.round(paise / 100));
}

export function formatIstDate(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso));
}

export function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

export function formatIstDateTime(iso: string): string {
  return `${formatIstDate(iso)} • ${formatIstTime(iso)} IST`;
}

export function formatAmenityLabel(amenity: string): string {
  return amenity
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
