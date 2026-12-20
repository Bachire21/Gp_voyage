import { User as UserIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { avatarUrl } from "@/lib/avatar";

type Props = { path?: string | null; external?: string | null; size?: number; name?: string };

// Photo ronde, ou image par défaut si la personne n'en a pas.
export default function Avatar({ path, external, size = 48, name }: Props) {
  const src = avatarUrl(supabase(), path, external);
  return (
    <span className="avatar-round" style={{ width: size, height: size }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name ? `Photo de ${name}` : ""} width={size} height={size} />
      ) : (
        <UserIcon size={Math.round(size * 0.5)} aria-hidden="true" />
      )}
    </span>
  );
}
