import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

/**
 * Efek mengetik (typewriter) untuk daftar kata layanan di header QIW.
 */
export default function TypewriterText({ words = [], cursorClassName = 'bg-white' }) {
  const reduceMotion = useReducedMotion();
  const [wordIndex, setWordIndex] = useState(0);
  const [charCount, setCharCount] = useState(() => (words[0]?.length ?? 0));
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reduceMotion || words.length === 0) return;
    const currentWord = words[wordIndex] ?? '';

    const delay = deleting
      ? 38
      : charCount === currentWord.length
        ? 1800
        : 72;

    const timer = window.setTimeout(() => {
      if (!deleting && charCount < currentWord.length) {
        setCharCount((c) => c + 1);
      } else if (!deleting && charCount === currentWord.length) {
        setDeleting(true);
      } else if (deleting && charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setDeleting(false);
        setWordIndex((i) => (i + 1) % words.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [words, wordIndex, charCount, deleting, reduceMotion]);

  const text = reduceMotion
    ? (words[0] ?? '')
    : (words[wordIndex] ?? '').slice(0, charCount);

  return (
    <span className="inline-flex min-h-[1.2em] items-center">
      <span>{text}</span>
      {!reduceMotion && (
        <span
          className={`ml-1 inline-block h-[0.9em] w-[3px] animate-pulse rounded-full ${cursorClassName}`}
          aria-hidden="true"
        />
      )}
    </span>
  );
}
