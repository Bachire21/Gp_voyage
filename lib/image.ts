// Réduit une photo de téléphone (souvent plusieurs Mo) en JPEG carré-compatible de 512 px max.
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export async function compressImage(file: File, max = 512): Promise<Blob> {
  if (!ALLOWED.includes(file.type)) throw new Error("Format non accepté. Utilisez une photo JPEG, PNG ou WebP.");
  if (file.size > MAX_SOURCE_BYTES) throw new Error("Photo trop lourde (15 Mo maximum).");
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Impossible de lire cette photo.");
  }
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Impossible de traiter cette photo.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
  if (!blob) throw new Error("Impossible de traiter cette photo.");
  return blob;
}
