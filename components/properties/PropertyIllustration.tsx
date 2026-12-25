import Image from 'next/image';
import type { PropertyType } from '@/lib/db/database.types';

const homes = [11, 3, 15, 13, 17, 9, 12, 14, 1, 16, 10, 0, 23, 24, 25, 2];
const photos = {
  apartment: homes,
  penthouse: [13, 1, 9, 2, 3],
  studio: [11, 12, 23, 10, 14],
  villa: [4, 5, 6, 7, 18, 20, 22, 26],
};

interface PhotoProps {
  id: string;
  propertyType: PropertyType;
  imageUrl?: string | null;
  title?: string;
  className?: string;
}

export function propertyPhotos({ id, propertyType, imageUrl, title }: PhotoProps) {
  // Keep the same representative photo across searches and detail views.
  const pool = photos[propertyType] ?? homes;
  const hash = Array.from(title || id).reduce((n, c) => (n * 329 + c.charCodeAt(0)) >>> 0, 0);
  const photo = pool[(hash >>> 8) % pool.length];
  const src = imageUrl?.match(/^\/images\/listings\/[\w-]+\.(webp|jpe?g|png)$/i)
    ? imageUrl
    : `/images/listings/home-${photo}.webp`;
  const extras = [
    [23, 25, 9, 3],
    [13, 24, 23, 17],
    [12, 25, 16, 10],
    [14, 23, 1, 11],
    [9, 24, 3, 17],
    [16, 25, 11, 0],
  ][hash % 6];
  return [...new Set([src, ...extras.map(n => `/images/listings/home-${n}.webp`)])].slice(0, 4);
}

export function PropertyIllustration(props: PhotoProps) {
  const { title, propertyType, className } = props;
  const [src] = propertyPhotos(props);
  return (
    <Image src={src} alt={`Representative ${propertyType} photo for ${title}`}
      width={1200} height={800} unoptimized className={className} />
  );
}
