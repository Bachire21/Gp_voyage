"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Trash2, User as UserIcon } from "lucide-react";
import { validateImage } from "@/lib/image";
import CropDialog from "@/components/CropDialog";

type Props = {
  value: Blob | null;
  onChange: (b: Blob | null) => void;
  existingUrl?: string | null; // photo déjà enregistrée (modification d'un compte existant)
  busy?: boolean;
};

export default function AvatarPicker({ value, onChange, existingUrl, busy }: Props) {
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canCapture, setCanCapture] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);

  useEffect(() => {
    // Le bouton « Prendre une photo » n'est proposé que sur un appareil tactile (téléphone, tablette).
    setCanCapture(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    if (!value) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      validateImage(file);
      setCropFile(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo invalide.");
    }
  }

  const shown = preview ?? existingUrl ?? null;

  return (
    <div className="avatar-pick">
      <div className="avatar-frame" aria-hidden={!shown}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Aperçu de votre photo de profil" />
        ) : (
          <UserIcon size={40} aria-hidden="true" />
        )}
      </div>
      <div className="avatar-actions">
        <button type="button" className="chip-btn" disabled={busy} onClick={() => gallery.current?.click()}>
          <ImagePlus size={18} aria-hidden="true" /> {shown ? "Modifier" : "Ajouter une photo"}
        </button>
        {canCapture && (
          <button type="button" className="chip-btn" disabled={busy} onClick={() => camera.current?.click()}>
            <Camera size={18} aria-hidden="true" /> Prendre une photo
          </button>
        )}
        {shown && (
          <button type="button" className="chip-btn danger" disabled={busy} onClick={() => { setError(null); onChange(null); }}>
            <Trash2 size={18} aria-hidden="true" /> Supprimer
          </button>
        )}
      </div>
      <input ref={gallery} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="user" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      {error && <span className="ff-err" role="alert">{error}</span>}
      {cropFile && (
        <CropDialog
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onConfirm={(blob) => {
            setCropFile(null);
            onChange(blob);
          }}
        />
      )}
    </div>
  );
}
