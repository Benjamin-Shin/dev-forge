export function sameOrigin(request: Request, path: string): URL {
  const host = request.headers.get("host") ?? new URL(request.url).host;
  const proto = new URL(request.url).protocol;
  return new URL(path, `${proto}//${host}`);
}
