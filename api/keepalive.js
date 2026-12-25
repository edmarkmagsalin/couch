// Run daily by the cron in vercel.json, so the Supabase Free project isn't paused.
export async function GET() {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!url || !key) return Response.json({ ok: false, error: 'Supabase is not configured' }, { status: 500 });

  try {
    const result = await fetch(`${url}/rest/v1/rpc/keepalive`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(8000),
    });
    // A failed status makes the run show as failed in Vercel.
    return Response.json({ ok: result.ok, status: result.status }, { status: result.ok ? 200 : 502 });
  } catch {
    return Response.json({ ok: false, error: 'Could not reach Supabase' }, { status: 502 });
  }
}
