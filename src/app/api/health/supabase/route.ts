import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return NextResponse.json({ configured: false, auth: "missing_config", database: "missing_config" }, { status: 503 });
  }

  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  const check = async (path: string) => {
    try {
      const baseUrl = url.endsWith("/") ? url.slice(0, -1) : url;
      const response = await fetch(`${baseUrl}${path}`, { headers, cache: "no-store" });
      let code: string | null = null;
      if (!response.ok) {
        try {
          const body = await response.json();
          code = typeof body.code === "string" ? body.code : typeof body.error_code === "string" ? body.error_code : null;
        } catch {}
      }
      return { status: response.status, ok: response.ok, code };
    } catch {
      return { status: 0, ok: false, code: "network_error" };
    }
  };

  const [auth, database] = await Promise.all([
    check("/auth/v1/settings"),
    check("/rest/v1/opportunities?select=id&limit=1"),
  ]);

  return NextResponse.json({
    configured: true,
    auth: auth.ok ? "reachable" : auth,
    database: database.ok ? "reachable" : database,
  });
}
