export function formatDate(dateString: string): string {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateInput(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function getTodayString(): string {
  return formatDateInput(new Date());
}

export function getMonthAgoString(): string {
  const date = new Date();
  date.setMonth(date.getMonth() - 1);
  return formatDateInput(date);
}