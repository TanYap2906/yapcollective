import { readCatalog } from '../../../server/contentRepository';
import { contentResponse, unavailable } from '../../../server/contentApi';
export async function GET(request: Request) {
  try { return contentResponse(request, await readCatalog()); }
  catch (error) { return unavailable(error); }
}
