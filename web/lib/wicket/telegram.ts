// Minimal Telegram Bot API client: one POST per method, JSON in and out.

export type Tg = <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>;

export class TgError extends Error {
  method: string;
  code: number;
  description: string;
  constructor(method: string, code: number, description: string) {
    super(`${method}: ${code} ${description}`);
    this.method = method;
    this.code = code;
    this.description = description;
  }
}

export function makeTg(token: string): Tg {
  const base = `https://api.telegram.org/bot${token}`;
  return async function tg<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const res = await fetch(`${base}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(params),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; error_code?: number; description?: string };
    if (!body.ok) throw new TgError(method, body.error_code ?? res.status, body.description ?? "unknown error");
    return body.result as T;
  };
}

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
