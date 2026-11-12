import { readFile } from "node:fs/promises";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Supabase 서버 환경 변수가 없습니다.");

function parseCsv(text) {
  const rows = [];
  let row = [], value = "", quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"') {
      if (quoted && source[index + 1] === '"') { value += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === "," && !quoted) { row.push(value.trim()); value = ""; }
    else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(value.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; value = "";
    } else value += character;
  }
  if (value || row.length) { row.push(value.trim()); rows.push(row); }
  return rows;
}

const text = await readFile(new URL("../public/courses.csv", import.meta.url), "utf8");
const records = parseCsv(text).slice(1).map((columns) => ({
  id: Number(columns[0]), completion_type: columns[1], completion_area: columns[2],
  course_code: columns[3], course_name: columns[4], course_name_en: columns[5] || null,
  professor: columns[6] || null, classroom: columns[7] || null,
  schedule_period: columns[8] || null, schedule_time: columns[9] || null,
  period_type: columns[10] || null, price: Number(columns[11]) || 0,
  unit_price: Number(columns[12]) || 0, credits: Number(columns[13]) || 0,
  hours: Number(columns[14]) || 0, theory_hours: Number(columns[15]) || 0,
  practice_hours: Number(columns[16]) || 0, capacity: Number(columns[17]) || 0,
  class_division: columns[18] || null, class_type: columns[19] || null,
  grading: columns[20] || null, foreign_language: columns[21]?.toUpperCase() === "Y",
})).filter((course) => course.id && course.course_name);

for (let index = 0; index < records.length; index += 200) {
  const response = await fetch(`${url}/rest/v1/courses?on_conflict=id`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      authorization: `Bearer ${serviceKey}`,
      "content-type": "application/json",
      prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(records.slice(index, index + 200)),
  });
  if (!response.ok) throw new Error(`강의 업로드 실패 (${response.status}): ${await response.text()}`);
}
const countResponse = await fetch(`${url}/rest/v1/courses?select=id`, {
  method: "HEAD",
  headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, prefer: "count=exact" },
});
if (!countResponse.ok) throw new Error(`강의 건수 확인 실패 (${countResponse.status})`);
const contentRange = countResponse.headers.get("content-range") ?? "*/0";
console.log(`강의 데이터 업로드 완료: ${contentRange.split("/").at(-1)}개`);
