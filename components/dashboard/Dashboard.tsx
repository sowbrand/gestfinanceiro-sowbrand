
import React, { useMemo, useState } from 'react';
import { parseISO, addDays, subDays, isWithinInterval, startOfDay } from 'date-fns';
import KpiCard from '../shared/KpiCard';
import Card from '../shared/Card';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { KpiData, ManualTransaction, Wallet, ExpenseCategory } from '../../types';
import Alerts from './Alerts';
import WalletsWidget from './WalletsWidget';
import UltimasMovimentacoes from './UltimasMovimentacoes';
import { TRANSACTION_CATEGORIES } from '../../constants';
import { getTransactionStatus } from '../../utils/filterLogic';
import Graficos from './Graficos';

// SowBrand Palette for the Donut Chart
const PIE_CHART_COLORS = ['#1D6F42', '#000000', '#4B5563', '#9CA3AF', '#145231', '#D1D5DB'];

const kpiCardStyles = ['bg-[#eeeeff]', 'bg-[#eaf6eb]', 'bg-[#fffafa]', 'bg-[#fffae7]'];

interface DashboardProps {
    wallets: Wallet[];
    transactions: ManualTransaction[];
    onAddWallet: (wallet: Omit<Wallet, 'id'>) => void;
    onUpdateWallet: (wallet: Wallet) => void;
    onEditTransaction: (transaction: ManualTransaction) => void;
    onDeleteTransaction: (id: string) => void;
    onToggleTransactionStatus: (id: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ wallets, transactions, onAddWallet, onUpdateWallet, onEditTransaction, onDeleteTransaction, onToggleTransactionStatus }) => {

    const kpiData = useMemo<KpiData[]>(() => {
        const totalBalance = wallets.reduce((acc, wallet) => acc + wallet.balance, 0);

        const today = startOfDay(new Date());
        const next7DaysEnd = addDays(today, 7);
        const last30DaysStart = subDays(today, 30);

        let receivables7d = 0;
        let payables7d = 0;
        let income30d = 0;
        let expense30d = 0;

        transactions.forEach(t => {
            const tDate = parseISO(t.date);
            const status = getTransactionStatus(t);

            if (isNaN(tDate.getTime())) return;

            // 1. Receivables & Payables (Pending/Overdue, within the next 7 days)
            if (status === 'pending' || status === 'overdue') {
                 if (isWithinInterval(tDate, { start: today, end: next7DaysEnd })) {
                     if (t.type === 'entrada') {
                        receivables7d += Number(t.amount);
                     } else {
                        payables7d += Number(t.amount);
                     }
                 }
            }

            // 2. Margin Data (Completed, within the last 30 days)
            if (status === 'completed') {
                if (isWithinInterval(tDate, { start: last30DaysStart, end: today })) {
                    if (t.type === 'entrada') {
                        income30d += Number(t.amount);
                    } else {
                        expense30d += Number(t.amount);
                    }
                }
            }
        });

        const margin = income30d > 0 ? ((income30d - expense30d) / income30d) * 100 : 0;

        return [
          { title: 'Fluxo de Caixa Disponível', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalBalance), description: 'Saldo atual em todas as contas bancárias. É o seu poder de fogo imediato.' },
          { title: 'Previsão de Recebimentos (7 dias)', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(receivables7d), description: 'Total de notas fiscais com vencimento nos próximos 7 dias. Dinheiro que vai entrar.' },
          { title: 'Contas a Pagar (7 dias)', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(payables7d), description: 'Total de contas a pagar (fornecedores, impostos) com vencimento nos próximos 7 dias.' },
          { title: 'Margem Líquida Realizada (30d)', value: `${margin.toFixed(1).replace('.',',')}%`, description: 'Lucro líquido dividido pela receita total dos últimos 30 dias. Mostra a eficiência da operação.' }
        ];
    }, [wallets, transactions]);

    const subCategoryToPrimaryMap = useMemo(() => {
      const map: { [key: string]: string } = {};
      Object.entries(TRANSACTION_CATEGORIES.saida).forEach(([primaryCat, subCats]) => {
          subCats.forEach(sub => {
              map[sub] = primaryCat;
          });
      });
      return map;
    }, []);

    const expenseByPrimaryCategory = useMemo(() => {
        const primaryCategoryTotals: Record<string, number> = {};

        transactions
            .filter(t => t.type === 'saida')
            .forEach(t => {
                const primaryCategory = subCategoryToPrimaryMap[t.category] || 'Outras';
                primaryCategoryTotals[primaryCategory] = (primaryCategoryTotals[primaryCategory] || 0) + t.amount;
            });

        return Object.entries(primaryCategoryTotals)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value); // Sort biggest first
    }, [transactions, subCategoryToPrimaryMap]);

  return (
    <div className="space-y-8">
      <div className="no-print">
        <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Dashboard Financeiro</h1>
        <p className="text-[#545454] mt-1">Visão geral da saúde financeira da SowBrand em tempo real.</p>
      </div>

      <div className="no-print">
        <Alerts wallets={wallets} transactions={transactions} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 no-print">
        {kpiData.map((kpi, index) => (
          <KpiCard key={kpi.title} kpi={kpi} className={kpiCardStyles[index]} />
        ))}
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 no-print items-start">
          <div className="lg:col-span-2">
            <Graficos transactions={transactions} />
          </div>
          
          <div className="lg:col-span-1 flex flex-col gap-4">
            <Card className="p-4">
                <h3 className="text-lg font-semibold font-montserrat text-[#000000]">Despesas por Categoria</h3>
                <p className="text-sm text-[#545454] mb-4">Composição dos gastos no período.</p>
                <ResponsiveContainer width="100%" height={300}>
                     <PieChart>
                        <Pie 
                            data={expenseByPrimaryCategory} 
                            dataKey="value" 
                            nameKey="name" 
                            cx="50%" 
                            cy="50%" 
                            innerRadius={60} 
                            outerRadius={75} 
                            paddingAngle={5}
                        >
                            {expenseByPrimaryCategory.map((entry, index) => (
                                <Cell key={`cell-${entry.name}`} fill={PIE_CHART_COLORS[index % PIE_CHART_COLORS.length]} stroke="none" />
                            ))}
                        </Pie>
                        <Tooltip 
                            formatter={(value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)}
                            contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb' }}
                        />
                        <Legend 
                            layout="vertical" 
                            verticalAlign="middle" 
                            align="right"
                            wrapperStyle={{ fontSize: '12px', paddingLeft: '20px' }}
                            iconType="circle"
                        />
                    </PieChart>
                </ResponsiveContainer>
            </Card>
            <WalletsWidget wallets={wallets} onAddWallet={onAddWallet} onUpdateWallet={onUpdateWallet} />
          </div>
      </div>
      
      <UltimasMovimentacoes 
        transactions={transactions} 
        onEditTransaction={onEditTransaction}
        onDelete={onDeleteTransaction}
        onStatusToggle={onToggleTransactionStatus}
      />
    </div>
  );
};

export default Dashboard;
