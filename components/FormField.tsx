import type { InputHTMLAttributes, ReactNode } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  error?: string | null;
  hint?: string;
  right?: ReactNode;
};

export default function FormField({ id, label, error, hint, right, ...input }: Props) {
  const describedBy = [error ? `${id}-err` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="ff">
      <label htmlFor={id}>{label}</label>
      <div className="ff-wrap">
        <input id={id} name={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} data-invalid={error ? "true" : undefined} {...input} />
        {right}
      </div>
      {hint && !error && <span id={`${id}-hint`} className="ff-hint">{hint}</span>}
      {error && <span id={`${id}-err`} className="ff-err" role="alert">{error}</span>}
    </div>
  );
}
