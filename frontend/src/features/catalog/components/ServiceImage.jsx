import { useState } from 'react';
import { ImageOff } from 'lucide-react';

/**
 * Gambar layanan dengan fallback halus bila gagal dimuat.
 */
export default function ServiceImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-surface ${className}`}
        aria-hidden="true"
      >
        <ImageOff size={24} className="text-ink-300" strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
