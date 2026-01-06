
import React, { useState, useEffect, useCallback } from 'react';
import { addMonths, parseISO, format } from 'date-fns';
import type { PaymentMethod, Wallet, ManualTransaction, Attachment } from '../../types';
import { TRANSACTION_CATEGORIES } from '../../constants';

interface TransactionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (transaction: (Omit<ManualTransaction, 'id'> | ManualTransaction) | (Omit<ManualTransaction, 'id'> | ManualTransaction)[]) => void;
    onDelete: (transactionId: string) => void;
    wallets: Wallet[];
    editingData: ManualTransaction | null;
}

const paymentMethods: PaymentMethod[] = ['Pix', 'Boleto', 'Cartão de Crédito', 'Dinheiro'];

// Helper function to correctly add months to a date, avoiding overflow issues.
// E.g., Jan 31 + 1 month = Feb 28, not Mar 3.
function adicionarMesesMantendoDia(dataInicial: Date, mesesParaAdicionar: number): Date {
  const dataFutura = new Date(dataInicial);
  const diaOriginal = dataInicial.getDate();
  
  dataFutura.setDate(1); 
  dataFutura.setMonth(dataFutura.getMonth() + mesesParaAdicionar);
  
  const ultimoDiaDoMes = new Date(
    dataFutura.getFullYear(), 
    dataFutura.getMonth() + 1, 
    0
  ).getDate();
  
  dataFutura.setDate(Math.min(diaOriginal, ultimoDiaDoMes));
  
  return dataFutura;
}

const TransactionModal: React.FC<TransactionModalProps> = ({ isOpen, onClose, onSave, onDelete, wallets, editingData }) => {
    // Common fields
    const [type, setType] = useState<'entrada' | 'saida'>('saida');
    const [description, setDescription] = useState(''); // Optional memo field
    const [date, setDate] = useState(new Date().toISOString().substring(0, 10)); // Due/Cash Date
    const [competenceDate, setCompetenceDate] = useState(new Date().toISOString().substring(0, 10)); // Issue/Accrual Date
    
    // Hierarchical Category States
    const [primaryCategory, setPrimaryCategory] = useState('');
    const [secondaryCategory, setSecondaryCategory] = useState('');
    const [isCustomSubcategory, setIsCustomSubcategory] = useState(false);

    const [walletId, setWalletId] = useState(wallets.length > 0 ? wallets[0].id : '');
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pix');
    
    // Single vs Installment
    const [isInstallment, setIsInstallment] = useState(false);
    const [installments, setInstallments] = useState<number | ''>(2);
    
    // Recurring Transaction
    const [isRecurring, setIsRecurring] = useState(false);
    const [recurrenceCount, setRecurrenceCount] = useState<number | ''>(12);

    // Field states
    const [singleAmount, setSingleAmount] = useState<number | ''>('');
    const [totalExpenseAmount, setTotalExpenseAmount] = useState<number | ''>(''); // For 'saida' installments
    const [totalSaleAmount, setTotalSaleAmount] = useState<number | ''>(''); // For 'entrada' installments (gross)
    const [netSaleAmount, setNetSaleAmount] = useState<number | ''>(''); // For 'entrada' installments (net)
    
    // Attachments
    const [attachments, setAttachments] = useState<Attachment[]>([]);

    // Delete confirmation state
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

    const resetForm = () => {
        const initialType = 'saida';
        const todayStr = new Date().toISOString().substring(0, 10);
        setType(initialType);
        setDescription('');
        setDate(todayStr);
        setCompetenceDate(todayStr);
        
        const initialPrimaryCats = Object.keys(TRANSACTION_CATEGORIES[initialType]);
        const initialPrimary = initialPrimaryCats.length > 0 ? initialPrimaryCats[0] : '';
        setPrimaryCategory(initialPrimary);
        
        const initialSecondaryCats = initialPrimary ? TRANSACTION_CATEGORIES[initialType][initialPrimary] : [];
        setSecondaryCategory(initialSecondaryCats.length > 0 ? initialSecondaryCats[0] : '');
        setIsCustomSubcategory(false);

        setWalletId(wallets.length > 0 ? wallets[0].id : '');
        setPaymentMethod('Pix');
        
        setIsInstallment(false);
        setInstallments(2);
        
        setIsRecurring(false);
        setRecurrenceCount(12);

        setSingleAmount('');
        setTotalExpenseAmount('');
        setTotalSaleAmount('');
        setNetSaleAmount('');
        setAttachments([]);
    }
    
    useEffect(() => {
        if (isOpen) {
            setIsConfirmingDelete(false);
            if (editingData) {
                // --- EDIT MODE ---
                setType(editingData.type);
                setSingleAmount(editingData.amount);
                setDate(editingData.date);
                setCompetenceDate(editingData.competenceDate || editingData.date);
                setWalletId(editingData.walletId);
                setPaymentMethod(editingData.paymentMethod);
                setIsInstallment(false);
                setIsRecurring(false);
                setAttachments(editingData.attachments || []);
                
                // --- Category & Description Logic ---
                const allPrimaryCats = TRANSACTION_CATEGORIES[editingData.type];
                const savedCategory = editingData.category;
                const savedDescription = editingData.description;

                // Extract memo, which is text in parentheses at the end of the description
                const memoMatch = savedDescription.match(/\(([^)]+)\)$/);
                const memo = memoMatch ? memoMatch[1] : '';
                setDescription(memo);

                let found = false;

                // 1. New Model Check: The `category` field holds a known subcategory.
                for (const primary in allPrimaryCats) {
                    if (allPrimaryCats[primary].includes(savedCategory)) {
                        setPrimaryCategory(primary);
                        setSecondaryCategory(savedCategory);
                        setIsCustomSubcategory(false);
                        found = true;
                        break;
                    }
                }
                
                // 2. Legacy Model Check: The `category` field holds a primary category,
                // and the `description` field (without memo) holds the subcategory.
                if (!found && allPrimaryCats[savedCategory]) {
                    const primaryCat = savedCategory;
                    const subcategoryFromDesc = savedDescription.replace(/\s*\([^)]*\)$/, '').trim();

                    setPrimaryCategory(primaryCat);
                    setSecondaryCategory(subcategoryFromDesc);
                    
                    if (allPrimaryCats[primaryCat].includes(subcategoryFromDesc)) {
                        setIsCustomSubcategory(false);
                    } else {
                        setIsCustomSubcategory(true);
                    }
                    found = true;
                }

                // 3. Fallback: It's a custom subcategory saved in the `category` field.
                if (!found) {
                    const fallbackPrimary = Object.keys(allPrimaryCats)[0] || '';
                    setPrimaryCategory(fallbackPrimary);
                    setSecondaryCategory(savedCategory);
                    setIsCustomSubcategory(true);
                }

            } else {
                // --- NEW MODE ---
                resetForm();
            }
        }
    }, [editingData, isOpen]);
    
    // Cleanup object URLs on unmount/close
    useEffect(() => {
        return () => {
            attachments.forEach(file => URL.revokeObjectURL(file.url));
        };
    }, [attachments]);
    
    useEffect(() => {
        if (!isOpen || editingData || isCustomSubcategory) return;

        const primaryOptions = Object.keys(TRANSACTION_CATEGORIES[type] || {});
        if (!primaryOptions.includes(primaryCategory)) {
            const newPrimary = primaryOptions[0] || '';
            setPrimaryCategory(newPrimary);
            
            const secondaryOptions = newPrimary ? TRANSACTION_CATEGORIES[type][newPrimary] : [];
            setSecondaryCategory(secondaryOptions[0] || '');
        }

    }, [type, isOpen, editingData, primaryCategory]);

    useEffect(() => {
        if (!isOpen || editingData || isCustomSubcategory) return;
        
        const secondaryOptions = primaryCategory ? TRANSACTION_CATEGORIES[type][primaryCategory] || [] : [];
        if (!secondaryOptions.includes(secondaryCategory)) {
           setSecondaryCategory(secondaryOptions[0] || '');
        }

    }, [primaryCategory, isOpen, editingData]);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
            // FIX: Explicitly type 'file' as File to prevent TypeScript from inferring it as 'unknown'.
            const newFiles = Array.from(event.target.files).map((file: File) => ({
                id: `${file.name}-${file.lastModified}`,
                name: file.name,
                url: URL.createObjectURL(file),
                type: file.type,
                file: file
            }));
            setAttachments(prev => [...prev, ...newFiles]);
        }
    };
    
    const handleRemoveAttachment = (id: string) => {
        const attachmentToRemove = attachments.find(att => att.id === id);
        if (attachmentToRemove) {
            URL.revokeObjectURL(attachmentToRemove.url);
        }
        setAttachments(prev => prev.filter(att => att.id !== id));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!secondaryCategory || !walletId) {
            alert("Todos os campos, incluindo categoria e subcategoria, são obrigatórios.");
            return;
        }
        
        const coreDescription = secondaryCategory;
        const memo = description;
        const finalDescription = memo ? `${coreDescription} (${memo})` : coreDescription;
        const finalCategory = secondaryCategory; // FIX: Save the subcategory to the category field
        const finalAttachments = attachments.map(({ file, ...rest }) => rest); // Remove the File object before saving

        if (isRecurring && !editingData && recurrenceCount && recurrenceCount > 0) {
            if (!singleAmount) { alert("O valor da recorrência é obrigatório."); return; }
            const transactionsToCreate: Omit<ManualTransaction, 'id'>[] = [];
            const baseDate = parseISO(date);
            const baseCompetenceDate = parseISO(competenceDate);

            for (let i = 0; i < Number(recurrenceCount); i++) {
                const futureDate = addMonths(baseDate, i);
                const futureCompetenceDate = addMonths(baseCompetenceDate, i);
                
                const txDescription = Number(recurrenceCount) > 1 
                    ? `${coreDescription} (${i + 1}/${recurrenceCount})${memo ? ` - ${memo}` : ''}`
                    : finalDescription;

                transactionsToCreate.push({
                    type,
                    description: txDescription,
                    amount: Number(singleAmount),
                    date: format(futureDate, 'yyyy-MM-dd'),
                    competenceDate: format(futureCompetenceDate, 'yyyy-MM-dd'),
                    category: finalCategory,
                    walletId,
                    paymentMethod,
                    isRecurring: false, // Each is an independent transaction
                    attachments: i === 0 ? finalAttachments : [], // Attachments only on the first one
                });
            }
            onSave(transactionsToCreate);
        } else if (isInstallment && !editingData && installments && installments > 1) {
            const transactionsToCreate: Omit<ManualTransaction, 'id'>[] = [];
            const baseDate = new Date(date + 'T00:00:00');

            for (let i = 0; i < installments; i++) {
                const installmentDate = adicionarMesesMantendoDia(baseDate, i);

                let installmentAmount = 0;
                if (type === 'saida') {
                    if (!totalExpenseAmount) { alert("Valor total da compra é obrigatório."); return; }
                    installmentAmount = Number(totalExpenseAmount) / installments;
                } else { // entrada
                    if (!netSaleAmount) { alert("Valor líquido a receber é obrigatório."); return; }
                    installmentAmount = Number(netSaleAmount) / installments;
                }

                transactionsToCreate.push({
                    type,
                    description: `${finalDescription} (${i + 1}/${installments})`,
                    amount: parseFloat(installmentAmount.toFixed(2)),
                    date: installmentDate.toISOString().substring(0, 10),
                    competenceDate: competenceDate, // Competence date is the same for all installments
                    category: finalCategory,
                    walletId,
                    paymentMethod,
                    isRecurring: false,
                    attachments: i === 0 ? finalAttachments : [],
                });
            }
            onSave(transactionsToCreate);
        } else {
             if (!singleAmount) { alert("O valor é obrigatório."); return; }
             const transaction: Omit<ManualTransaction, 'id'> | ManualTransaction = {
                type,
                description: finalDescription,
                amount: Number(singleAmount),
                date,
                competenceDate,
                category: finalCategory,
                walletId,
                paymentMethod,
                isRecurring: editingData ? editingData.isRecurring : false,
                attachments: finalAttachments,
             };
             if (editingData) {
                (transaction as ManualTransaction).id = editingData.id;
             }
             onSave(transaction);
        }
        onClose();
    };
    
    const primaryOptions = Object.keys(TRANSACTION_CATEGORIES[type] || {});
    const secondaryOptions = primaryCategory ? TRANSACTION_CATEGORIES[type][primaryCategory] || [] : [];

    if (!isOpen) {
        return null;
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl p-6 sm:p-8 w-full max-w-lg max-h-full overflow-y-auto" onClick={e => e.stopPropagation()}>
                <form onSubmit={handleSubmit}>
                    <div className="flex justify-between items-center border-b pb-4">
                        <h2 className="text-2xl font-bold font-montserrat text-black">{editingData ? 'Editar Lançamento' : 'Novo Lançamento'}</h2>
                        <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>

                    <div className="mt-6">
                        <div className="grid grid-cols-2 gap-4">
                            <button type="button" onClick={() => setType('saida')} className={`py-3 rounded-lg font-bold text-lg transition-colors ${type === 'saida' ? 'bg-red-500 text-white shadow-md' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>
                                Saída
                            </button>
                            <button type="button" onClick={() => setType('entrada')} className={`py-3 rounded-lg font-bold text-lg transition-colors ${type === 'entrada' ? 'bg-green-600 text-white shadow-md' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>
                                Entrada
                            </button>
                        </div>

                        <div className="mt-6 space-y-4 text-black">
                             <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="primaryCategory" className="block text-sm font-medium">Categoria</label>
                                    <select id="primaryCategory" value={primaryCategory} onChange={e => setPrimaryCategory(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm">
                                        {primaryOptions.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                    </select>
                                </div>
                                 <div>
                                    <div className="flex justify-between items-center">
                                        <label htmlFor="secondaryCategory" className="block text-sm font-medium">Subcategoria</label>
                                        {primaryCategory && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsCustomSubcategory(!isCustomSubcategory);
                                                    setSecondaryCategory('');
                                                }}
                                                className={`text-xs font-bold transition-colors ${isCustomSubcategory ? 'text-gray-500 hover:text-gray-700' : 'text-[#72BF03] hover:text-green-700'} hover:underline`}
                                            >
                                                {isCustomSubcategory ? "Voltar para Lista" : "+ Nova"}
                                            </button>
                                        )}
                                    </div>
                                    {isCustomSubcategory ? (
                                        <input
                                            type="text"
                                            value={secondaryCategory}
                                            onChange={(e) => setSecondaryCategory(e.target.value)}
                                            placeholder="Ex: Novo Fornecedor"
                                            required
                                            className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm"
                                        />
                                    ) : (
                                        <select 
                                            id="secondaryCategory" 
                                            value={secondaryCategory} 
                                            onChange={e => setSecondaryCategory(e.target.value)} 
                                            disabled={!primaryCategory} 
                                            required
                                            className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm disabled:bg-gray-50"
                                        >
                                            <option value="" disabled>Selecione...</option>
                                            {secondaryOptions.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                        </select>
                                    )}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="description" className="block text-sm font-medium">Descrição (Opcional)</label>
                                <input type="text" id="description" value={description} onChange={e => setDescription(e.target.value)} placeholder="Detalhe adicional, ex: 'NF 1234'" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                            </div>
                            
                            {/* --- RECURRENCE & INSTALLMENT TOGGLES --- */}
                            <div className="grid grid-cols-2 gap-4 pt-2">
                                <div className="flex items-center">
                                    <input id="installment-check" type="checkbox" checked={isInstallment} onChange={e => setIsInstallment(e.target.checked)} disabled={!!editingData || isRecurring} className="h-4 w-4 text-[#72BF03] border-gray-300 rounded focus:ring-[#72BF03] disabled:bg-gray-200 disabled:cursor-not-allowed" />
                                    <label htmlFor="installment-check" className={`ml-2 block text-sm ${editingData || isRecurring ? 'text-gray-400' : 'text-gray-900'}`}>{type === 'saida' ? 'Compra Parcelada?' : 'Venda Parcelada?'}</label>
                                </div>
                                <div className="flex items-center">
                                    <input id="recurring-check" type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} disabled={!!editingData || isInstallment} className="h-4 w-4 text-[#72BF03] border-gray-300 rounded focus:ring-[#72BF03] disabled:bg-gray-200 disabled:cursor-not-allowed" />
                                    <label htmlFor="recurring-check" className={`ml-2 block text-sm ${editingData || isInstallment ? 'text-gray-400' : 'text-gray-900'}`}>Lançamento Recorrente?</label>
                                </div>
                            </div>
                            
                            {isInstallment && !editingData ? (
                                <div className="p-4 bg-gray-50 rounded-lg border space-y-4">
                                    <div className="grid grid-cols-3 gap-4">
                                         <div>
                                            <label htmlFor="installments" className="block text-sm font-medium">Qtd Parcelas</label>
                                            <input type="number" id="installments" value={installments} onChange={e => setInstallments(parseInt(e.target.value, 10))} required min="2" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                        <div>
                                            <label htmlFor="competenceDate" className="block text-sm font-medium">Data da Compra</label>
                                            <input type="date" id="competenceDate" value={competenceDate} onChange={e => setCompetenceDate(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                         <div>
                                            <label htmlFor="date" className="block text-sm font-medium">1º Vencimento</label>
                                            <input type="date" id="date" value={date} onChange={e => setDate(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                    </div>
                                    {type === 'saida' ? (
                                        <div>
                                            <label htmlFor="totalExpenseAmount" className="block text-sm font-medium">Valor Total da Compra (R$)</label>
                                            <input type="number" id="totalExpenseAmount" value={totalExpenseAmount} onChange={e => setTotalExpenseAmount(parseFloat(e.target.value))} required placeholder="3000.00" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="totalSaleAmount" className="block text-sm font-medium">Valor Total da Venda (R$)</label>
                                                <input type="number" id="totalSaleAmount" value={totalSaleAmount} onChange={e => setTotalSaleAmount(parseFloat(e.target.value))} placeholder="1250.00" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                            </div>
                                            <div>
                                                <label htmlFor="netSaleAmount" className="block text-sm font-medium">Valor Líquido a Receber (R$)</label>
                                                <input type="number" id="netSaleAmount" value={netSaleAmount} onChange={e => setNetSaleAmount(parseFloat(e.target.value))} required placeholder="1190.00" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : isRecurring && !editingData ? (
                                <div className="p-4 bg-gray-50 rounded-lg border space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="recurrenceCount" className="block text-sm font-medium">Repetir por (meses)</label>
                                            <input type="number" id="recurrenceCount" value={recurrenceCount} onChange={e => setRecurrenceCount(parseInt(e.target.value, 10))} required min="1" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                        <div>
                                            <label htmlFor="singleAmount" className="block text-sm font-medium">Valor Mensal (R$)</label>
                                            <input type="number" id="singleAmount" value={singleAmount} onChange={e => setSingleAmount(parseFloat(e.target.value))} required placeholder="4500.00" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                    </div>
                                     <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="competenceDate" className="block text-sm font-medium">1ª Data (Competência)</label>
                                            <input type="date" id="competenceDate" value={competenceDate} onChange={e => setCompetenceDate(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                        <div>
                                            <label htmlFor="date" className="block text-sm font-medium">1ª Data (Caixa/Venc.)</label>
                                            <input type="date" id="date" value={date} onChange={e => setDate(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div>
                                        <label htmlFor="singleAmount" className="block text-sm font-medium">Valor (R$)</label>
                                        <input type="number" id="singleAmount" value={singleAmount} onChange={e => setSingleAmount(parseFloat(e.target.value))} required placeholder="1250.00" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="competenceDate" className="block text-sm font-medium text-gray-700">Data Emissão / Compra</label>
                                            <input
                                                type="date"
                                                id="competenceDate"
                                                value={competenceDate}
                                                onChange={(e) => setCompetenceDate(e.target.value)}
                                                className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="date" className="block text-sm font-medium text-gray-700">Data Vencimento / Pagamento</label>
                                            <input
                                                type="date"
                                                id="date"
                                                value={date}
                                                onChange={(e) => setDate(e.target.value)}
                                                className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm"
                                                required
                                            />
                                        </div>
                                    </div>
                                </>
                            )}
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="wallet" className="block text-sm font-medium">Conta de Origem/Destino</label>
                                    <select id="wallet" value={walletId} onChange={e => setWalletId(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm">
                                        <option value="" disabled>Selecione...</option>
                                        {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="paymentMethod" className="block text-sm font-medium">Forma de Pagamento</label>
                                    <select id="paymentMethod" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm">
                                        {paymentMethods.map(method => <option key={method} value={method}>{method}</option>)}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                     {/* ATTACHMENTS SECTION */}
                    <div className="mt-6 pt-6 border-t">
                        <label className="block text-sm font-medium text-black mb-2">Comprovantes / Anexos</label>
                        <div className="flex flex-col gap-3">
                            <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                    <svg className="w-8 h-8 mb-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
                                    <p className="text-sm text-gray-500"><span className="font-semibold">Clique para enviar</span> ou arraste</p>
                                    <p className="text-xs text-gray-500">PDF, PNG, JPG (Max. 5MB)</p>
                                </div>
                                <input type="file" className="hidden" multiple accept="image/*,.pdf" onChange={handleFileChange} />
                            </label>

                            {attachments.length > 0 && (
                                <ul className="grid grid-cols-1 gap-2">
                                    {attachments.map((file) => (
                                        <li key={file.id} className="flex items-center justify-between p-2 bg-white border border-gray-200 rounded-md shadow-sm">
                                            <div className="flex items-center truncate">
                                                <svg className="w-5 h-5 text-blue-500 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg>
                                                <a href={file.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline truncate" title={file.name}>
                                                    {file.name}
                                                </a>
                                            </div>
                                            <button type="button" onClick={() => handleRemoveAttachment(file.id)} className="text-gray-400 hover:text-red-500 p-1">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>

                    <div className="mt-8 pt-6 border-t flex items-center justify-between">
                        <div>
                            {editingData && (
                                isConfirmingDelete ? (
                                    <button 
                                        type="button"
                                        onClick={() => { if (editingData) { onDelete(editingData.id); onClose(); } }} 
                                        className="bg-red-50 text-red-600 border border-red-200 px-4 py-2 rounded-md text-sm font-bold hover:bg-red-100 transition-all shadow-sm whitespace-nowrap"
                                    >
                                        Confirmar Exclusão?
                                    </button>
                                ) : (
                                    <button 
                                        type="button"
                                        onClick={() => setIsConfirmingDelete(true)} 
                                        className="text-gray-400 hover:text-red-600 text-sm font-medium transition-colors hover:underline px-2"
                                    >
                                        Excluir Lançamento
                                    </button>
                                )
                            )}
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="bg-gray-100 text-gray-700 px-6 py-2 rounded-lg font-bold hover:bg-gray-200 transition-colors"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="bg-[#72BF03] text-white px-6 py-2 rounded-lg font-bold hover:bg-[#5da002] transition-colors shadow-sm"
                            >
                                {editingData ? 'Salvar Alterações' : 'Salvar Lançamento'}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default TransactionModal;
