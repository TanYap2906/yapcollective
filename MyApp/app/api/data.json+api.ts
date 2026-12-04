import { readContent } from '../../server/contentRepository';
import { contentResponse, unavailable } from '../../server/contentApi';
// Backwards-compatible lesson JSON shape, matching data/data.json.
export async function GET(request: Request) {
  try { return contentResponse(request, await readContent('lessons')); }
  catch (error) { return unavailable(error); }
}
