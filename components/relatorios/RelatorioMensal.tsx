
import React, { useMemo } from 'react';
import type { ManualTransaction } from '../../types';
import Card from '../shared/Card';
import { generateMonthlyReport } from '../../utils/reportHelpers';

interface RelatorioMensalProps {
    transactions: ManualTransaction[];
}

const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

const RelatorioMensal: React.FC<RelatorioMensalProps> = ({ transactions }) => {
    const reportData = useMemo(() => generateMonthlyReport(transactions), [transactions]);

    const futureTransactions = transactions.filter(t => new Date(t.date) > new Date());
    const totalReceberFuturo = futureTransactions
        .filter(t => t.type === 'entrada')
        .reduce((sum, t) => sum + t.amount, 0);
    const totalPagarFuturo = futureTransactions
        .filter(t => t.type === 'saida')
        .reduce((sum, t) => sum + t.amount, 0);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Relatório Mensal de Fluxo de Caixa</h1>
                <p className="text-[#545454] mt-1">Análise consolidada de entradas e saídas, mês a mês.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="text-center">
                    <h3 className="text-lg font-semibold text-gray-600">Total a Receber (Futuro)</h3>
                    <p className="text-3xl font-bold text-green-600 mt-2">{formatCurrency(totalReceberFuturo)}</p>
                </Card>
                <Card className="text-center">
                    <h3 className="text-lg font-semibold text-gray-600">Total a Pagar (Futuro)</h3>
                    <p className="text-3xl font-bold text-red-600 mt-2">{formatCurrency(totalPagarFuturo)}</p>
                </Card>
                <Card className="text-center">
                     <h3 className="text-lg font-semibold text-gray-600">Saldo Projetado (Futuro)</h3>
                    <p className={`text-3xl font-bold mt-2 ${totalReceberFuturo - totalPagarFuturo >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                        {formatCurrency(totalReceberFuturo - totalPagarFuturo)}
                    </p>
                </Card>
            </div>

            <Card className="bg-white text-black">
                 <h2 className="text-2xl font-bold text-black mb-6">Fluxo Mensal (Pagar vs Receber)</h2>
                 <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                        <tr className="border-b-2 border-black">
                            <th className="py-3 px-2 text-black font-bold uppercase text-sm">Mês/Ano</th>
                            <th className="py-3 px-2 text-green-700 font-bold text-right uppercase text-sm">Entradas (Receber)</th>
                            <th className="py-3 px-2 text-red-600 font-bold text-right uppercase text-sm">Saídas (Pagar)</th>
                            <th className="py-3 px-2 text-black font-bold text-right uppercase text-sm">Saldo Líquido</th>
                        </tr>
                        </thead>
                        <tbody>
                        {reportData.map(({ label, entradas, saidas, saldo }, index) => (
                            <tr key={index} className="border-b border-gray-200 hover:bg-gray-50">
                                <td className="py-4 px-2 text-black font-semibold">{label}</td>
                                <td className="py-4 px-2 text-green-700 text-right">{formatCurrency(entradas)}</td>
                                <td className="py-4 px-2 text-red-600 text-right">{formatCurrency(saidas)}</td>
                                <td className={`py-4 px-2 font-bold text-right ${saldo >= 0 ? 'text-blue-700' : 'text-red-700'}`}>
                                    {formatCurrency(saldo)}
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                 </div>
            </Card>
        </div>
    );
};

export default RelatorioMensal;
