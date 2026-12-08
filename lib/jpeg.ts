export const AVATAR_MAX_BYTES = 30 * 1024; // 30 KB
export const AVATAR_WIDTH = 128;
export const AVATAR_HEIGHT = 128;

const SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3,
  0xc5, 0xc6, 0xc7,
  0xc9, 0xca, 0xcb,
  0xcd, 0xce, 0xcf,
]);

/**
 * Parse JPEG SOF header to extract exact pixel dimensions without external dependencies.
 * Returns null if the buffer is not a valid JPEG or lacks a readable SOF frame.
 */
export function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return null;
  }

  let offset = 2;
  while (offset + 3 < buf.length) {
    if (buf[offset] !== 0xff) {
      return null;
    }
    while (offset < buf.length && buf[offset] === 0xff) {
      offset++;
    }
    if (offset >= buf.length) break;

    const marker = buf[offset];
    offset++;

    // End of Image or Start of Scan (SOF always precedes SOS)
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    // Standalone markers without payload length
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }

    if (offset + 1 >= buf.length) break;
    const segLen = buf.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buf.length) {
      return null;
    }

    if (SOF_MARKERS.has(marker)) {
      if (segLen < 7 || offset + 6 >= buf.length) return null;
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      return { width, height };
    }

    offset += segLen;
  }

  return null;
}

/** Validate a JPEG buffer for size (<= 30 KB) and exact 128x128 pixel dimensions. */
export function validateAvatarJpeg(buf: Buffer): string | null {
  if (!buf.length) {
    return 'Image file is empty.';
  }
  if (buf.length > AVATAR_MAX_BYTES) {
    return 'Profile picture must be 30 KB or smaller.';
  }
  const dims = parseJpegDimensions(buf);
  if (!dims) {
    return 'Only valid JPEG (.jpg / .jpeg) images are allowed.';
  }
  if (dims.width !== AVATAR_WIDTH || dims.height !== AVATAR_HEIGHT) {
    return `Profile picture must be exactly ${AVATAR_WIDTH}×${AVATAR_HEIGHT} pixels (got ${dims.width}×${dims.height}).`;
  }
  return null;
}
