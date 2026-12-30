import { useState } from "react";

export function MenuPhoto({
  src,
  alt,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        className={`${className} grid place-items-center bg-cream-soft p-2 text-center text-[11px] font-bold text-ink-secondary`}
      >
        Foto tidak tersedia
      </span>
    );
  }

  return (
    <img
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
      src={src}
    />
  );
}
