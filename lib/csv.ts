export function toCsv(rows: unknown[][]) {
  return rows.map((row) => row.map((cell) => {
    const text = String(cell ?? "");
    // User-controlled text must not become a spreadsheet formula on opening.
    const safe = typeof cell === "string" && /^[\s]*[=+\-@\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(",")).join("\n");
}
