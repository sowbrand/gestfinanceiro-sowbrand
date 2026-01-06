
import type { ManualTransaction } from '../types';

interface MonthlyReportData {
  monthYear: string; // e.g., "2026-01"
  label: string; // e.g., "Jan/2026"
  entradas: number;
  saidas: number;
  saldo: number;
}

export const generateMonthlyReport = (transactions: ManualTransaction[]): MonthlyReportData[] => {
  const monthlyData: Record<string, { entradas: number; saidas: number }> = {};
  
  const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  transactions.forEach(tx => {
    const monthYear = tx.date.substring(0, 7); // "YYYY-MM"
    
    if (!monthlyData[monthYear]) {
      monthlyData[monthYear] = { entradas: 0, saidas: 0 };
    }

    if (tx.type === 'entrada') {
      monthlyData[monthYear].entradas += tx.amount;
    } else {
      monthlyData[monthYear].saidas += tx.amount;
    }
  });

  const report = Object.keys(monthlyData).map(monthYear => {
    const [year, monthIndex] = monthYear.split('-').map(Number);
    const data = monthlyData[monthYear];
    return {
      monthYear,
      label: `${monthNames[monthIndex - 1]}/${year}`,
      ...data,
      saldo: data.entradas - data.saidas,
    };
  });
  
  // Sort chronologically
  report.sort((a, b) => a.monthYear.localeCompare(b.monthYear));
  
  return report;
};
