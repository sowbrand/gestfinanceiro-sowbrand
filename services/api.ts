
// Supabase Table Structures (for reference)
//
// TABLE: wallets
// id: uuid (primary key)
// name: text
// balance: float8
// type: text ('Conta Corrente', 'Investimento', 'Caixinha')
// created_at: timestampz
//
// TABLE: transactions
// id: uuid (primary key)
// type: text ('entrada', 'saida')
// description: text
// amount: float8
// category: text
// date: date
// wallet_id: uuid (foreign key to wallets.id)
// payment_method: text
// is_recurring: boolean
// created_at: timestampz
//
// TABLE: orders
// id: text (primary key, e.g., 'P1001')
// client_name: text
// sale_value: float8
// projected_cost_details: jsonb
// realized_cost_details: jsonb
// created_at: timestampz

import type { ManualTransaction, Wallet, KpiData, Pedido } from '../types';

// NOTE: This file now serves as a reference and may be used by components not yet refactored.
// The primary source of truth for transactions and wallets is the state within App.tsx.

// --- Mock Data (Simulating Database) ---

const mockWallets: Wallet[] = [
  { id: 'w1', name: 'Banco Inter', balance: 85230.50, type: 'Conta Corrente' },
  { id: 'w2', name: 'Caixa Físico', balance: 500.00, type: 'Caixinha' },
  { id: 'w3', name: 'NuInvest', balance: 40000.00, type: 'Investimento' },
];

const mockTransactions: ManualTransaction[] = [
  { id: 't1', type: 'saida', description: 'Aluguel Escritório', amount: 4500, category: 'Despesas Fixas', date: '2026-01-05', walletId: 'w1', paymentMethod: 'Boleto', isRecurring: true },
  { id: 't2', type: 'entrada', description: 'Recebimento P1001', amount: 12500, category: 'Venda de Produto', date: '2026-01-10', walletId: 'w1', paymentMethod: 'Pix', isRecurring: false },
  { id: 't3', type: 'saida', description: 'Compra de Malha', amount: 5200, category: 'Custo de Produção', date: '2026-01-10', walletId: 'w1', paymentMethod: 'Pix', isRecurring: false },
  { id: 't4', type: 'saida', description: 'Software de Gestão', amount: 350, category: 'Despesas Fixas', date: '2026-01-15', walletId: 'w1', paymentMethod: 'Cartão de Crédito', isRecurring: true },
  { id: 't5', type: 'saida', description: 'Conta de Luz', amount: 850, category: 'Despesas Fixas', date: '2026-01-20', walletId: 'w1', paymentMethod: 'Boleto', isRecurring: true },
  { id: 't6', type: 'saida', description: 'Internet Fibra', amount: 200, category: 'Despesas Fixas', date: '2026-01-20', walletId: 'w1', paymentMethod: 'Boleto', isRecurring: true },
  { id: 't7', type: 'saida', description: 'Marketing Digital', amount: 2000, category: 'Despesas Variáveis', date: '2026-01-20', walletId: 'w1', paymentMethod: 'Boleto', isRecurring: false },
  { id: 't8', type: 'saida', description: 'Pagamento Fornecedor Costura', amount: 2100, category: 'Custo de Produção', date: '2026-01-22', walletId: 'w1', paymentMethod: 'Boleto', isRecurring: false },
];


// --- API Service Functions ---

const apiCall = <T>(data: T, delay = 500): Promise<T> => {
  return new Promise(resolve => setTimeout(() => resolve(data), delay));
};

export const getWallets = async (): Promise<Wallet[]> => {
  console.log('Fetching wallets...');
  return apiCall(mockWallets);
};

export const getTransactions = async (): Promise<ManualTransaction[]> => {
  console.log('Fetching transactions...');
  return apiCall(mockTransactions);
};
