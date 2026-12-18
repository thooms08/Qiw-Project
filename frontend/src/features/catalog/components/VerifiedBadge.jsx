import { BadgeCheck } from "lucide-react";

export default function VerifiedBadge({ compact = false }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-link-light px-2 py-0.5 text-xs font-semibold text-link-dark"
      title="Mitra terverifikasi QIW"
    >
      <BadgeCheck size={13} strokeWidth={2} aria-hidden="true" />
      {!compact && "Terverifikasi"}
    </span>
  );
}
