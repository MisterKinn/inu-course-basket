import { InputError, positiveInteger } from "@/lib/http";

const requiredText = ["completion_type", "completion_area", "course_code", "course_name"];
const optionalText = ["course_name_en", "professor", "classroom", "schedule_period", "schedule_time", "period_type", "class_division", "class_type", "grading"];
const numbers = ["price", "unit_price", "credits", "hours", "theory_hours", "practice_hours", "capacity"];

export function courseInput(body: Record<string, unknown>, creating: boolean) {
  const result: Record<string, string | number | boolean | null> = {};
  if (creating) result.id = positiveInteger(body.id);
  for (const key of [...requiredText, ...optionalText]) {
    if (!(key in body)) { if (creating && requiredText.includes(key)) throw new InputError(`${key} 값이 필요합니다.`); continue; }
    const value = body[key];
    if (value === null && optionalText.includes(key)) result[key] = null;
    else if (typeof value === "string" && value.length <= 2000 && (!requiredText.includes(key) || value.trim())) result[key] = value;
    else throw new InputError(`${key} 값이 올바르지 않습니다.`);
  }
  for (const key of numbers) {
    if (!(key in body)) continue;
    const value = body[key];
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || (key !== "price" && key !== "unit_price" && value > 2147483647)) throw new InputError(`${key}는 0 이상의 정수여야 합니다.`);
    result[key] = value;
  }
  if ("foreign_language" in body) {
    if (typeof body.foreign_language !== "boolean") throw new InputError("원어강의 여부가 올바르지 않습니다.");
    result.foreign_language = body.foreign_language;
  }
  if (!creating && !Object.keys(result).length) throw new InputError("수정할 값이 없습니다.");
  return result;
}

export function orderStatusInput(body: Record<string, unknown>) {
  if (typeof body.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id)) throw new InputError("주문번호가 올바르지 않습니다.");
  if (body.status !== "completed" && body.status !== "cancelled") throw new InputError("허용되지 않은 상태입니다.");
  return { id: body.id, status: body.status };
}

export function searchPattern(search: string) {
  if (search.length > 200) throw new InputError("검색어는 200자 이내로 입력해 주세요.");
  // Quote PostgREST grammar characters and escape SQL wildcard characters.
  return JSON.stringify(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
}
