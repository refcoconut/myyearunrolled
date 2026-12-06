export function parseYtd<T = unknown>(src: string): T {
  const i = src.indexOf('=');
  if (i < 0) throw new Error('This does not look like an X archive data file.');
  let body = src.slice(i + 1).trim();
  if (body.endsWith(';')) body = body.slice(0, -1);
  return JSON.parse(body) as T;
}
