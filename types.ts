
export interface Tab {
  id: string;
  label: string;
}

export interface KpiData {
  title: string;
  value: string;
  change?: string;
  changeType?: 'increase' | 'decrease';
  description: string;
}

export interface Pedido {
  id: string;
  cliente: string;
  valorVenda: number;
  custoProjetado: number;
  custoReal: number;
  lucroReal: number;
  netMarginRealizada: number;
  detalhesCusto: {
    projetado: CostDetail;
    realizado: CostDetail;
  };
}

export interface CostDetail {
    malha: number;
    costura: number;
    silk: number;
    impostos: number;
    frete: number;
    extras: number;
    modelagem?: number;
    corte?: number;
    tinturaria?: number;
    bordado?: number;
    impressao_dtf?: number;
    prensa_dtf?: number;
    acabamento?: number;
    total: number;
}

export interface BankTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'debit' | 'credit';
}

export interface SystemTransaction {
  id: string;
  pedidoId?: string;
  description: string;
  amount: number;
  type: 'receita' | 'despesa';
  dueDate: string;
}

export enum MatchStatus {
    PERFECT,
    SUGGESTED,
    UNMATCHED,
}

export interface ReconciliationMatch {
    id: string;
    bankTransaction: BankTransaction;
    systemTransaction?: SystemTransaction;
    status: MatchStatus;
    confidence?: number;
}

export type AlertType = 'critical' | 'warning' | 'info';

// FIX: Export ExpenseCategory type to be used across the application.
export type ExpenseCategory = 'Custo de Produção' | 'Despesas Fixas' | 'Despesas Variáveis' | 'Compra de Ativos (Bens)' | 'Investimentos' | 'Impostos' | 'Conciliação Bancária';

export interface Alert {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  recommendedAction: string;
}

export interface AlertSettings {
    insufficientFunds: {
        enabled: boolean;
        daysInAdvance: number;
    };
    highRevenue: {
        enabled: boolean;
        percentageThreshold: number;
    };
    futureCashNeed: {
        enabled: boolean;
        safetyMargin: number;
    };
}

export interface CalendarEvent {
    type: 'entrada' | 'saida';
    description: string;
    value: number;
}

export interface Wallet {
  id: string;
  name: string;
  balance: number;
  type: 'Conta Corrente' | 'Investimento' | 'Caixinha';
}

export type PaymentMethod = 'Pix' | 'Boleto' | 'Cartão de Crédito' | 'Dinheiro';

export interface Attachment {
  id: string;
  name: string;
  url: string; // Blob URL for preview
  type: string;
  file?: File; // Keep the original file for potential re-upload if needed
}

export interface ManualTransaction {
  id: string;
  type: 'entrada' | 'saida';
  description: string;
  amount: number;
  category: string; // Primary category name
  date: string; // YYYY-MM-DD (Due/Payment Date - Cash Basis)
  competenceDate?: string; // YYYY-MM-DD (Issue/Purchase Date - Accrual Basis)
  accessKey?: string; // NFe Access Key (44 digits)
  installments?: number;
  invoiceId?: string; // Link to the original NFe transaction ID when split into installments
  // Fields for invoice editing summary
  customTotal?: number;
  customFirstDate?: string;
  walletId: string;
  paymentMethod: PaymentMethod;
  isRecurring: boolean;
  status?: 'pending' | 'completed' | 'overdue';
  pedidoId?: string;
  attachments?: Attachment[];
}

export interface NFeItem {
    id: string;
    code: string;
    description: string; // xProd
    quantity: number; // qCom
    unitValue: number; // vUnCom
    totalValue: number; // vProd
}

export interface NFeData {
    accessKey: string; // chNFe
    issuerName: string; // emit > xNome
    issuerCNPJ: string;
    date: string; // dhEmi
    totalValue: number; // vNF
    items: NFeItem[];
}
