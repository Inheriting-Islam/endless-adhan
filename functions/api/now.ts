// Server time for clock sync (03). Cloudflare Pages Function.
export const onRequestGet = () =>
  new Response(JSON.stringify({ now: Date.now() }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
