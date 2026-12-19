"use client";

import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import FormField from "@/components/FormField";
import { passwordChecks, passwordStrength } from "@/lib/validation";

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  error?: string | null;
  autoComplete: "new-password" | "current-password";
  showRules?: boolean;
};

export default function PasswordField({ id, label, value, onChange, onBlur, error, autoComplete, showRules }: Props) {
  const [shown, setShown] = useState(false);
  const checks = passwordChecks(value);
  const { score, label: strength } = passwordStrength(value);
  return (
    <div>
      <FormField
        id={id}
        label={label}
        type={shown ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        error={error}
        autoComplete={autoComplete}
        autoCapitalize="none"
        right={
          <button type="button" className="ff-eye" onClick={() => setShown((s) => !s)} aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={shown}>
            {shown ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
          </button>
        }
      />
      {showRules && (
        <div className="pw-rules">
          <div className="pw-meter" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((i) => <span key={i} data-on={score >= i} data-level={score <= 2 ? "low" : score === 3 ? "mid" : "high"} />)}
          </div>
          {strength && <span className="pw-label">Solidité : {strength}</span>}
          <ul>
            <li data-ok={checks.len}><Check size={14} aria-hidden="true" /> 8 caractères minimum</li>
            <li data-ok={checks.lower}><Check size={14} aria-hidden="true" /> Une minuscule</li>
            <li data-ok={checks.upper}><Check size={14} aria-hidden="true" /> Une majuscule</li>
            <li data-ok={checks.digit}><Check size={14} aria-hidden="true" /> Un chiffre</li>
          </ul>
        </div>
      )}
    </div>
  );
}
