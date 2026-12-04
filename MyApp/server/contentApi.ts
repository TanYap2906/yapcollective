import { timingSafeEqual } from 'node:crypto';
import { contentEtag } from './contentRepository';

export function contentResponse(request: Request, value: unknown) {
  const etag = contentEtag(value);
  const headers = { ETag: etag, 'Cache-Control': 'public, max-age=30, stale-while-revalidate=60' };
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return Response.json(value, { headers });
}
export function authorizedPublisher(request: Request) {
  const secret = process.env.CONTENT_ADMIN_TOKEN;
  const provided = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!secret || !provided) return false;
  const a = Buffer.from(secret), b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function unavailable(error: unknown) {
  console.warn('Content backend unavailable:', error instanceof Error ? error.name : 'Unknown');
  return Response.json({ error: 'Content is temporarily unavailable. Your app can use its saved copy.' }, { status: 503 });
}
