import { createClient } from "@supabase/supabase-js";

export const website = "https://folio-universidad.vercel.app";
export const supa = createClient(
  "https://qkqzqagvxaiwureyxsra.supabase.co",
  "sb_publishable_nvjhC9A-fDuM-JXtksvhew_qcsxEJNI",
);
export async function data(request) {
  const { data: result, error } = await request;
  if (error) throw error;
  return result;
}
export async function pages(query) {
  const rows = [];
  for (let offset = 0; ; offset += 250) {
    const chunk = await data(query().range(offset, offset + 249));
    rows.push(...chunk);
    if (chunk.length < 250) return rows;
  }
}
export function message(error) {
  const text = error?.message || "No se pudo completar la operación.";
  if (/invalid login/i.test(text)) return "Revisa tu correo y contraseña.";
  if (/email not confirmed/i.test(text))
    return "Confirma tu correo para entrar.";
  if (/rate limit/i.test(text))
    return "Espera unos minutos antes de volver a intentarlo.";
  if (/failed to fetch|network|load failed/i.test(text))
    return "Revisa tu conexión y vuelve a intentarlo.";
  if (/one_final_grade/.test(text))
    return "Esta materia ya tiene definitiva. Elimina la anterior para reemplazarla.";
  return text;
}
export async function resizePhoto(file, max = 1600, quality = 0.8) {
  if (!file) throw Error("Elige una imagen.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Imagen ilegible."))),
        "image/jpeg",
        quality,
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function saveEntry(row, file, user) {
  let photo = null;
  if (file) {
    const blob = await resizePhoto(file);
    photo = [row.module_id, user, crypto.randomUUID() + ".jpg"].join("/");
    await data(
      supa.storage
        .from("folio-photos")
        .upload(photo, blob, { contentType: "image/jpeg" }),
    );
  }
  try {
    await data(supa.from("entries").insert({ ...row, photo }));
  } catch (e) {
    if (photo) await supa.storage.from("folio-photos").remove([photo]);
    throw e;
  }
}
