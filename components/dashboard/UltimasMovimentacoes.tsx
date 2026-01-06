import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import Card from '../shared/Card';
import type { ManualTransaction } from '../../types';
import { getTransactionStatus, type ReportStatus } from '../../utils/filterLogic';

type jsPDFWithAutoTable = jsPDF & {
  autoTable: (options: any) => jsPDF;
};

const dateFilterOptions = {
    "today": "Hoje",
    "7": "Últimos 7 dias",
    "15": "Últimos 15 dias",
    "30": "Últimos 30 dias",
    "60": "Últimos 60 dias",
    "90": "Últimos 90 dias",
    "180": "Últimos 180 dias",
    "270": "Últimos 270 dias",
    "360": "Últimos 360 dias",
    "all": "Todo o Período"
};

const statusLabelMap: Record<ReportStatus, string> = {
    pending: 'Pendente',
    overdue: 'Atrasado',
    completed: 'Realizado'
};

interface UltimasMovimentacoesProps {
    transactions: ManualTransaction[];
    onEditTransaction: (transaction: ManualTransaction) => void;
    onDelete: (id: string) => void;
    onStatusToggle: (id: string) => void;
}

type FilterMode = 'todos' | 'recebidos' | 'pagos' | 'pendentes';

const filterModeLabels: Record<FilterMode, string> = {
    todos: 'Todas as Movimentações',
    recebidos: 'Recebimentos Realizados (Entradas)',
    pagos: 'Pagamentos Realizados (Saídas)',
    pendentes: 'Movimentações Pendentes'
};

const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const UltimasMovimentacoes: React.FC<UltimasMovimentacoesProps> = ({ transactions, onEditTransaction, onDelete, onStatusToggle }) => {
    const [dateFilter, setDateFilter] = useState('all');
    const [filterMode, setFilterMode] = useState<FilterMode>('todos');
    const [confirmAction, setConfirmAction] = useState<{ id: string, type: 'entrada' | 'saida', currentStatus: ReportStatus } | null>(null);


    const filteredTransactions = useMemo(() => {
        const sortedByDate = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        
        const dateFiltered = (() => {
            if (dateFilter === 'all') return sortedByDate;
            const today = new Date();
            const startDate = new Date();
            if (dateFilter === 'today') {
                startDate.setHours(0, 0, 0, 0);
            } else {
                startDate.setDate(today.getDate() - parseInt(dateFilter, 10));
            }
            return sortedByDate.filter(tx => {
                const txDate = new Date(tx.date + 'T00:00:00');
                return txDate >= startDate && txDate <= today;
            });
        })();

        if (filterMode === 'todos') return dateFiltered;

        return dateFiltered.filter(tx => {
            const status = getTransactionStatus(tx);
            switch (filterMode) {
                case 'recebidos':
                    return tx.type === 'entrada' && status === 'completed';
                case 'pagos':
                    return tx.type === 'saida' && status === 'completed';
                case 'pendentes':
                    return status === 'pending' || status === 'overdue';
                default:
                    return true;
            }
        });
    }, [transactions, dateFilter, filterMode]);

    const summaryTotals = useMemo(() => {
        return filteredTransactions.reduce((acc, tx) => {
            const status = getTransactionStatus(tx);
            if (status === 'pending' || status === 'overdue') {
                if (tx.type === 'entrada') acc.aReceber += tx.amount;
                else acc.aPagar += tx.amount;
            } else { // completed
                if (tx.type === 'entrada') acc.recebido += tx.amount;
                else acc.pago += tx.amount;
            }
            return acc;
        }, { aReceber: 0, aPagar: 0, recebido: 0, pago: 0 });
    }, [filteredTransactions]);

    const handlePrint = () => {
        const printContent = document.getElementById('printable-table-container');
        if (!printContent) {
            alert("Erro: Container da tabela de relatório não encontrado para impressão.");
            return;
        }
    
        const printWindow = window.open('', '_blank', 'height=600,width=800');
        if (printWindow) {
            printWindow.document.write(`
                <html>
                    <head>
                        <title>Relatório de Movimentações - Sow Brand</title>
                        <script src="https://cdn.tailwindcss.com"></script>
                        <style>
                            @page { size: landscape; margin: 10mm; }
                            body { font-family: 'Helvetica', sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; margin: 0; padding: 0; }
                            .print-wrapper { padding: 0 10mm; }
                            .no-print, .actions-column { display: none !important; }
                            .report-header { margin-bottom: 15px; }
                            .report-header h1 { font-size: 18px; font-weight: bold; }
                            .report-header p { font-size: 12px; color: #555; }
                            table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 10px; }
                            th { background-color: #72BF03 !important; color: white !important; font-weight: bold; padding: 6px; text-align: left; border-bottom: 1px solid #ddd; }
                            td { padding: 6px; border-bottom: 1px solid #eee; vertical-align: top; color: #333; }
                            tbody tr:nth-child(even) { background-color: #f9fafb !important; }
                            th:nth-child(1), td:nth-child(1) { width: 10%; }
                            th:nth-child(2), td:nth-child(2) { width: 40%; white-space: normal; word-wrap: break-word; }
                            th:nth-child(3), td:nth-child(3) { width: 20%; white-space: normal; word-wrap: break-word; }
                            th:nth-child(4), td:nth-child(4) { width: 15%; text-align: center; }
                            th:nth-child(5), td:nth-child(5) { width: 15%; text-align: right; font-weight: bold; }
                            .print-footer { position: fixed; bottom: 0; left: 10mm; right: 10mm; text-align: center; font-size: 9px; color: #666; border-top: 1px solid #ddd; padding: 5px 0; background: white; }
                        </style>
                    </head>
                    <body>
                        <div class="print-wrapper">
                            <div class="report-header"><h1>Relatório de Movimentações</h1><p>Período: ${dateFilterOptions[dateFilter as keyof typeof dateFilterOptions]}</p></div>
                            ${printContent.innerHTML}
                        </div>
                        <div class="print-footer">Copyright © ${new Date().getFullYear()} Sow Brand – Todos os direitos reservados.</div>
                    </body>
                </html>
            `);
            printWindow.document.close();
            setTimeout(() => { printWindow.focus(); printWindow.print(); }, 1000);
        } else {
            alert("Por favor, habilite pop-ups para imprimir o relatório.");
        }
    };

    const handleExportPDF = () => {
        const doc = new jsPDF('p', 'mm', 'a4') as jsPDFWithAutoTable;
        const filterLabel = filterModeLabels[filterMode];
        const dateLabel = dateFilterOptions[dateFilter as keyof typeof dateFilterOptions];
        const leftMargin = 14;
        const valueMargin = 80;
        let yPos = 20;

        // Header
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text('Relatório de Movimentações - Sow Brand', leftMargin, yPos);
        yPos += 8;

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100);
        doc.text(`Filtro Aplicado: ${filterLabel} | Período: ${dateLabel}`, leftMargin, yPos);
        yPos += 12;

        // Summary Title
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text('Resumo do Filtro', leftMargin, yPos);
        yPos += 8;

        // Helper to write a summary line with aligned, colored values
        const writeSummaryLine = (label: string, value: number, isNegative: boolean) => {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            
            // Write Label (Black)
            doc.setTextColor(0, 0, 0);
            doc.text(label, leftMargin, yPos);

            // Set color for value
            if (isNegative) {
                doc.setTextColor(220, 38, 38); // Red for outflows
            } else {
                doc.setTextColor(22, 163, 74); // Green for inflows
            }
            
            doc.text(formatCurrency(value), valueMargin, yPos);
            yPos += 7; // Increment Y for the next line
        };

        // Render Summary Lines
        writeSummaryLine("Total a Receber (Futuro):", summaryTotals.aReceber, false);
        writeSummaryLine("Total a Pagar (Futuro):", summaryTotals.aPagar, true);
        writeSummaryLine("Total Recebido (Realizado):", summaryTotals.recebido, false);
        writeSummaryLine("Total Pago (Realizado):", summaryTotals.pago, true);

        // Table
        doc.autoTable({
            head: [['Data', 'Descrição', 'Categoria', 'Status', 'Valor']],
            body: filteredTransactions.map(tx => [
                new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR'),
                tx.description,
                tx.category,
                statusLabelMap[getTransactionStatus(tx)],
                formatCurrency(tx.type === 'entrada' ? tx.amount : -tx.amount)
            ]),
            startY: yPos + 5, // Start table after the summary block
            theme: 'grid',
            headStyles: { fillColor: '#72BF03', textColor: [255, 255, 255], fontStyle: 'bold' },
            styles: { fontSize: 8 },
            columnStyles: { 4: { halign: 'right' } }
        });

        doc.save(`relatorio_movimentacoes_${filterMode}.pdf`);
    };

    const handleExportExcel = () => {
        const filterLabel = filterModeLabels[filterMode];
        const dateLabel = dateFilterOptions[dateFilter as keyof typeof dateFilterOptions];

        // Prepare data with reordered and correctly typed columns
        const dataToExport = filteredTransactions.map(tx => [
            new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR'), // A: Data
            tx.description,                                             // B: Descrição
            tx.category,                                                // C: Categoria
            tx.type === 'entrada' ? 'Entrada' : 'Saída',                // D: Tipo
            tx.type === 'entrada' ? tx.amount : -tx.amount,             // E: Valor (as a number)
            statusLabelMap[getTransactionStatus(tx)],                   // F: Status
        ]);

        const headerRow = ["Data", "Descrição", "Categoria", "Tipo", "Valor", "Status"];

        // Construct the full sheet data including summary
        const finalData = [
            ["Relatório de Movimentações - Sow Brand"],
            [`Filtro: ${filterLabel} | Período: ${dateLabel}`],
            [], // Spacer
            ["Resumo do Filtro"],
            ["Previsto (A Pagar)", "Previsto (A Receber)", "Realizado (Pago)", "Realizado (Recebido)"],
            [summaryTotals.aPagar, summaryTotals.aReceber, summaryTotals.pago, summaryTotals.recebido],
            [], // Spacer
            headerRow,
            ...dataToExport
        ];

        // Create worksheet from the full data array
        const worksheet = XLSX.utils.aoa_to_sheet(finalData);

        // Set Column Widths (in characters)
        worksheet['!cols'] = [
            { wch: 15 }, // A: Data
            { wch: 50 }, // B: Descrição
            { wch: 30 }, // C: Categoria
            { wch: 15 }, // D: Tipo
            { wch: 20 }, // E: Valor
            { wch: 15 }  // F: Status
        ];

        // Apply currency formatting to the 'Valor' column (E)
        const summaryHeaderRows = 8; // Number of rows before the main data table starts
        for (let i = summaryHeaderRows; i < finalData.length; i++) {
            const cellAddress = { c: 4, r: i }; // Column E (index 4)
            const cellRef = XLSX.utils.encode_cell(cellAddress);
            if (worksheet[cellRef]) {
                worksheet[cellRef].t = 'n'; // Set cell type to 'number'
                worksheet[cellRef].z = 'R$ #,##0.00;[Red]-R$ #,##0.00'; // Set number format (R$ for positive, Red-R$ for negative)
            }
        }
        
        // Apply currency formatting to summary values as well
        const summaryValueCells = ['A6', 'B6', 'C6', 'D6'];
        summaryValueCells.forEach(cellRef => {
            if (worksheet[cellRef]) {
                worksheet[cellRef].t = 'n';
                worksheet[cellRef].z = 'R$ #,##0.00';
            }
        });

        // Create and download workbook
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Movimentações');
        XLSX.writeFile(workbook, `movimentacoes_${filterMode}.xlsx`);
    };

    return (
        <Card>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center mb-4">
                <div>
                    <h3 className="text-lg font-semibold font-montserrat text-[#000000] mb-2 sm:mb-0">Últimas Movimentações</h3>
                </div>
                <div className="flex items-center gap-2 no-print">
                    <select value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="bg-white text-gray-900 border-gray-300 rounded-lg shadow-sm text-sm focus:ring-[#72BF03] focus:border-[#72BF03]">
                        {Object.entries(dateFilterOptions).map(([value, label]) => (<option key={value} value={value}>{label}</option>))}
                    </select>
                    <button type="button" onClick={handlePrint} className="border border-gray-700 text-gray-700 font-bold py-2 px-4 rounded-lg hover:bg-gray-100 transition-colors text-sm flex items-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                        Imprimir
                    </button>
                    <button onClick={handleExportPDF} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md transition-colors text-sm font-bold shadow-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                        Baixar PDF
                    </button>
                    <button onClick={handleExportExcel} className="flex items-center gap-2 bg-[#1D6F42] hover:bg-[#145231] text-white px-4 py-2 rounded-md transition-colors text-sm font-bold shadow-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                        Baixar XLSX
                    </button>
                </div>
            </div>

            <div className="flex gap-2 mb-4 overflow-x-auto pb-2 no-print">
                {[ { id: 'todos', label: 'Todos' }, { id: 'recebidos', label: 'Recebidos (Entrada)', activeColor: 'bg-green-600' }, { id: 'pagos', label: 'Pagos (Saída)', activeColor: 'bg-red-600' }, { id: 'pendentes', label: 'Pendentes' } ].map((filter) => (
                    <button key={filter.id} onClick={() => setFilterMode(filter.id as FilterMode)} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${ filterMode === filter.id ? (filter.activeColor || 'bg-black') + ' text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200' }`}>
                        {filter.label}
                    </button>
                ))}
            </div>

            <div id="printable-table-container" className="w-full overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                        <tr>
                            <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900">Data</th>
                            <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Descrição</th>
                            <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Categoria</th>
                            <th scope="col" className="px-3 py-3.5 text-center text-sm font-semibold text-gray-900">Status</th>
                            <th scope="col" className="relative py-3.5 pl-3 pr-4 text-right text-sm font-semibold text-gray-900">Valor</th>
                            <th scope="col" className="relative py-3.5 pl-3 pr-4 text-center text-sm font-semibold text-gray-900 no-print actions-column">Ações</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {filteredTransactions.map((tx) => {
                            const status = getTransactionStatus(tx);
                            return (
                                <tr key={tx.id}>
                                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm text-gray-500">{new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                                    <td className="px-3 py-4 text-sm text-gray-900 font-medium break-words">{tx.description}</td>
                                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{tx.category}</td>
                                    <td className="whitespace-nowrap px-3 py-4 text-center text-sm">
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
                                    <td className={`whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-bold ${tx.type === 'entrada' ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(tx.amount)}</td>
                                    <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-sm font-medium no-print actions-column">
                                        <div className="flex items-center justify-center">
                                            {tx.attachments && tx.attachments.length > 0 && (
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" title="Possui anexo(s)"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
                                            )}
                                            <button type="button" onClick={() => onEditTransaction(tx)} title="Editar" className="text-gray-500 hover:text-gray-800">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
                {filteredTransactions.length === 0 && (
                    <div className="text-center py-10 text-gray-500"><p>Nenhuma transação encontrada para os filtros selecionados.</p></div>
                )}
            </div>
             {confirmAction && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 backdrop-blur-sm">
                    <div className="bg-white rounded-lg shadow-2xl p-6 w-full max-w-sm border border-gray-100 transform transition-all scale-100">
                        <h3 className="text-lg font-bold text-gray-900 text-center mb-2">Alterar Status</h3>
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
        </Card>
    );
};

export default UltimasMovimentacoes;
