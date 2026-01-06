
import React, { useState, useEffect } from 'react';
import type { Wallet } from '../../types';

interface WalletModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (wallet: Wallet | Omit<Wallet, 'id'>) => void;
    initialData: Wallet | null;
}

const WalletModal: React.FC<WalletModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
    const [name, setName] = useState('');
    const [balance, setBalance] = useState<number>(0);
    const [displayBalance, setDisplayBalance] = useState('');
    const [type, setType] = useState<'Conta Corrente' | 'Investimento' | 'Caixinha'>('Conta Corrente');

    useEffect(() => {
        if (initialData) {
            setName(initialData.name);
            setBalance(initialData.balance);
            setDisplayBalance(new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(initialData.balance));
            setType(initialData.type);
        } else {
            // Reset form for new wallet
            setName('');
            setBalance(0);
            setDisplayBalance('');
            setType('Conta Corrente');
        }
    }, [initialData, isOpen]);

    if (!isOpen) {
        return null;
    }

    const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value.replace(/\D/g, '');
        if (rawValue === '' || rawValue === '0') {
            setBalance(0);
            setDisplayBalance('');
            return;
        }
        const numericValue = parseInt(rawValue, 10) / 100;
        setBalance(numericValue);
        
        const formattedValue = new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(numericValue);
        
        setDisplayBalance(formattedValue);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name) { // Balance can be 0
            alert('Por favor, preencha o nome da conta.');
            return;
        }

        if (initialData) {
            onSave({
                id: initialData.id,
                name,
                balance,
                type,
            });
        } else {
             onSave({
                name,
                balance,
                type,
            });
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl p-6 sm:p-8 w-full max-w-md" onClick={e => e.stopPropagation()}>
                <form onSubmit={handleSubmit}>
                    <div className="flex justify-between items-center border-b pb-4">
                        <h2 className="text-2xl font-bold font-montserrat">{initialData ? 'Editar Carteira' : 'Adicionar Carteira'}</h2>
                        <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>
                    <div className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="walletName" className="block text-sm font-medium text-gray-700">Nome da Conta</label>
                            <input type="text" id="walletName" value={name} onChange={e => setName(e.target.value)} required placeholder="Ex: Banco Inter" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                        </div>
                         <div>
                            <label htmlFor="initialBalance" className="block text-sm font-medium text-gray-700">Saldo (R$)</label>
                            <input type="text" id="initialBalance" value={displayBalance} onChange={handleCurrencyChange} required placeholder="R$ 1.000,00" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                        </div>
                        <div>
                            <label htmlFor="walletType" className="block text-sm font-medium text-gray-700">Tipo</label>
                            <select id="walletType" value={type} onChange={e => setType(e.target.value as any)} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm">
                                <option>Conta Corrente</option>
                                <option>Investimento</option>
                                <option>Caixinha</option>
                            </select>
                        </div>
                    </div>
                    <div className="mt-8 pt-6 border-t flex justify-end">
                        <button type="button" onClick={onClose} className="bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded-lg mr-2 hover:bg-gray-300 transition-colors">
                            Cancelar
                        </button>
                        <button type="submit" className="bg-[#72BF03] text-white font-bold py-2 px-6 rounded-lg hover:bg-green-700 transition-colors">
                            Salvar Carteira
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default WalletModal;
