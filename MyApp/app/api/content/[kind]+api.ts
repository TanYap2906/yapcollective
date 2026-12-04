import type { ContentKind } from '../../../data/contentTypes';
import { readContent, writeContent } from '../../../server/contentRepository';
import { authorizedPublisher, contentResponse, unavailable } from '../../../server/contentApi';
import { validateCollection } from '../../../data/validateContent';
const kinds = ['lessons', 'gk', 'motions'];
function kindOf(request: Request): ContentKind | undefined {
  const kind = new URL(request.url).pathname.split('/').pop() ?? '';
  return kinds.includes(kind) ? kind as ContentKind : undefined;
}
export async function GET(request: Request) {
  const kind = kindOf(request);
  if (!kind) return Response.json({ error: 'Unknown content collection.' }, { status: 404 });
  try { return contentResponse(request, await readContent(kind)); }
  catch (error) { return unavailable(error); }
}
export async function PUT(request: Request) {
  if (!authorizedPublisher(request)) return Response.json({ error: 'Publisher credentials required.' }, { status: 401 });
  const kind = kindOf(request);
  if (!kind) return Response.json({ error: 'Unknown content collection.' }, { status: 404 });
  const expected = request.headers.get('if-match');
  if (!expected) return Response.json({ error: 'Provide If-Match with the current ETag, or * for initial publication.' }, { status: 428 });
  const body = await request.text();
  if (body.length > 5 * 1024 * 1024) return Response.json({ error: 'Content update exceeds 5 MB.' }, { status: 413 });
  let value: unknown;
  try { value = JSON.parse(body); validateCollection(kind, value); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid JSON.' }, { status: 400 }); }
  try {
    const etag = await writeContent(kind, value, expected);
    return Response.json({ saved: kind }, { headers: { ETag: etag, 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof Error && error.message === 'CONFLICT') return Response.json({ error: 'Content changed. Fetch the latest version before publishing again.' }, { status: 412 });
    return unavailable(error);
  }
}
