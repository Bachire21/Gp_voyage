import { Check } from "lucide-react";
import { loc } from "@/lib/i18n";
import { STATUS_LABEL } from "@/lib/format";
import { HistoryRow, STEPS, stepIndex } from "@/lib/transport";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(loc(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Frise des étapes + historique réel. Les mises à jour sont déclarées par le GP : ce n'est pas un suivi GPS.
export default function StatusTimeline({ status, history }: { status: string; history: HistoryRow[] }) {
  const off = ["refused", "cancelled", "disputed"].includes(status);
  const cur = stepIndex(status);
  const lastOf = (to: string) => [...history].reverse().find((h) => h.to_status === to);
  return (
    <section className="card stack" aria-label="Suivi du colis">
      <h2>Suivi du colis</h2>
      {off && <div className={status === "disputed" ? "error" : "notice"}>{STATUS_LABEL[status]}</div>}
      <ol className="tl">
        {STEPS.map((s, i) => {
          const state = off ? (i <= Math.max(cur, 0) && history.some((h) => h.to_status === s.key) ? "done" : "todo") : i < cur ? "done" : i === cur ? "current" : "todo";
          const h = lastOf(s.key);
          return (
            <li key={s.key} data-state={state}>
              <span className="tl-dot" aria-hidden="true">{state === "done" ? <Check size={14} /> : i + 1}</span>
              <span className="tl-body">
                <span className="tl-label">{s.label}{state === "current" ? " · en cours" : ""}</span>
                {h && state !== "todo" && <span className="tl-date">{fmt(h.created_at)}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <details>
        <summary>Historique détaillé</summary>
        <ul className="tl-hist">
          {history.length === 0 && <li className="muted">Aucun changement enregistré.</li>}
          {[...history].reverse().map((h) => (
            <li key={h.id}>
              <strong>{STATUS_LABEL[h.to_status] ?? h.to_status}</strong> · {fmt(h.created_at)}
              {h.note && <span className="muted"> — {h.note}</span>}
            </li>
          ))}
        </ul>
      </details>
      <span className="muted">Les étapes sont déclarées par le GP. Aucune position GPS en direct n&apos;est affichée.</span>
    </section>
  );
}
