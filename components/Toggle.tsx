"use client";

type Props = { id: string; label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void };

export default function Toggle({ id, label, hint, checked, disabled, onChange }: Props) {
  return (
    <div className="toggle-row">
      <span className="toggle-text">
        <label htmlFor={id}>{label}</label>
        {hint && <span className="muted">{hint}</span>}
      </span>
      <button id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} className="switch" onClick={() => onChange(!checked)}>
        <span className="switch-knob" />
      </button>
    </div>
  );
}
