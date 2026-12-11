const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ENCODED_SEPARATOR_PATTERN = /%2f|%5c/i;

/** Returns the object key only when the path is nested under its video's owner folder. */
export function getPublicVideoObjectKey(videoPath: string, ownerId: string): string | null {
  if (!UUID_PATTERN.test(ownerId) || !videoPath.startsWith("videos/") || videoPath.length > 1024) {
    return null;
  }

  const objectKey = videoPath.slice("videos/".length);
  const segments = objectKey.split("/");
  const ownerFolder = segments[0];
  if (!ownerFolder || ownerFolder.toLowerCase() !== ownerId.toLowerCase() || segments.length < 2) {
    return null;
  }

  if (
    segments.some(
      (segment) =>
        segment.length === 0 ||
        segment === "." ||
        segment === ".." ||
        segment.includes("\\") ||
        ENCODED_SEPARATOR_PATTERN.test(segment) ||
        /[\u0000-\u001f\u007f]/.test(segment),
    )
  ) {
    return null;
  }

  return objectKey;
}