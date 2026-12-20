// Dibaca dari variabel lingkungan Vite (file .env.local atau pengaturan Vercel).
// Anon key memang publik (dibatasi RLS). Jangan pernah mengisi service_role key
// atau DEVICE_API_KEY di sini. Kosong = mode contoh dengan data buatan.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";
export const DEVICE_ID = import.meta.env.VITE_DEVICE_ID ?? "ecosense-01";
