
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import type { Wallet, NFeData, ExpenseCategory, Tab, ManualTransaction, PaymentMethod } from '../../types';
import Card from '../shared/Card';
import { parseNFeXML } from '../../utils/xmlParsers';
import { TABS, TRANSACTION_CATEGORIES } from '../../constants';

interface NotasFiscaisProps {
    transactions: ManualTransaction[];
    wallets: Wallet[];
    onImportNFe: (nfeData: NFeData, category: string, walletId: string, description: string) => void;
    setActiveTab: (tab: Tab) => void;
    onUpdateInvoiceTransactions: (invoice: ManualTransaction) => void;
    onDeleteTransaction: (id: string) => void;
}

type Stage = 'upload' | 'preview' | 'loading' | 'done';

const paymentMethods: PaymentMethod[] = ['Pix', 'Boleto', 'Cartão de Crédito', 'Dinheiro'];

const NotasFiscais: React.FC<NotasFiscaisProps> = ({ transactions, wallets, onImportNFe, setActiveTab, onUpdateInvoiceTransactions, onDeleteTransaction }) => {
    const [stage, setStage] = useState<Stage>('upload');
    const [nfeData, setNfeData] = useState<NFeData | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Form fields for preview stage
    const [selectedWalletId, setSelectedWalletId] = useState<string>(wallets.length > 0 ? wallets[0].id : '');
    const [description, setDescription] = useState('');
    const [importPrimaryCategory, setImportPrimaryCategory] = useState<string>('Custo de Produção');
    const [importSecondaryCategory, setImportSecondaryCategory] = useState<string>('');
    const [isCustomImportSubcategory, setIsCustomImportSubcategory] = useState(false);

    // State for editing payment details
    const [editingTransaction, setEditingTransaction] = useState<ManualTransaction | null>(null);
    const [tempInstallments, setTempInstallments] = useState(1);
    const [tempPaymentMethod, setTempPaymentMethod] = useState<PaymentMethod>('Boleto');
    const [tempTotal, setTempTotal] = useState(0);
    const [tempFirstDate, setTempFirstDate] = useState('');
    const [tempPrimaryCategory, setTempPrimaryCategory] = useState('');
    const [tempSecondaryCategory, setTempSecondaryCategory] = useState('');
    const [isCustomSubcategory, setIsCustomSubcategory] = useState(false);


    useEffect(() => {
        if (stage === 'preview' && !isCustomImportSubcategory) {
            const subcategories = TRANSACTION_CATEGORIES.saida[importPrimaryCategory as keyof typeof TRANSACTION_CATEGORIES.saida] || [];
            setImportSecondaryCategory(subcategories[0] || '');
        }
    }, [importPrimaryCategory, stage, isCustomImportSubcategory]);


    const onDrop = useCallback((acceptedFiles: File[]) => {
        setError(null);
        setStage('loading');
        const file = acceptedFiles[0];
        if (!file) {
            setStage('upload');
            return;
        };

        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const xmlContent = reader.result as string;
                const parsedData = parseNFeXML(xmlContent);

                const isDuplicate = transactions.some(tx => tx.accessKey && tx.accessKey === parsedData.accessKey);
                if (isDuplicate) {
                    const nfeNumber = parsedData.accessKey.substring(25, 34);
                    setError(`A Nota Fiscal Nº ${nfeNumber} (de ${parsedData.issuerName}) já foi importada anteriormente.`);
                    setStage('upload');
                    return;
                }

                setNfeData(parsedData);
                setDescription(`NFe ${parsedData.accessKey.substring(34, 43)} - ${parsedData.issuerName}`);
                setStage('preview');
            } catch (e) {
                const errorMessage = e instanceof Error ? e.message : "Erro desconhecido ao processar XML.";
                setError(errorMessage);
                setStage('upload');
            }
        };
        reader.onerror = () => {
            setError("Não foi possível ler o arquivo.");
            setStage('upload');
        };
        reader.readAsText(file, 'UTF-8');
    }, [transactions]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'application/xml': ['.xml'], 'text/xml': ['.xml'] },
        maxFiles: 1,
    });

    const handleConfirmImport = () => {
        if (!nfeData || !importSecondaryCategory || !selectedWalletId || !description) {
            alert("Todos os campos de configuração, incluindo categoria e subcategoria, são obrigatórios.");
            return;
        }
        onImportNFe(nfeData, importSecondaryCategory, selectedWalletId, description);
        setStage('done');
        setTimeout(() => {
            resetState();
        }, 2000);
    };

    const resetState = () => {
        setStage('upload');
        setNfeData(null);
        setError(null);
        setSelectedWalletId(wallets.length > 0 ? wallets[0].id : '');
        setDescription('');
        setImportPrimaryCategory('Custo de Produção');
        setImportSecondaryCategory('');
        setIsCustomImportSubcategory(false);
    };

    const groupedNFeTransactions = useMemo(() => {
        const groups: Record<string, ManualTransaction[]> = {};
        transactions.filter(tx => tx.accessKey).forEach(tx => {
            if (!groups[tx.accessKey!]) {
                groups[tx.accessKey!] = [];
            }
            groups[tx.accessKey!].push(tx);
        });
        return Object.values(groups).sort((a, b) => new Date(b[0].date).getTime() - new Date(a[0].date).getTime());
    }, [transactions]);

    const handleEditClick = (invoiceGroup: ManualTransaction[]) => {
        if (!invoiceGroup || invoiceGroup.length === 0) return;

        const representativeTx = invoiceGroup[0];
        const totalAmount = invoiceGroup.reduce((sum, tx) => sum + tx.amount, 0);
        
        const invoiceSummary: ManualTransaction = {
            ...representativeTx,
            amount: totalAmount,
            installments: invoiceGroup.length
        };
        
        setEditingTransaction(invoiceSummary);
        setTempInstallments(invoiceSummary.installments || 1);
        setTempPaymentMethod(invoiceSummary.paymentMethod);
        setTempTotal(invoiceSummary.amount);
        setTempFirstDate(invoiceSummary.date);

        // Category logic
        const currentCategory = invoiceSummary.category;
        let found = false;
        for (const primaryCat in TRANSACTION_CATEGORIES.saida) {
            const subcategories = TRANSACTION_CATEGORIES.saida[primaryCat as keyof typeof TRANSACTION_CATEGORIES.saida] || [];
            if (subcategories.includes(currentCategory)) {
                setTempPrimaryCategory(primaryCat);
                setTempSecondaryCategory(currentCategory);
                setIsCustomSubcategory(false);
                found = true;
                break;
            }
        }

        if (!found) {
            const defaultPrimary = Object.keys(TRANSACTION_CATEGORIES.saida)[0] || '';
            setTempPrimaryCategory(defaultPrimary); 
            setTempSecondaryCategory(currentCategory);
            setIsCustomSubcategory(true);
        }
    };

    const handleSaveEdit = () => {
        if (!editingTransaction) return;
        
        if (!tempSecondaryCategory) {
            alert("Por favor, selecione ou insira uma subcategoria.");
            return;
        }

        const updatedInvoiceSummary: ManualTransaction = {
            ...editingTransaction,
            installments: tempInstallments,
            paymentMethod: tempPaymentMethod,
            customTotal: tempTotal,
            customFirstDate: tempFirstDate,
            category: tempSecondaryCategory,
        };
        
        onUpdateInvoiceTransactions(updatedInvoiceSummary);
        setEditingTransaction(null);
    };

    const handleDeleteClick = (invoiceGroup: ManualTransaction[]) => {
        if (window.confirm("Tem certeza que deseja excluir esta nota fiscal? TODOS os lançamentos de parcela associados serão removidos.")) {
            invoiceGroup.forEach(tx => onDeleteTransaction(tx.id));
        }
    };

    const renderUploader = () => {
        const importAvailableSubcategories = importPrimaryCategory
            ? TRANSACTION_CATEGORIES.saida[importPrimaryCategory as keyof typeof TRANSACTION_CATEGORIES.saida] || []
            : [];
            
        switch(stage) {
            case 'loading':
                return ( <div className="text-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#72BF03] mx-auto"></div><p className="mt-4 text-[#545454]">Processando Nota Fiscal...</p></div>);
            case 'done':
                 return ( <div className="text-center py-12"><svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-[#72BF03]" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg><h2 className="text-2xl font-bold text-[#000000] font-montserrat mt-4">Lançamento Criado!</h2><p className="text-[#545454] mt-2 mb-6">A despesa da nota fiscal foi adicionada com sucesso.</p></div>);
            case 'preview':
                if (!nfeData) return null;
                return ( <div> <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 mb-6"><h3 className="font-bold text-lg text-black">{nfeData.issuerName}</h3><div className="flex justify-between items-center mt-1 text-sm text-gray-600"><span>CNPJ: {nfeData.issuerCNPJ}</span><span>Data de Emissão: {new Date(nfeData.date).toLocaleDateString('pt-BR')}</span><span className="text-xl font-bold text-black">Total: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(nfeData.totalValue)}</span></div></div><div className="mb-6 p-4 bg-white border border-gray-300 rounded-lg space-y-4"><h3 className="font-semibold text-black">Configurar Lançamento Financeiro</h3><div><label htmlFor="description" className="block text-sm font-medium text-black">Descrição para o Lançamento</label><input type="text" id="description" value={description} onChange={e => setDescription(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white text-black border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" /></div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1 text-gray-700">Categoria</label>
                            <select
                                value={importPrimaryCategory}
                                onChange={(e) => {
                                    setImportPrimaryCategory(e.target.value);
                                    setImportSecondaryCategory('');
                                    setIsCustomImportSubcategory(false);
                                }}
                                className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42]"
                            >
                                <option value="">Selecione...</option>
                                {Object.keys(TRANSACTION_CATEGORIES.saida).map((cat) => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="block text-sm font-medium text-gray-700">Subcategoria</label>
                                {importPrimaryCategory && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsCustomImportSubcategory(!isCustomImportSubcategory);
                                            setImportSecondaryCategory('');
                                        }}
                                        className="text-xs font-bold text-[#1D6F42] hover:underline cursor-pointer"
                                    >
                                        {isCustomImportSubcategory ? "Voltar para Lista" : "+ Nova"}
                                    </button>
                                )}
                            </div>
                            {isCustomImportSubcategory ? (
                                <input
                                    type="text"
                                    value={importSecondaryCategory}
                                    onChange={(e) => setImportSecondaryCategory(e.target.value)}
                                    placeholder="Digite o nome..."
                                    className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42]"
                                />
                            ) : (
                                <select
                                    value={importSecondaryCategory}
                                    onChange={(e) => setImportSecondaryCategory(e.target.value)}
                                    disabled={!importPrimaryCategory}
                                    className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42] disabled:bg-gray-100 disabled:text-gray-400"
                                >
                                    <option value="">Selecione...</option>
                                    {importAvailableSubcategories.map((sub) => (
                                        <option key={sub} value={sub}>{sub}</option>
                                    ))}
                                </select>
                            )}
                        </div>
                    </div>
                <div><label htmlFor="wallet" className="block text-sm font-medium text-black">Carteira de Pagamento</label><select id="wallet" value={selectedWalletId} onChange={e => setSelectedWalletId(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white text-black border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm">{wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div></div><div className="mt-6 flex justify-end gap-4"><button onClick={resetState} className="bg-gray-200 text-gray-800 font-bold py-2 px-6 rounded-lg hover:bg-gray-300 transition-colors">Cancelar</button><button onClick={handleConfirmImport} className="bg-[#72BF03] text-white font-bold py-2 px-6 rounded-lg hover:bg-green-700 transition-colors">Confirmar Importação</button></div></div>);
            case 'upload':
            default:
                return (
                    <div className="text-center py-12 max-w-2xl mx-auto">
                        <h2 className="text-xl font-semibold text-[#000000]">Importar Despesa via NF-e (.xml)</h2>
                        <p className="text-[#545454] mt-2 mb-6">Arraste o arquivo XML da sua nota fiscal para registrar a compra automaticamente.</p>
                        <div {...getRootProps()} className={`border-2 border-dashed rounded-lg p-12 transition-colors ${isDragActive ? 'border-[#72BF03] bg-green-50' : 'border-gray-300 hover:border-gray-400'} cursor-pointer`}>
                            <input {...getInputProps()} />
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            <p className="mt-2 text-sm text-gray-600">{isDragActive ? "Solte o arquivo aqui..." : "Arraste seu arquivo .XML ou clique para selecionar"}</p>
                        </div>
                        {error && <p className="mt-4 text-red-500 font-semibold p-3 bg-red-50 rounded-md">{error}</p>}
                    </div>
                );
        }
    };
    
    // Dynamic Subcategories Calculation for the modal
    const availableSubcategories = tempPrimaryCategory
        ? TRANSACTION_CATEGORIES.saida[tempPrimaryCategory as keyof typeof TRANSACTION_CATEGORIES.saida] || []
        : [];

    return (
        <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Gerenciador de Notas Fiscais</h1>
              <p className="text-[#545454] mt-1">Importe e gerencie os detalhes de pagamento de suas notas fiscais de fornecedores.</p>
            </div>
            <Card>
                {renderUploader()}
            </Card>

            <Card>
                <h2 className="text-xl font-semibold text-[#000000] mb-4">Notas Fiscais Importadas</h2>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Data</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Fornecedor</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase">Valor Total</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-gray-500 uppercase">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {groupedNFeTransactions.map(invoiceGroup => {
                                const representativeTx = invoiceGroup[0];
                                const totalAmount = invoiceGroup.reduce((sum, tx) => sum + tx.amount, 0);
                                const installments = invoiceGroup.length;

                                return (
                                <tr key={representativeTx.accessKey}>
                                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-800">{new Date(representativeTx.competenceDate || representativeTx.date).toLocaleDateString('pt-BR')}</td>
                                    <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{representativeTx.description.split(' - ')[1] || representativeTx.description.split(' (')[0]}</td>
                                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-800 text-right font-semibold">
                                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalAmount)}
                                        {installments > 1 && (
                                            <span className="text-xs text-gray-500 ml-1 font-normal">({installments}x)</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-4 whitespace-nowrap text-sm text-center">
                                        <button onClick={() => handleEditClick(invoiceGroup)} title="Editar Pagamento" className="text-gray-500 hover:text-blue-600 p-1">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                                        </button>
                                        <button onClick={() => handleDeleteClick(invoiceGroup)} title="Excluir Nota" className="text-gray-500 hover:text-red-600 p-1 ml-2">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                        </button>
                                    </td>
                                </tr>
                            )})}
                        </tbody>
                    </table>
                    {groupedNFeTransactions.length === 0 && (
                        <div className="text-center py-10 text-gray-500">
                            <p>Nenhuma nota fiscal importada ainda.</p>
                        </div>
                    )}
                </div>
            </Card>

            {editingTransaction && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" onClick={() => setEditingTransaction(null)}>
                    <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold mb-2">Editar Pagamento da Nota Fiscal</h3>
                        <p className="text-sm text-gray-500 mb-6 truncate" title={editingTransaction.description}>{editingTransaction.description.split(' (')[0]}</p>
                        
                        <div>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">Categoria</label>
                                    <select
                                        value={tempPrimaryCategory}
                                        onChange={(e) => {
                                            setTempPrimaryCategory(e.target.value);
                                            setTempSecondaryCategory(''); // Reset sub on change
                                            setIsCustomSubcategory(false);
                                        }}
                                        className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42]"
                                    >
                                        <option value="">Selecione...</option>
                                        {Object.keys(TRANSACTION_CATEGORIES.saida).map((cat) => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <label className="block text-sm font-medium text-gray-700">Subcategoria</label>
                                        {tempPrimaryCategory && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsCustomSubcategory(!isCustomSubcategory);
                                                    setTempSecondaryCategory('');
                                                }}
                                                className="text-xs font-bold text-[#1D6F42] hover:underline cursor-pointer"
                                            >
                                                {isCustomSubcategory ? "Voltar para Lista" : "+ Nova"}
                                            </button>
                                        )}
                                    </div>
                                    {isCustomSubcategory ? (
                                        <input
                                            type="text"
                                            value={tempSecondaryCategory}
                                            onChange={(e) => setTempSecondaryCategory(e.target.value)}
                                            placeholder="Digite o nome..."
                                            className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42]"
                                        />
                                    ) : (
                                        <select
                                            value={tempSecondaryCategory}
                                            onChange={(e) => setTempSecondaryCategory(e.target.value)}
                                            disabled={!tempPrimaryCategory}
                                            className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42] disabled:bg-gray-100 disabled:text-gray-400"
                                        >
                                            <option value="">Selecione...</option>
                                            {availableSubcategories.map((sub) => (
                                                <option key={sub} value={sub}>{sub}</option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Forma de Pagamento</label>
                                <select 
                                    value={tempPaymentMethod}
                                    onChange={(e) => setTempPaymentMethod(e.target.value as PaymentMethod)}
                                    className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42] mb-4"
                                >
                                    {paymentMethods.map(method => (
                                        <option key={method} value={method}>{method}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Qtd. Parcelas</label>
                                    <input 
                                        type="number" 
                                        min="1"
                                        value={tempInstallments}
                                        onChange={(e) => setTempInstallments(Number(e.target.value))}
                                        className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Data 1ª Parcela</label>
                                    <input 
                                        type="date" 
                                        value={tempFirstDate}
                                        onChange={(e) => setTempFirstDate(e.target.value)}
                                        className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42]"
                                    />
                                </div>
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium mb-1">Valor Total Final (com Juros)</label>
                                <input 
                                    type="number" 
                                    step="0.01"
                                    value={tempTotal}
                                    onChange={(e) => setTempTotal(Number(e.target.value))}
                                    className="w-full border border-gray-300 rounded p-2 bg-white text-black focus:outline-none focus:ring-2 focus:ring-[#1D6F42]"
                                />
                                <p className="text-sm text-gray-500 mt-1 text-right">
                                    Valor da Parcela: <span className="font-bold text-black">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(tempTotal / (tempInstallments || 1))}</span>
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-8 pt-4 border-t">
                            <button onClick={() => setEditingTransaction(null)} className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 font-medium transition-colors">Cancelar</button>
                            <button onClick={handleSaveEdit} className="px-4 py-2 bg-[#1D6F42] text-white rounded hover:bg-[#145231] transition-colors font-bold shadow-sm">Salvar Alterações</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
};

export default NotasFiscais;
