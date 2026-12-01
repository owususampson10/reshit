const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Day names for the last seven local days, today last. */
export function lastSevenDays(today: Date): string[] {
  return Array.from(
    { length: 7 },
    (_, i) => DAYS[(today.getDay() + 1 + i) % 7],
  );
}
