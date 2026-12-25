'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';

export function PhotoGallery({ photos, title }: { photos: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const move = (by: number) => setIndex(i => (i + by + photos.length) % photos.length);
  const alt = (i: number) => `Illustrative home photo ${i+1} for ${title}`;
  return <>
    <div className="home-photos">
      {photos.slice(0,3).map((photo,i) =>
        <button key={photo} aria-label={`Open photo ${i+1}`} onClick={() => {
          setIndex(i); dialog.current?.showModal();
        }}>
          <Image src={photo} alt={alt(i)} width={1200} height={800} unoptimized priority={i === 0}/>
          {i === 0 && <span><Images size={15}/>View {photos.length} photos</span>}
        </button>
      )}
    </div>
    <dialog className="viewer" ref={dialog} aria-label="Illustrative gallery" onKeyDown={e => {
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    }}>
      <Image src={photos[index]} alt={alt(index)} width={1200} height={800} unoptimized/>
      <div>
        <button aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft/></button>
        <span aria-live="polite">Illustrative photo {index+1} of {photos.length}</span>
        <button aria-label="Next photo" onClick={() => move(1)}><ChevronRight/></button>
        <button aria-label="Close gallery" onClick={() => dialog.current?.close()}><X/></button>
      </div>
    </dialog>
  </>;
}
