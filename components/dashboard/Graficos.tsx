
import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell 
} from 'recharts';
import { parseISO, getMonth, getYear } from 'date-fns';
import type { ManualTransaction } from '../../types';

interface GraficosProps {
  transactions: ManualTransaction[];
}

export default function Graficos({ transactions }: GraficosProps) {
  // FORCE 2026 as requested for the launch setup
  const targetYear = 2026; 

  const processMonthlyData = () => {
    // Initialize 12 months for 2026
    const data = [
      { name: 'Jan', value: 0 }, { name: 'Fev', value: 0 }, { name: 'Mar', value: 0 },
      { name: 'Abr', value: 0 }, { name: 'Mai', value: 0 }, { name: 'Jun', value: 0 },
      { name: 'Jul', value: 0 }, { name: 'Ago', value: 0 }, { name: 'Set', value: 0 },
      { name: 'Out', value: 0 }, { name: 'Nov', value: 0 }, { name: 'Dez', value: 0 }
    ];

    transactions.forEach(t => {
      // Filter: Realized Expenses (or Pending if for projection) + Type 'saida'
      // Ideally show ALL expenses (Pending + Completed) to see the full budget projection
      if (!t.date || t.type !== 'saida') return; 

      const dateObj = parseISO(t.date);
      const year = getYear(dateObj);
      const monthIndex = getMonth(dateObj); // 0 = Jan

      // Filter by the Target Year (2026)
      if (year === targetYear) {
        data[monthIndex].value += Number(t.amount);
      }
    });

    return data;
  };

  const barChartData = processMonthlyData();
  const formatYAxis = (tick: number) => `R$${(tick / 1000).toFixed(1)}k`;

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 h-full">
      <h3 className="text-lg font-bold text-gray-800 mb-1">Visão Geral de Gastos - {targetYear}</h3>
      <p className="text-sm text-gray-500 mb-6">Evolução mensal das despesas operacionais.</p>
      
      <div className="w-full h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={barChartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
            <XAxis 
              dataKey="name" 
              axisLine={false} 
              tickLine={false} 
              tick={{ fontSize: 12, fill: '#6B7280' }} 
              dy={10}
            />
            <YAxis 
              axisLine={false} 
              tickLine={false} 
              tick={{ fontSize: 12, fill: '#6B7280' }} 
              tickFormatter={formatYAxis}
              width={80} 
            />
            <Tooltip 
              cursor={{ fill: '#F3F4F6' }}
              formatter={(value: number) => [`R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 'Gasto Total']}
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {barChartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#4Cceac' : '#1D6F42'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
