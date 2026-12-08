'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from '@/components/ToastContainer';
import { AVATAR_HEIGHT, AVATAR_MAX_BYTES, AVATAR_WIDTH } from '@/lib/jpeg';

interface AvatarUploaderProps {
  hasAvatar: boolean;
}

function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image file.'));
    };
    img.src = url;
  });
}

export default function AvatarUploader({ hasAvatar }: AvatarUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');

    const isJpegMime = file.type === 'image/jpeg' || file.type === 'image/jpg';
    const isJpegExt = /\.(jpe?g)$/i.test(file.name);
    if (!isJpegMime && !isJpegExt) {
      const msg = 'Only JPEG (.jpg / .jpeg) images are allowed.';
      setError(msg);
      toast(msg, 'error');
      return;
    }

    if (file.size > AVATAR_MAX_BYTES) {
      const kb = (file.size / 1024).toFixed(1);
      const msg = `Image must be 30 KB or smaller (selected ${kb} KB).`;
      setError(msg);
      toast(msg, 'error');
      return;
    }

    try {
      const dims = await readImageDimensions(file);
      if (dims.width !== AVATAR_WIDTH || dims.height !== AVATAR_HEIGHT) {
        const msg = `Image must be exactly ${AVATAR_WIDTH}×${AVATAR_HEIGHT} px (selected ${dims.width}×${dims.height} px).`;
        setError(msg);
        toast(msg, 'error');
        return;
      }
    } catch {
      const msg = 'Invalid JPEG image.';
      setError(msg);
      toast(msg, 'error');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await fetch('/api/users/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error ?? 'Failed to upload profile picture.';
        setError(msg);
        toast(msg, 'error');
        return;
      }
      toast('Profile picture updated.', 'success');
      router.refresh();
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    setRemoving(true);
    setError('');
    try {
      const res = await fetch('/api/users/profile/avatar', { method: 'DELETE' });
      if (!res.ok) {
        toast('Failed to remove profile picture.', 'error');
        return;
      }
      toast('Profile picture removed.', 'success');
      router.refresh();
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="avatar-upload-box">
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,image/jpeg"
        onChange={handleFileChange}
        hidden
      />
      <div className="avatar-upload-actions">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => inputRef.current?.click()}
          disabled={uploading || removing}
        >
          {uploading ? 'Uploading...' : hasAvatar ? 'Change Photo' : 'Upload Photo'}
        </button>
        {hasAvatar && (
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={handleRemove}
            disabled={uploading || removing}
          >
            {removing ? 'Removing...' : 'Remove'}
          </button>
        )}
      </div>
      <div className="avatar-upload-hint">JPEG only · 128×128 px · max 30 KB</div>
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}
