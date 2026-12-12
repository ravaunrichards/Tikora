export type AppResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

export function appError(code: string, message: string): AppResult<never> {
  return { ok: false, error: { code, message } };
}
