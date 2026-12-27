const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
function json(body: unknown, status = 410) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
Deno.serve((req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed', beta_free: true }, 405);
  return json({
    error: 'Provider payments are unavailable during the Servify free beta.',
    beta_free: true,
    paused: true,
  }, 410);
});
