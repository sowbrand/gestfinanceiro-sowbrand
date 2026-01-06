
import React, { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import type { BankTransaction, ManualTransaction, Wallet, Tab } from '../../types';
import Card from '../shared/Card';
import { parseOfxFile } from '../../utils/fileParsers';
import { TABS } from '../../constants';

interface ConciliacaoProps {
    wallets: Wallet[];
    onImportTransactions: (transactions: Omit<ManualTransaction, 'id'>[], targetWalletId: string, ledgerBalance: number | null) => void;
    setActiveTab: (tab: Tab) => void;
}

type Stage = 'input' | 'preview' | 'loading' | 'done';

const Conciliacao: React.FC<ConciliacaoProps> = ({ wallets, onImportTransactions, setActiveTab }) => {
  const [stage, setStage] = useState<Stage>('input');
  const [bankTransactions, setBankTransactions] = useState<BankTransaction[]>([]);
  const [ledgerBalance, setLedgerBalance] = useState<number | null>(null);
  const [manualBalance, setManualBalance] = useState<string>('');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [debugText, setDebugText] = useState<string>('');
  const [isParsing, setIsParsing] = useState(false);
  const [importedCount, setImportedCount] = useState(0);

  useEffect(() => {
    if (stage === 'preview') {
      if (ledgerBalance !== null) {
        // Format number to Brazilian currency string for the input
        setManualBalance(new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(ledgerBalance));
      } else {
        setManualBalance('');
      }
    }
  }, [ledgerBalance, stage]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setError(null);
    setDebugText('');
    setIsParsing(true);
    const file = acceptedFiles[0];
    if (!file) {
      setIsParsing(false);
      return;
    };

    const reader = new FileReader();
    
    reader.onload = async () => {
      try {
        const textContent = reader.result as string;
        const { transactions: parsedTransactions, ledgerBalance: parsedBalance } = parseOfxFile(textContent); 
        
        if (parsedTransactions.length === 0) {
            setError("Nenhuma transação válida encontrada. Verifique o formato do arquivo OFX ou veja os dados brutos abaixo.");
            setDebugText(textContent.substring(0, 500));
        } else {
            setBankTransactions(parsedTransactions);
            setLedgerBalance(parsedBalance);
            setStage('preview');
        }
      } catch (e) {
        const errorMessage = e instanceof Error ? e.message : "Falha crítica ao processar o arquivo.";
        setError(errorMessage);
        console.error(e);
      } finally {
        setIsParsing(false);
      }
    };

    reader.onerror = () => {
        setError("Não foi possível ler o arquivo.");
        setIsParsing(false);
    };

    reader.readAsText(file, 'UTF-8');
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
      onDrop,
      accept: { 'application/x-ofx': ['.ofx'] },
      maxFiles: 1,
      disabled: isParsing || !selectedWalletId
  });
  
  const parseCurrencyString = (str: string): number | null => {
    if (!str) return null;
    const cleaned = str.replace(/[R$\s.]/g, '').replace(',', '.');
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  };

  const handleConfirmImport = () => {
    if (!selectedWalletId || bankTransactions.length === 0) {
        setError("Um erro inesperado ocorreu. Por favor, tente novamente.");
        return;
    }

    const newTransactions: Omit<ManualTransaction, 'id'>[] = bankTransactions.map(bt => ({
        type: bt.amount >= 0 ? 'entrada' : 'saida',
        description: bt.description,
        amount: Math.abs(bt.amount),
        category: 'Conciliação Bancária',
        date: bt.date,
        walletId: selectedWalletId,
        paymentMethod: 'Pix',
        isRecurring: false,
    }));
    
    const finalBalance = parseCurrencyString(manualBalance);

    setImportedCount(newTransactions.length);
    onImportTransactions(newTransactions, selectedWalletId, finalBalance);
    
    setStage('done');
    
    setTimeout(() => {
        setActiveTab(TABS[0]);
        setTimeout(resetState, 500);
    }, 2500);
  };
  
  const resetState = () => {
    setStage('input');
    setBankTransactions([]);
    setLedgerBalance(null);
    setManualBalance('');
    setError(null);
    setDebugText('');
    setSelectedWalletId('');
    setImportedCount(0);
  }

  const renderContent = () => {
    if (isParsing) {
        return (
            <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#72BF03] mx-auto"></div>
                <p className="mt-4 text-[#545454]">Processando arquivo OFX...</p>
            </div>
        );
    }

    switch (stage) {
        case 'input':
            return (
                <div className="text-center py-12 max-w-2xl mx-auto">
                    <h2 className="text-xl font-semibold text-[#000000]">1. Selecione a Carteira de Destino</h2>
                    <p className="text-[#545454] mt-2 mb-4">Escolha a conta bancária correspondente ao extrato que você vai importar.</p>
                     <select 
                        id="wallet" 
                        value={selectedWalletId} 
                        onChange={e => setSelectedWalletId(e.target.value)} 
                        className="mb-6 block w-full max-w-sm mx-auto px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm"
                    >
                        <option value="" disabled>Selecione uma carteira...</option>
                        {wallets.filter(w => w.type === 'Conta Corrente').map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                    </select>

                    <h2 className={`text-xl font-semibold text-[#000000] transition-opacity ${selectedWalletId ? 'opacity-100' : 'opacity-50'}`}>2. Importe seu extrato OFX</h2>
                    <p className={`text-[#545454] mt-2 mb-6 transition-opacity ${selectedWalletId ? 'opacity-100' : 'opacity-50'}`}>Arraste e solte o arquivo do seu extrato bancário (.OFX) ou clique para selecionar.</p>
                    
                    <div {...getRootProps()} className={`border-2 border-dashed rounded-lg p-12 transition-colors ${!selectedWalletId ? 'cursor-not-allowed bg-gray-100' : isDragActive ? 'border-[#72BF03] bg-green-50 cursor-copy' : 'border-gray-300 hover:border-gray-400 cursor-pointer'}`}>
                        <input {...getInputProps()} />
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 16a4 4 a 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                        <p className="mt-2 text-sm text-gray-600">{!selectedWalletId ? "Selecione uma carteira para começar" : isDragActive ? "Solte o arquivo aqui..." : "Arraste seu extrato OFX ou clique"}</p>
                    </div>
                    {error && <p className="mt-4 text-red-500 font-semibold">{error}</p>}
                    {debugText && (
                        <div className="mt-4 text-left bg-gray-100 p-4 rounded-md border border-gray-300">
                            <h4 className="font-bold text-sm text-gray-700">Modo Debug: Dados brutos lidos</h4>
                            <pre className="text-xs text-gray-600 whitespace-pre-wrap break-all mt-2">{debugText}</pre>
                        </div>
                    )}
                    <button onClick={() => setIsHelpModalOpen(true)} className="mt-6 text-sm text-blue-600 hover:underline">Como exportar meu extrato OFX?</button>
                </div>
            );
        case 'preview':
            return (
                 <div>
                    <h2 className="text-xl font-semibold mb-4 font-montserrat">Pré-visualização do Extrato</h2>
                    <p className="text-sm text-gray-600 mb-4">Confira os lançamentos e o saldo final extraídos do arquivo. Se estiver tudo certo, importe para o sistema.</p>
                    
                    <div className="mb-6 p-4 bg-blue-50 border-l-4 border-blue-500 rounded-r-lg text-left">
                        <label className="block text-sm font-bold text-blue-900 mb-2">
                            Saldo Final da Conta (Conforme extrato/PDF):
                        </label>
                        <div className="flex items-center gap-2">
                             <span className="text-blue-900 font-bold text-lg">R$</span>
                             <input 
                                type="text"
                                value={manualBalance}
                                onChange={(e) => setManualBalance(e.target.value)}
                                placeholder="0,00"
                                className="block w-48 px-4 py-2 bg-white text-black border border-blue-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#72BF03] focus:border-[#72BF03] text-lg font-bold"
                            />
                        </div>
                        <p className={`text-xs mt-2 font-medium ${ledgerBalance === null ? "text-orange-700" : "text-blue-700"}`}>
                            {ledgerBalance === null 
                                ? "⚠️ O arquivo não informou o saldo. Por favor, digite o saldo final que aparece no seu PDF." 
                                : "✅ Saldo identificado no arquivo. Ajuste se necessário."}
                        </p>
                    </div>

                    <div className="overflow-x-auto border rounded-lg max-h-80">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50 sticky top-0">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Data</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Descrição</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Valor</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {bankTransactions.map(tx => (
                                    <tr key={tx.id}>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{tx.description}</td>
                                        <td className={`px-6 py-4 whitespace-nowrap text-sm text-right font-semibold ${tx.amount < 0 ? 'text-red-600' : 'text-green-600'}`}>
                                            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(tx.amount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="mt-8 flex justify-end gap-4">
                         <button onClick={resetState} className="bg-gray-200 text-gray-800 font-bold py-2 px-6 rounded-lg hover:bg-gray-300 transition-colors">
                            Cancelar
                        </button>
                        <button onClick={handleConfirmImport} className="bg-[#72BF03] text-white font-bold py-2 px-6 rounded-lg hover:bg-green-700 transition-colors flex items-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                            Confirmar e Importar {bankTransactions.length} Lançamentos
                        </button>
                    </div>
                </div>
            );
        case 'done':
            return (
                 <div className="text-center py-12">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-[#72BF03]" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <h2 className="text-2xl font-bold text-[#000000] font-montserrat mt-4">Importação Concluída!</h2>
                    <p className="text-[#545454] mt-2 mb-6">Sucesso! {importedCount} lançamentos foram adicionados ao sistema. Redirecionando...</p>
                </div>
            );
    }
  }

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Conciliação via Extrato OFX</h1>
          <p className="text-[#545454] mt-1">Importe seu extrato bancário para registrar suas transações de forma rápida e segura.</p>
        </div>
        <Card>
          {renderContent()}
        </Card>
      </div>

      {isHelpModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center p-4" onClick={() => setIsHelpModalOpen(false)}>
            <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg" onClick={e => e.stopPropagation()}>
                <h2 className="text-xl font-bold font-montserrat mb-4">Como obter seu extrato OFX</h2>
                <div className="space-y-3 text-gray-700 text-sm leading-relaxed">
                    <p>1. Acesse o <strong>Internet Banking</strong> do seu banco (Itaú, Bradesco, etc).</p>
                    <p>2. Vá até a área de <strong>Extrato</strong> ou <strong>Conta Corrente</strong>.</p>
                    <p>3. Selecione o <strong>período</strong> desejado.</p>
                    <p>4. Procure pelo botão <strong>"Exportar"</strong>, <strong>"Salvar em outro formato"</strong>.</p>
                    <p>5. Escolha o formato <strong>OFX (Money/Quickbooks)</strong> e salve o arquivo.</p>
                    <p>6. Arraste o arquivo salvo para a área pontilhada nesta tela.</p>
                </div>
                <div className="mt-6 pt-4 border-t text-right">
                    <button onClick={() => setIsHelpModalOpen(false)} className="bg-[#72BF03] text-white font-bold py-2 px-6 rounded-lg hover:bg-green-700 transition-colors">Entendi</button>
                </div>
            </div>
        </div>
      )}
    </>
  );
};

export default Conciliacao;
