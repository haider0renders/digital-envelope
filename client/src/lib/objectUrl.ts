/**
 * Revoke a blob: URL we created for a local voice preview. Safe to call twice
 * and ignores server-relative `/uploads/...` URLs.
 */
export function releaseObjectUrl(url: string | null | undefined) {
  if (!url || !url.startsWith('blob:')) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    /* already revoked or unsupported */
  }
}
