const SAFE_SEGMENT = /^[A-Za-z0-9._~-]+$/;

export function authRoutePath(segments: string[]): string | null {
  const safe = segments.every(
    (segment) =>
      SAFE_SEGMENT.test(segment) && segment !== "." && segment !== "..",
  );
  return safe && segments.length > 0 ? segments.join("/") : null;
}
