/** Treat spreadsheet formula prefixes, including leading controls/whitespace, as literal text. */
export function csvCell(value: string): string {
  const safe = /^[\s\u0000-\u001f]*[=+@-]/u.test(value) || /^[\t\r]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function toCsv(text: string): string {
  return 'line,text\r\n' + text.split('\n').map((line, i) => `${i+1},${csvCell(line)}`).join('\r\n');
}
