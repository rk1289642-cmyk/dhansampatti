import { NextRequest } from 'next/server';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/users/[id]/avatar?v=<timestamp> — stream cached JPEG from BYTEA column
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return new Response('Not found', { status: 404 });
  }

  const version = new URL(request.url).searchParams.get('v');
  const ifNoneMatch = request.headers.get('if-none-match');
  if (version && ifNoneMatch === `"${id}-${version}"`) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: `"${id}-${version}"`,
        'Cache-Control': 'private, max-age=31536000, immutable',
      },
    });
  }

  const rows = await sql`
    SELECT avatar_data, avatar_updated_at
    FROM users
    WHERE id = ${id}
      AND avatar_data IS NOT NULL
    LIMIT 1
  `;

  if (!rows.length || !rows[0].avatar_data) {
    return new Response('Not found', { status: 404 });
  }

  const raw = rows[0].avatar_data;
  const bytes =
    raw instanceof Uint8Array
      ? raw
      : Buffer.isBuffer(raw)
        ? new Uint8Array(raw)
        : new Uint8Array(Buffer.from(String(raw).replace(/^\\x/, ''), 'hex'));

  const updatedMs = rows[0].avatar_updated_at
    ? new Date(String(rows[0].avatar_updated_at)).getTime()
    : 0;
  const etag = `"${id}-${updatedMs}"`;

  if (ifNoneMatch === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': version
          ? 'private, max-age=31536000, immutable'
          : 'private, max-age=300, must-revalidate',
      },
    });
  }

  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(bytes.byteLength),
      ETag: etag,
      'Cache-Control': version
        ? 'private, max-age=31536000, immutable'
        : 'private, max-age=300, must-revalidate',
    },
  });
}
