// src/utils/dateUtils.ts

/**
 * Adiciona meses a uma data mantendo o dia original ("Clamping").
 * Se o dia original for 31 e o mês seguinte só tiver 28/30 dias,
 * ele ajusta para o último dia do mês, em vez de pular para o próximo.
 */
export function addMonthsClamped(date: Date, months: number): Date {
  const originalDay = date.getDate();

  // Primeiro, avançamos o mês usando o dia 1 para evitar overflow imediato
  const targetDate = new Date(date);
  targetDate.setDate(1);
  targetDate.setMonth(targetDate.getMonth() + months);

  // Descobre o último dia do mês alvo
  const lastDayOfMonth = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth() + 1,
    0
  ).getDate();

  // O dia final será o MENOR entre o dia original (ex: 31) e o limite do mês (ex: 28)
  const finalDay = Math.min(originalDay, lastDayOfMonth);

  targetDate.setDate(finalDay);

  return targetDate;
}
