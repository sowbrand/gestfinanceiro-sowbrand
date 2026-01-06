
import React, { useState } from 'react';
import Card from '../shared/Card';
import type { Wallet } from '../../types';
import WalletModal from './WalletModal';

interface WalletsWidgetProps {
  wallets: Wallet[];
  onAddWallet: (wallet: Omit<Wallet, 'id'>) => void;
  onUpdateWallet: (wallet: Wallet) => void;
}

const WalletsWidget: React.FC<WalletsWidgetProps> = ({ wallets, onAddWallet, onUpdateWallet }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  
  const totalBalance = wallets.reduce((acc, wallet) => acc + wallet.balance, 0);

  const handleOpenModalToAdd = () => {
    setEditingWallet(null);
    setIsModalOpen(true);
  };

  const handleOpenModalToEdit = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setIsModalOpen(true);
  };

  const handleSaveWallet = (walletData: Wallet | Omit<Wallet, 'id'>) => {
    if ('id' in walletData) {
      onUpdateWallet(walletData);
    } else {
      onAddWallet(walletData);
    }
    setIsModalOpen(false);
  };

  return (
    <>
      <Card className="flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold font-montserrat text-[#000000]">Minhas Carteiras</h3>
          <button onClick={handleOpenModalToAdd} className="text-sm bg-[#72BF03] text-white font-bold py-1 px-3 rounded-lg hover:bg-green-700 transition-colors">
            + Adicionar
          </button>
        </div>
        <div className="space-y-4 flex-grow max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
          {wallets.map(wallet => (
            <div 
              key={wallet.id} 
              onClick={() => handleOpenModalToEdit(wallet)}
              className="flex justify-between items-center bg-gray-50 p-3 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors"
            >
              <div>
                <p className="font-semibold">{wallet.name}</p>
                <p className="text-xs text-[#545454]">{wallet.type}</p>
              </div>
              <p className="font-bold font-montserrat text-lg">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(wallet.balance)}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-4 border-t flex justify-between items-center font-bold text-xl">
          <span>Total Disponível:</span>
          <span className="text-[#72BF03]">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalBalance)}</span>
        </div>
      </Card>
      <WalletModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveWallet}
        initialData={editingWallet}
      />
    </>
  );
};

export default WalletsWidget;
