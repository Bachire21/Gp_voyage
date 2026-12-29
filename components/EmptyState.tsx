import Link from "next/link";
import type { LucideIcon } from "lucide-react";

// État vide : une icône, une phrase claire et, si utile, l'action suivante.
export default function EmptyState({ Icon, title, text, href, action }: { Icon: LucideIcon; title: string; text?: string; href?: string; action?: string }) {
  return (
    <div className="empty-state">
      <span className="empty-ico" aria-hidden="true"><Icon size={34} /></span>
      <strong>{title}</strong>
      {text && <span className="muted">{text}</span>}
      {href && action && <Link href={href} className="btn">{action}</Link>}
    </div>
  );
}
