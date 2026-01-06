
import type { ManualTransaction } from '../types';

export type ReportStatus = 'pending' | 'completed' | 'overdue';

export interface ReportFilters {
  period: 'this-week' | 'month' | 'year' | 'last-12-months' | 'last-30-days' | 'all' | 'custom';
  referenceDate?: Date;
  customStart?: string;
  customEnd?: string;
  status: ReportStatus[];
  type: 'all' | 'entrada' | 'saida';
  category?: string;
  walletId?: string;
  description?: string;
  paymentMethod?: string;
  minValue?: number;
  maxValue?: number;
}

/**
 * Deriva o status de uma transação com base na data atual.
 * - Atrasado ('overdue'): A data da transação é anterior a hoje.
 * - Pago ('completed'): A data da transação é hoje.
 * - Em Aberto ('pending'): A data da transação é futura.
 * @param tx A transação a ser analisada.
 * @returns O status derivado.
 */
export const getTransactionStatus = (tx: ManualTransaction): ReportStatus => {
    if (tx.status) {
        return tx.status;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const txDate = new Date(tx.date + 'T00:00:00');

    if (txDate < today) {
        return 'overdue';
    }
    // Para a lógica de status, uma transação futura é sempre 'pending'.
    // Uma transação com data de hoje ou passada é considerada 'completed' (paga/realizada).
    // O filtro de 'Atrasado' é uma subcategoria de não-pagas que já venceram.
    // No contexto do BI, vamos simplificar:
    // data < hoje = Atrasado (se não paga), Pago (se paga) -> No nosso modelo, a data representa o vencimento/realização.
    // Vamos assumir que data < hoje é 'overdue', data === hoje é 'completed', data > hoje é 'pending'.
    
    // Simplificando a lógica de status para o BI:
    const todayTimestamp = today.getTime();
    const txTimestamp = txDate.getTime();

    if (txTimestamp < todayTimestamp) return 'overdue';
    if (txTimestamp > todayTimestamp) return 'pending';
    return 'completed';
};

/**
 * Filtra uma lista de transações com base em um objeto de filtros complexos.
 * @param transactions A lista de todas as transações.
 * @param filters O objeto contendo os critérios de filtro.
 * @returns Uma nova lista contendo apenas as transações que correspondem aos filtros.
 */
export const filterTransactions = (
    transactions: ManualTransaction[], 
    filters: ReportFilters
): ManualTransaction[] => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const refDate = filters.referenceDate ? new Date(filters.referenceDate) : today;
    refDate.setHours(0, 0, 0, 0);


    let startDate: Date | null = null;
    let endDate: Date | null = null;

    // Lógica de Período
    switch (filters.period) {
        case 'month':
            startDate = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
            endDate = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0);
            break;
        case 'year':
            startDate = new Date(refDate.getFullYear(), 0, 1);
            endDate = new Date(refDate.getFullYear(), 11, 31);
            break;
        case 'this-week':
            startDate = new Date(today);
            startDate.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1) ); // Start on Monday
            endDate = new Date(startDate);
            endDate.setDate(startDate.getDate() + 6);
            break;
        case 'last-30-days':
            startDate = new Date();
            startDate.setDate(today.getDate() - 30);
            endDate = new Date(today);
            break;
        case 'last-12-months':
            startDate = new Date();
            startDate.setFullYear(today.getFullYear() - 1);
            endDate = new Date(today);
            break;
        case 'custom':
            startDate = filters.customStart ? new Date(filters.customStart + 'T00:00:00') : null;
            endDate = filters.customEnd ? new Date(filters.customEnd + 'T00:00:00') : null;
            break;
        case 'all':
        default:
            break;
    }
    
    return transactions.filter(tx => {
        // Filtro de Data
        if (startDate || endDate) {
            const txDate = new Date(tx.date + 'T00:00:00');
            if (startDate && txDate < startDate) return false;
            if (endDate && txDate > endDate) return false;
        }

        // Filtro de Status
        if (filters.status && filters.status.length > 0) {
            let status: ReportStatus;
            if (tx.status) {
                status = tx.status;
            } else {
                const txDate = new Date(tx.date + 'T00:00:00');
                const todayTimestamp = today.getTime();
                const txTimestamp = txDate.getTime();
                
                if (txTimestamp < todayTimestamp) status = 'overdue';
                else if (txTimestamp > todayTimestamp) status = 'pending';
                else status = 'completed';
            }

            if (!filters.status.includes(status)) return false;
        }

        // Filtro de Tipo
        if (filters.type !== 'all' && tx.type !== filters.type) return false;

        // Filtro de Categoria
        if (filters.category && tx.category !== filters.category) return false;

        // Filtro de Carteira
        if (filters.walletId && tx.walletId !== filters.walletId) return false;

        // Filtro de Forma de Pagamento
        if (filters.paymentMethod && tx.paymentMethod !== filters.paymentMethod) return false;

        // Filtro de Descrição
        if (filters.description && !tx.description.toLowerCase().includes(filters.description.toLowerCase())) return false;
        
        // Filtro de Valor
        const cleanMinValue = filters.minValue ?? undefined;
        const cleanMaxValue = filters.maxValue ?? undefined;

        if (cleanMinValue !== undefined && cleanMinValue > 0 && tx.amount < cleanMinValue) return false;
        if (cleanMaxValue !== undefined && cleanMaxValue > 0 && tx.amount > cleanMaxValue) return false;
        
        return true;
    });
};