import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import type { ManualTransaction, Wallet } from '../../types';
import Card from '../shared/Card';
import { filterTransactions, ReportFilters, ReportStatus } from '../../utils/filterLogic';

interface RelatoriosAvancadosProps {
    transactions: ManualTransaction[];
    wallets: Wallet[];
    onStatusToggle: (id: string) => void;
}

const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

type PeriodMode = 'all' | 'month' | 'year' | 'last-30-days' | 'last-12-months' | 'custom';

const periodOptions: { id: PeriodMode, label: string }[] = [
    { id: 'all', label: 'Todo o Período' },
    { id: 'month', label: 'Mês' },
    { id: 'year', label: 'Ano' },
    { id: 'last-30-days', label: 'Últimos 30 Dias' },
    { id: 'last-12-months', label: 'Últimos 12 Meses' },
    { id: 'custom', label: 'Personalizado' }
];

const statusOptions: { id: ReportStatus, label: string }[] = [
    { id: 'pending', label: 'Em Aberto' },
    { id: 'overdue', label: 'Atrasado' },
    { id: 'completed', label: 'Pago/Realizado' }
];

const statusLabelMap: Record<ReportStatus, string> = {
    pending: 'Pendente',
    overdue: 'Atrasado',
    completed: 'Realizado'
};

const ChevronLeftIcon: React.FC<{className?: string}> = ({ className }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>;
const ChevronRightIcon: React.FC<{className?: string}> = ({ className }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>;

const RelatoriosAvancados: React.FC<RelatoriosAvancadosProps> = ({ transactions, wallets, onStatusToggle }) => {
    const [periodMode, setPeriodMode] = useState<PeriodMode>('all');
    const [referenceDate, setReferenceDate] = useState(new Date());
    const [macroFilters, setMacroFilters] = useState<Omit<ReportFilters, 'period' | 'referenceDate'>>({
        status: [],
        type: 'all',
    });
    const [customDates, setCustomDates] = useState({ start: '', end: ''});
    const [regime, setRegime] = useState<'competencia' | 'caixa'>('competencia');
    const [isMacroFiltersOpen, setIsMacroFiltersOpen] = useState(false);
    const [confirmAction, setConfirmAction] = useState<{ id: string, type: 'entrada' | 'saida', currentStatus: ReportStatus } | null>(null);

    const handleFilterChange = (key: keyof typeof macroFilters, value: any) => {
         setMacroFilters(prev => ({ ...prev, [key]: value }));
    };
    
    const handleNavigation = (direction: 'prev' | 'next') => {
        const newDate = new Date(referenceDate);
        if (periodMode === 'month') {
            newDate.setMonth(newDate.getMonth() + (direction === 'prev' ? -1 : 1));
        } else if (periodMode === 'year') {
            newDate.setFullYear(newDate.getFullYear() + (direction === 'prev' ? -1 : 1));
        }
        setReferenceDate(newDate);
    };

    const formatDateLabel = (): string => {
        if (periodMode === 'month') {
            return referenceDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^\w/, c => c.toUpperCase());
        }
        if (periodMode === 'year') {
            return referenceDate.getFullYear().toString();
        }
        return '';
    };

    const handleStatusChange = (status: ReportStatus) => {
        setMacroFilters(prev => {
            const newStatus = prev.status.includes(status)
                ? prev.status.filter(s => s !== status)
                : [...prev.status, status];
            return { ...prev, status: newStatus };
        });
    };
    
    const getTransactionStatusForDate = (tx: ManualTransaction): ReportStatus => {
        if (tx.status) {
            return tx.status;
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const txDate = new Date(tx.date + 'T00:00:00');

        if (txDate < today) return 'overdue';
        if (txDate > today) return 'pending';
        return 'completed';
    };

    const filteredTransactions = useMemo(() => {
        const filters: ReportFilters = {
            ...macroFilters,
            period: periodMode,
            referenceDate: referenceDate,
            customStart: customDates.start,
            customEnd: customDates.end
        };
        const initialFiltered = filterTransactions(transactions, filters);

        if (regime === 'caixa') {
            return initialFiltered.filter(tx => getTransactionStatusForDate(tx) === 'completed');
        }

        return initialFiltered; // Competencia returns everything that matches other filters
    }, [transactions, macroFilters, periodMode, referenceDate, customDates, regime]);

    const summary = useMemo(() => {
        return filteredTransactions.reduce((acc, tx) => {
            if (tx.type === 'entrada') {
                acc.receitas += tx.amount;
            } else {
                acc.despesas += tx.amount;
            }
            return acc;
        }, { receitas: 0, despesas: 0 });
    }, [filteredTransactions]);

    const uniqueCategories = useMemo(() => 
        [...new Set(transactions.map(t => t.category))].sort()
    , [transactions]);

    const handleExportExcel = () => {
        // 1. Prepare Data
        const { receitas, despesas } = summary;
        const saldo = receitas - despesas;
        
        let periodLabel = periodOptions.find(p => p.id === periodMode)?.label || 'Desconhecido';
        if (periodMode === 'month' || periodMode === 'year') {
            periodLabel = `${periodLabel}: ${formatDateLabel()}`;
        } else if (periodMode === 'custom' && customDates.start && customDates.end) {
            periodLabel = `${new Date(customDates.start + 'T00:00:00').toLocaleDateString('pt-BR')} a ${new Date(customDates.end + 'T00:00:00').toLocaleDateString('pt-BR')}`;
        }
        
        // Sheet 1: Resumo (Key-Value format)
        const resumoData = [
            ['Relatório Financeiro Avançado - SowBrand'],
            [],
            ['Gerado em', new Date().toLocaleString('pt-BR')],
            ['Regime de Visualização', regime === 'competencia' ? 'Regime de Competência' : 'Regime de Caixa'],
            ['Período do Filtro', periodLabel],
            [],
            ['Resumo Financeiro'],
            ['Total de Receitas', receitas],
            ['Total de Despesas', despesas],
            ['Saldo Líquido', saldo]
        ];

        // Sheet 2: Lançamentos
        const lancamentosFormatted = filteredTransactions.map(tx => ({
            'Data': new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR'),
            'Descrição': tx.description,
            'Categoria': tx.category,
            'Tipo': tx.type === 'entrada' ? 'Entrada' : 'Saída',
            'Valor': tx.type === 'entrada' ? tx.amount : -tx.amount,
            'Status': statusLabelMap[getTransactionStatusForDate(tx)],
        }));
        
        // 2. Create Workbook and Sheets
        const wb = XLSX.utils.book_new();
        
        const wsResumo = XLSX.utils.aoa_to_sheet(resumoData);
        const wsLancamentos = XLSX.utils.json_to_sheet(lancamentosFormatted, {
            header: ["Data", "Descrição", "Categoria", "Tipo", "Valor", "Status"] // Ensure order
        });
        
        // 3. Configure Widths and Formatting
        wsResumo['!cols'] = [
            { wch: 35 }, // Col A: Labels
            { wch: 25 }  // Col B: Values
        ];

        wsLancamentos['!cols'] = [
            { wch: 15 }, // A: Data
            { wch: 50 }, // B: Descrição
            { wch: 35 }, // C: Categoria
            { wch: 15 }, // D: Tipo
            { wch: 20 }, // E: Valor
            { wch: 15 }  // F: Status
        ];

        // Apply currency format to summary values (Rows 8, 9, 10, Col B)
        [7, 8, 9].forEach(rowIndex => { // 0-indexed rows
            const cellRef = XLSX.utils.encode_cell({ c: 1, r: rowIndex }); // Column B
            if (wsResumo[cellRef]) {
                wsResumo[cellRef].t = 'n';
                wsResumo[cellRef].z = 'R$ #,##0.00;[Red]-R$ #,##0.00';
            }
        });
        
        // Apply currency format to 'Valor' column in Lancamentos sheet
        const lancamentosHeaderRows = 1;
        for (let i = lancamentosHeaderRows; i < lancamentosFormatted.length + lancamentosHeaderRows; i++) {
            const cellRef = XLSX.utils.encode_cell({ c: 4, r: i }); // Column E (Valor)
            if (wsLancamentos[cellRef]) {
                wsLancamentos[cellRef].t = 'n';
                wsLancamentos[cellRef].z = 'R$ #,##0.00;[Red]-R$ #,##0.00';
            }
        }

        // 4. Append to Workbook
        XLSX.utils.book_append_sheet(wb, wsResumo, "Resumo Financeiro");
        XLSX.utils.book_append_sheet(wb, wsLancamentos, "Lançamentos Detalhados");
        
        // 5. Trigger Download
        XLSX.writeFile(wb, `Relatorio_SowBrand_${regime}_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    return (
        <>
            <div className="space-y-6 bg-white text-black p-4 sm:p-6 rounded-lg border border-gray-200">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center">
                    <div>
                        <h1 className="text-3xl font-bold font-montserrat text-black">Centro de Relatórios Avançados</h1>
                        <p className="text-gray-600 mt-1">Filtre, analise e entenda suas movimentações financeiras em detalhes.</p>
                    </div>
                     <button onClick={handleExportExcel} className="flex mt-4 sm:mt-0 items-center gap-2 bg-[#1D6F42] text-white px-4 py-2 rounded-md hover:bg-[#145231] transition-colors font-medium shadow-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        Exportar Excel
                    </button>
                </div>

                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                        {periodOptions.map(option => (
                            <button key={option.id} onClick={() => setPeriodMode(option.id)}
                                className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${periodMode === option.id ? 'bg-black text-white' : 'bg-white text-black border border-gray-400 hover:bg-gray-100'}`}>
                                {option.label}
                            </button>
                        ))}
                    </div>
                    {(periodMode === 'month' || periodMode === 'year') && (
                        <div className="flex justify-center items-center bg-white border border-gray-300 rounded-lg shadow-sm w-full sm:w-auto sm:mx-auto max-w-xs">
                            <button onClick={() => handleNavigation('prev')} className="p-3 text-black hover:bg-gray-100 border-r border-gray-300 transition-colors rounded-l-md"> <ChevronLeftIcon className="w-5 h-5" /> </button>
                            <span className="px-6 py-2 font-bold text-black min-w-[200px] text-center select-none"> {formatDateLabel()} </span>
                            <button onClick={() => handleNavigation('next')} className="p-3 text-black hover:bg-gray-100 border-l border-gray-300 transition-colors rounded-r-md"> <ChevronRightIcon className="w-5 h-5" /> </button>
                        </div>
                    )}
                    {periodMode === 'custom' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-gray-50 border border-gray-200 rounded-md">
                            <div>
                                <label className="text-sm font-medium text-black">Data de Início</label>
                                <input type="date" value={customDates.start} onChange={e => setCustomDates(d => ({...d, start: e.target.value}))}
                                    className="mt-1 block w-full bg-white border border-gray-300 text-black rounded-md shadow-sm p-2 text-sm focus:ring-black focus:border-black" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-black">Data de Fim</label>
                                <input type="date" value={customDates.end} onChange={e => setCustomDates(d => ({...d, end: e.target.value}))}
                                    className="mt-1 block w-full bg-white border border-gray-300 text-black rounded-md shadow-sm p-2 text-sm focus:ring-black focus:border-black" />
                            </div>
                        </div>
                    )}
                </div>

                <div>
                    <button onClick={() => setIsMacroFiltersOpen(!isMacroFiltersOpen)} className="w-full text-left font-semibold text-black p-3 bg-gray-100 hover:bg-gray-200 rounded-md flex justify-between items-center">
                        <span>Filtros Avançados</span>
                        <svg className={`w-5 h-5 transition-transform ${isMacroFiltersOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                    </button>
                    {isMacroFiltersOpen && (
                        <div className="mt-4 p-4 border border-gray-200 rounded-md grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            <div className="col-span-1 md:col-span-2 lg:col-span-3">
                                <label className="block text-sm font-medium text-black mb-2">Status do Lançamento (baseado na data de hoje)</label>
                                <div className="flex flex-wrap gap-x-6 gap-y-2">
                                    {statusOptions.map(opt => (
                                        <div key={opt.id} className="flex items-center">
                                            <input id={`status-${opt.id}`} type="checkbox" checked={macroFilters.status.includes(opt.id)} onChange={() => handleStatusChange(opt.id)}
                                                className="h-4 w-4 text-black border-gray-300 rounded focus:ring-black" />
                                            <label htmlFor={`status-${opt.id}`} className="ml-2 text-sm text-black">{opt.label}</label>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <input type="text" placeholder="Pesquisar Descrição..." value={macroFilters.description || ''} onChange={e => handleFilterChange('description', e.target.value)}
                                    className="bg-white border border-gray-300 text-black rounded-md shadow-sm p-2 text-sm focus:ring-black focus:border-black" />
                                <select value={macroFilters.type} onChange={e => handleFilterChange('type', e.target.value)}
                                    className="bg-white border border-gray-300 text-black rounded-md shadow-sm p-2 text-sm focus:ring-black focus:border-black">
                                    <option value="all">Entradas e Saídas</option>
                                    <option value="entrada">Apenas Entradas</option>
                                    <option value="saida">Apenas Saídas</option>
                                </select>
                                 <select value={macroFilters.category || ''} onChange={e => handleFilterChange('category', e.target.value)}
                                    className="bg-white border border-gray-300 text-black rounded-md shadow-sm p-2 text-sm focus:ring-black focus:border-black">
                                    <option value="">Todas Categorias</option>
                                    {uniqueCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                </select>
                                <select value={macroFilters.walletId || ''} onChange={e => handleFilterChange('walletId', e.target.value)}
                                    className="bg-white border border-gray-300 text-black rounded-md shadow-sm p-2 text-sm focus:ring-black focus:border-black">
                                    <option value="">Todas Carteiras</option>
                                    {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                </select>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex justify-center my-6">
                    <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-300">
                        <button
                            onClick={() => setRegime('competencia')}
                            className={`px-6 py-2 rounded-md text-sm font-bold transition-all ${
                                regime === 'competencia' 
                                ? 'bg-black text-white shadow-sm' 
                                : 'text-gray-600 hover:text-black'
                            }`}
                        >
                            Regime de Competência (Previsto + Realizado)
                        </button>
                        <button
                            onClick={() => setRegime('caixa')}
                            className={`px-6 py-2 rounded-md text-sm font-bold transition-all ${
                                regime === 'caixa' 
                                ? 'bg-[#1D6F42] text-white shadow-sm' 
                                : 'text-gray-600 hover:text-black'
                            }`}
                        >
                            Regime de Caixa (Só Realizado)
                        </button>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="text-center bg-white border border-gray-200"><h3 className="text-lg font-semibold text-gray-600">Total de Receitas</h3><p className="text-3xl font-bold text-green-700 mt-2">{formatCurrency(summary.receitas)}</p></Card>
                    <Card className="text-center bg-white border border-gray-200"><h3 className="text-lg font-semibold text-gray-600">Total de Despesas</h3><p className="text-3xl font-bold text-red-600 mt-2">{formatCurrency(summary.despesas)}</p></Card>
                    <Card className="text-center bg-white border border-gray-200"><h3 className="text-lg font-medium text-gray-600">Saldo Resultante</h3><p className={`text-3xl font-bold mt-2 ${summary.receitas - summary.despesas >= 0 ? 'text-black' : 'text-red-600'}`}>{formatCurrency(summary.receitas - summary.despesas)}</p></Card>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full bg-white text-black border-collapse">
                        <thead>
                            <tr className="border-b-2 border-black"><th className="py-3 px-2 text-left text-sm font-bold uppercase">Data</th><th className="py-3 px-2 text-left text-sm font-bold uppercase">Descrição</th><th className="py-3 px-2 text-left text-sm font-bold uppercase">Categoria</th><th className="py-3 px-2 text-center text-sm font-bold uppercase">Status</th><th className="py-3 px-2 text-right text-sm font-bold uppercase">Valor</th></tr>
                        </thead>
                        <tbody>
                            {filteredTransactions.map((tx) => {
                                 const status = getTransactionStatusForDate(tx);
                                 return (
                                    <tr key={tx.id} className="border-b border-gray-200 hover:bg-gray-50">
                                        <td className="py-4 px-2 text-sm whitespace-nowrap">{new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                                        <td className="py-4 px-2 text-sm">{tx.description}</td>
                                        <td className="py-4 px-2 text-sm whitespace-nowrap">{tx.category}</td>
                                        <td className="py-4 px-2 text-center">
                                            <button
                                                onClick={() => setConfirmAction({ id: tx.id, type: tx.type, currentStatus: status })}
                                                title="Clique para alterar o status"
                                                className={`px-2 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all hover:opacity-80 w-24 text-center ${
                                                    status === 'completed'
                                                        ? 'bg-green-100 text-green-800 border border-green-200'
                                                        : status === 'overdue'
                                                        ? 'bg-red-100 text-red-800 border border-red-200'
                                                        : 'bg-yellow-100 text-yellow-800 border border-yellow-200'
                                                }`}
                                            >
                                                {status === 'completed' 
                                                    ? (tx.type === 'entrada' ? 'Recebido' : 'Pago') 
                                                    : status === 'overdue' ? 'Atrasado' : 'Pendente'}
                                            </button>
                                        </td>
                                        <td className={`py-4 px-2 text-right font-semibold text-sm whitespace-nowrap ${tx.type === 'entrada' ? 'text-green-700' : 'text-red-600'}`}>{tx.type === 'saida' && '-'}{formatCurrency(tx.amount)}</td>
                                    </tr>
                                 );
                            })}
                        </tbody>
                    </table>
                     {filteredTransactions.length === 0 && (<div className="text-center py-10 text-gray-500"><p>Nenhuma transação encontrada para os filtros selecionados.</p></div>)}
                </div>
            </div>
             {confirmAction && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 backdrop-blur-sm">
                    <div className="bg-white rounded-lg shadow-2xl p-6 w-full max-w-sm border border-gray-100 transform transition-all scale-100">
                        <h3 className="text-lg font-bold text-gray-900 text-center mb-2">Confirmar Alteração</h3>
                        <p className="text-gray-600 text-center mb-6">
                            Deseja mudar este lançamento para <br/>
                            <span className="font-bold text-black">
                                {confirmAction.currentStatus === 'completed'
                                    ? 'PENDENTE'
                                    : (confirmAction.type === 'entrada' ? 'RECEBIDO' : 'PAGO')}
                            </span>?
                        </p>
                        <div className="flex justify-center gap-3">
                            <button
                                onClick={() => setConfirmAction(null)}
                                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 font-medium transition-colors"
                            >
                                Não
                            </button>
                            <button
                                onClick={() => {
                                    onStatusToggle(confirmAction.id);
                                    setConfirmAction(null);
                                }}
                                className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 font-medium transition-colors"
                            >
                                Sim
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default RelatoriosAvancados;