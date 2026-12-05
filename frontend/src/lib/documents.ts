import { client } from "@/lib/supabase";
export type LibraryDocument = {
  id: string;
  filename: string;
  extension: "pdf" | "docx" | "pptx";
  size_bytes: number;
  object_path: string;
  status: "pending" | "ready" | "deleting";
  created_at: string;
  preview_path?: string | null;
  preview_status?: "pending" | "ready" | "failed" | null;
};
const api = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(
  /\/$/,
  "",
);
export async function libraryRequest(
  path: string,
  token: string,
  body?: FormData,
) {
  const r = await fetch(`${api}/api/library/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
    signal: AbortSignal.timeout(120000),
  });
  const data = await r.json();
  if (!r.ok)
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Document operation failed.",
    );
  return data;
}
async function downloadObject(path: string) {
  const { data, error } = await client()
    .storage.from("knovara-documents")
    .download(path);
  if (error) throw error;
  if (!data) throw new Error("Document is unavailable.");
  return data;
}
export function downloadDocument(doc: LibraryDocument) {
  return downloadObject(doc.object_path);
}
/** The PDF made from a DOCX or PPTX by the backend. */
export function downloadPreview(doc: LibraryDocument) {
  if (!doc.preview_path) throw new Error("Preview is unavailable.");
  return downloadObject(doc.preview_path);
}
export async function getDocument(id: string) {
  const { data, error } = await client()
    .from("documents")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as LibraryDocument;
}
