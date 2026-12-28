import { ArrowLeft } from "lucide-react";

/** Returns from a footer page (Credits, Privacy) to the page the student was on. */
export function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="btn btn-secondary" onClick={onBack}>
      <ArrowLeft size={16} /> Back
    </button>
  );
}
