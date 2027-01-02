export function asDbTimestamp(value: string): string {
  const local = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value;
  return `${local}:00+08:00`;
}

export function localTimestampExpr(column: string): string {
  return `to_char(${column} AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD"T"HH24:MI')`;
}
