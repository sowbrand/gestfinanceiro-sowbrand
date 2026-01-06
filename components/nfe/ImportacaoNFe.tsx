
import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import type { Wallet, NFeData, ExpenseCategory, Tab } from '../../types';
import Card from '../shared/Card';
import { parseNFeXML } from '../../utils/xmlParsers';
import { TABS } from '../../constants';

interface ImportacaoNFeProps {
    wallets: Wallet[];
    onImportNFe: (nfeData: NFeData, category: ExpenseCategory, walletId: string, description: string) => void;
    setActiveTab: (tab: Tab) => void;
}

type Stage = 'upload' | 'preview' | 'loading' | 'done';

const expenseCategories: ExpenseCategory[] = ['Custo de Produção', 'Despesas Fixas', 'Despesas Variáveis', 'Compra de Ativos (Bens)', 'Investimentos', 'Impostos'];

const ImportacaoNFe: React.FC<ImportacaoNFeProps> = ({ wallets, onImportNFe, setActiveTab }) => {
    const [stage, setStage] = useState<Stage>('upload');
    const [nfeData, setNfeData] = useState<NFeData | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Form fields for preview stage
    const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory>('Custo de Produção');
    const [selectedWalletId, setSelectedWalletId] = useState<string>(wallets.length > 0 ? wallets[0].id : '');
    const [description, setDescription] = useState('');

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
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'application/xml': ['.xml'], 'text/xml': ['.xml'] },
        maxFiles: 1,
    });

    const handleConfirmImport = () => {
        if (!nfeData || !selectedCategory || !selectedWalletId || !description) {
            alert("Todos os campos de configuração são obrigatórios.");
            return;
        }
        onImportNFe(nfeData, selectedCategory, selectedWalletId, description);
        setStage('done');
        setTimeout(() => {
            setActiveTab(TABS[0]);
            setTimeout(resetState, 500);
        }, 2000);
    };

    const resetState = () => {
        setStage('upload');
        setNfeData(null);
        setError(null);
        setSelectedCategory('Custo de Produção');
        setSelectedWalletId(wallets.length > 0 ? wallets[0].id : '');
        setDescription('');
    };

    const renderContent = () => {
        switch(stage) {
            case 'loading':
                return (
                     <div className="text-center py-12">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#72BF03] mx-auto"></div>
                        <p className="mt-4 text-[#545454]">Processando Nota Fiscal...</p>
                    </div>
                );
            case 'done':
                 return (
                    <div className="text-center py-12">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-[#72BF03]" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <h2 className="text-2xl font-bold text-[#000000] font-montserrat mt-4">Lançamento Criado!</h2>
                        <p className="text-[#545454] mt-2 mb-6">A despesa da nota fiscal foi adicionada com sucesso. Redirecionando...</p>
                    </div>
                );
            case 'preview':
                if (!nfeData) return null;
                return (
                    <div>
                        <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 mb-6">
                            <h3 className="font-bold text-lg text-black">{nfeData.issuerName}</h3>
                            <div className="flex justify-between items-center mt-1 text-sm text-gray-600">
                                <span>CNPJ: {nfeData.issuerCNPJ}</span>
                                <span>Data de Emissão: {new Date(nfeData.date).toLocaleDateString('pt-BR')}</span>
                                <span className="text-xl font-bold text-black">
                                    Total: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(nfeData.totalValue)}
                                </span>
                            </div>
                        </div>

                        <div className="mb-6 p-4 bg-white border border-gray-300 rounded-lg space-y-4">
                             <h3 className="font-semibold text-black">Configurar Lançamento Financeiro</h3>
                             <div>
                                <label htmlFor="description" className="block text-sm font-medium text-black">Descrição para o Lançamento</label>
                                <input type="text" id="description" value={description} onChange={e => setDescription(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white text-black border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="category" className="block text-sm font-medium text-black">Categoria da Despesa</label>
                                    <select id="category" value={selectedCategory} onChange={e => setSelectedCategory(e.target.value as ExpenseCategory)} className="mt-1 block w-full px-3 py-2 bg-white text-black border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm">
                                        {expenseCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="wallet" className="block text-sm font-medium text-black">Carteira de Pagamento</label>
                                    <select id="wallet" value={selectedWalletId} onChange={e => setSelectedWalletId(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white text-black border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm">
                                        {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                    </select>
                                </div>
                            </div>
                        </div>
                        
                        <h3 className="font-semibold text-black mb-2">Itens da Nota</h3>
                        <div className="overflow-x-auto border border-gray-300 rounded-lg max-h-60 bg-white">
                            <table className="min-w-full divide-y divide-gray-300">
                                <thead className="bg-gray-100 sticky top-0">
                                    <tr>
                                        <th className="px-4 py-2 text-left text-xs font-bold text-black uppercase">Item</th>
                                        <th className="px-4 py-2 text-right text-xs font-bold text-black uppercase">Qtd.</th>
                                        <th className="px-4 py-2 text-right text-xs font-bold text-black uppercase">Vlr. Unit.</th>
                                        <th className="px-4 py-2 text-right text-xs font-bold text-black uppercase">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-300">
                                    {nfeData.items.map(item => (
                                        <tr key={item.id}>
                                            <td className="px-4 py-2 whitespace-normal text-sm text-black">{item.description}</td>
                                            <td className="px-4 py-2 whitespace-nowrap text-sm text-black text-right">{item.quantity}</td>
                                            <td className="px-4 py-2 whitespace-nowrap text-sm text-black text-right">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.unitValue)}</td>
                                            <td className="px-4 py-2 whitespace-nowrap text-sm font-semibold text-black text-right">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.totalValue)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="mt-6 flex justify-end gap-4">
                            <button onClick={resetState} className="bg-gray-200 text-gray-800 font-bold py-2 px-6 rounded-lg hover:bg-gray-300 transition-colors">Cancelar</button>
                            <button onClick={handleConfirmImport} className="bg-[#72BF03] text-white font-bold py-2 px-6 rounded-lg hover:bg-green-700 transition-colors">Confirmar Importação</button>
                        </div>
                    </div>
                );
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
                        {error && <p className="mt-4 text-red-500 font-semibold">{error}</p>}
                    </div>
                );
        }
    };
    
    return (
        <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Importação de Notas Fiscais</h1>
              <p className="text-[#545454] mt-1">Lance suas despesas de forma rápida e precisa a partir dos arquivos XML de fornecedores.</p>
            </div>
            <Card>
                {renderContent()}
            </Card>
        </div>
    )
};

export default ImportacaoNFe;
