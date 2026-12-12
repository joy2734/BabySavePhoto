export function pregnancyLabel(dueDate: string, now = new Date()) {
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const remaining = (Date.parse(dueDate) - Date.parse(today)) / 86400000;
  const days = 280 - remaining;
  const countdown = remaining === 0 ? '예정일 당일' : remaining > 0 ? `D-${remaining}` : `D+${-remaining}`;
  return days < 0 ? countdown : `임신 ${Math.floor(days / 7)}주 ${days % 7}일 · ${countdown}`;
}

export function diaryWeek(dueDate: string, date: string) {
  const days = 280 - (Date.parse(dueDate) - Date.parse(date)) / 86400000;
  return days < 0 ? '임신 전' : `임신 ${Math.floor(days / 7)}주`;
}
