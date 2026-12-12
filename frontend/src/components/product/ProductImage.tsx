"use client";

import { useState } from "react";

/**
 * Product picture in a square frame, shown whole and never cropped (a shop's picture is not ours to alter; an uploaded one is shown the same way). Without a picture, or when the picture fails to load, a quiet placeholder
 * with the words "ยังไม่มีรูป" takes its place, so a card never shows a broken image. A new link (a new upload) is
 * tried again.
 */
export function ProductImage({
  src,
  alt,
  placeholderClassName = "bg-zinc-100 text-zinc-400",
}: {
  src: string | null;
  alt: string;
  /** Colours of the placeholder, for a page with its own theme. */
  placeholderClassName?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return (
      <div className={`flex size-full flex-col items-center justify-center gap-1 ${placeholderClassName}`}>
        <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="1.5" />
          <path d="m21 16-5-5-9 9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-xs">ยังไม่มีรูป</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- shop images come from the feed's own host; no resizing proxy is wanted
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="size-full object-contain"
    />
  );
}
