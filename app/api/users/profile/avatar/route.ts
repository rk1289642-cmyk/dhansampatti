import { NextRequest } from 'next/server';
import sql from '@/lib/db';
import { getSession, signToken, setSessionCookie } from '@/lib/auth';
import { AVATAR_MAX_BYTES, validateAvatarJpeg } from '@/lib/jpeg';

// POST /api/users/profile/avatar — upload 128x128 JPEG (<= 30 KB) into users.avatar_data BLOB
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('avatar');
    if (!(file instanceof File)) {
      return Response.json({ error: 'Please select a JPEG image file.' }, { status: 400 });
    }

    if (file.type && file.type !== 'image/jpeg' && file.type !== 'image/jpg') {
      return Response.json({ error: 'Only JPEG (.jpg / .jpeg) images are allowed.' }, { status: 400 });
    }

    if (file.size > AVATAR_MAX_BYTES) {
      return Response.json({ error: 'Profile picture must be 30 KB or smaller.' }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const validationError = validateAvatarJpeg(buf);
    if (validationError) {
      return Response.json({ error: validationError }, { status: 400 });
    }

    const hexBytea = `\\x${buf.toString('hex')}`;
    const rows = await sql`
      UPDATE users
      SET avatar_data = ${hexBytea}::bytea,
          avatar_updated_at = NOW()
      WHERE id = ${session.userId}
      RETURNING avatar_updated_at
    `;

    if (!rows.length) {
      return Response.json({ error: 'User not found.' }, { status: 404 });
    }

    const avatarVersion = new Date(String(rows[0].avatar_updated_at)).getTime();
    const token = await signToken({
      userId: session.userId,
      role: session.role,
      name: session.name,
      avatarVersion,
    });
    await setSessionCookie(token);

    return Response.json({ avatarVersion });
  } catch (err) {
    console.error('Avatar upload error:', err);
    return Response.json({ error: 'Failed to upload profile picture.' }, { status: 500 });
  }
}

// DELETE /api/users/profile/avatar — remove current user's profile picture
export async function DELETE() {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await sql`
      UPDATE users
      SET avatar_data = NULL,
          avatar_updated_at = NULL
      WHERE id = ${session.userId}
    `;

    const token = await signToken({
      userId: session.userId,
      role: session.role,
      name: session.name,
      avatarVersion: null,
    });
    await setSessionCookie(token);

    return Response.json({ success: true });
  } catch (err) {
    console.error('Avatar delete error:', err);
    return Response.json({ error: 'Failed to remove profile picture.' }, { status: 500 });
  }
}
