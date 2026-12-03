export class InputError extends Error {
  constructor(message = "요청 값이 올바르지 않습니다.") { super(message); }
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try { body = await request.json(); } catch { throw new InputError("올바른 JSON 요청이 필요합니다."); }
  if (body === null || typeof body !== "object" || Array.isArray(body)) throw new InputError();
  return body as Record<string, unknown>;
}

export function positiveInteger(value: unknown, label = "ID") {
  const number = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof number !== "number" || !Number.isSafeInteger(number) || number <= 0) throw new InputError(`${label}는 양의 정수여야 합니다.`);
  return number;
}
