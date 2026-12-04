import { accountRead, accountWrite, UserDataError, verifiedUser } from '../../server/accountRepository';

function failure(error: unknown) {
  if (error instanceof UserDataError) return Response.json({ error: error.message, code: error.code }, { status: error.status });
  console.warn('Account request failed:', (error as { code?: string })?.code ?? 'unknown');
  return Response.json({ error: 'Your account data could not be saved or loaded. Please retry; your local migration data is preserved.', code: 'account/unavailable' }, { status: 503 });
}
export async function GET(request: Request) {
  try {
    const user = await verifiedUser(request);
    return Response.json(await accountRead(user, new URL(request.url).searchParams.get('section')), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    const user = await verifiedUser(request);
    const body = await request.text();
    if (body.length > 3 * 1024 * 1024) throw new UserDataError('Account update is too large.', 413);
    let data;
    try { data = JSON.parse(body); } catch { throw new UserDataError('Invalid account request.'); }
    return Response.json(await accountWrite(user, data.operation, data.payload), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return failure(error); }
}
