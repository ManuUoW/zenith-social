/**
 * Format a phone number to E.164 format
 */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  return `+${digits}`;
}

/**
 * Get Monday of the current week
 */
export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Get Sunday of the current week
 */
export function getWeekEnd(date: Date = new Date()): Date {
  const start = getWeekStart(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

/**
 * Format a date as YYYY-MM-DD
 */
export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0]!;
}

/**
 * Truncate text to a maximum length, adding ellipsis if needed
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

/**
 * Delay for a given number of milliseconds
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Safe JSON parse that returns null on failure
 */
export function safeJsonParse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * Extract JSON from a string that might contain markdown code blocks
 */
export function extractJson(text: string): string {
  const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (codeBlockMatch) return codeBlockMatch[1]!.trim();

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) return jsonMatch[0];

  return text;
}

/**
 * Calculate an optimal posting time based on platform best practices
 */
export function getOptimalPostTime(platform: string): Date {
  const now = new Date();
  const optimalHours: Record<string, number[]> = {
    instagram: [11, 13, 17],
    facebook: [9, 13, 16],
    twitter: [8, 12, 17],
  };

  const hours = optimalHours[platform] || [12];
  const nextSlot = new Date(now);

  for (const hour of hours) {
    nextSlot.setHours(hour, 0, 0, 0);
    if (nextSlot > now) return nextSlot;
  }

  // All slots passed today, use first slot tomorrow
  nextSlot.setDate(nextSlot.getDate() + 1);
  nextSlot.setHours(hours[0]!, 0, 0, 0);
  return nextSlot;
}
