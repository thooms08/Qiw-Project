import { useState } from 'react';
import { Briefcase } from 'lucide-react';

/**
 * Gambar layanan dengan shimmer saat loading dan fallback rapi bila gagal dimuat.
 */
export default function ServiceImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-link-light text-link ${className}`}
        aria-hidden="true"
      >
        <Briefcase size={24} strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface ${className}`}>
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-surface" aria-hidden="true" />
      )}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
