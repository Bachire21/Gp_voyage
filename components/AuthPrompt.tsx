"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { LogIn, UserPlus, X } from "lucide-react";

export default function AuthPrompt({ reason, onClose }: { reason: string; onClose: () => void }) {
  const first = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row" style={{ alignItems: "flex-start" }}>
          <h2 id="auth-title" style={{ margin: 0, fontSize: 20 }}>Connexion requise</h2>
          <button type="button" className="sheet-close" aria-label="Fermer" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <p className="muted" style={{ margin: "8px 0 20px" }}>{reason}</p>
        <div className="stack">
          <Link ref={first} href="/connexion" className="btn" onClick={onClose}>
            <LogIn size={20} aria-hidden="true" style={{ marginRight: 8 }} />
            Se connecter
          </Link>
          <Link href="/connexion#inscription" className="btn secondary" onClick={onClose}>
            <UserPlus size={20} aria-hidden="true" style={{ marginRight: 8 }} />
            Créer un compte
          </Link>
        </div>
      </div>
    </div>
  );
}
