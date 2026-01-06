import React, { useState } from 'react';
import { parseISO, format } from 'date-fns'; 
import { addMonthsClamped as addMonths } from './utils/dateUtils';
import Layout from './components/layout/Layout';
import Dashboard from './components/dashboard/Dashboard';
import Liquidez from './components/liquidez/Liquidez';
import Conciliacao from './components/conciliacao/Conciliacao';
import Lucratividade from './components/lucratividade/Lucratividade';
import NotasFiscais from './components/notas/NotasFiscais';
import RelatoriosAvancados from './components/relatorios/RelatoriosAvancados';
import Glossario from './components/glossario/Glossario';
import type {
  Tab,
  ManualTransaction,
  Wallet,
  Pedido,
  NFeData,
  ExpenseCategory,
} from './types';
import { TABS } from './constants';
import TransactionModal from './components/transactions/TransactionModal';
import { getTransactionStatus } from './utils/filterLogic';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(TABS[0]);
  const [isTransactionModalOpen, setTransactionModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<ManualTransaction | null>(null);

  const [wallets, setWallets] = useState<Wallet[]>(() =>
    JSON.parse(localStorage.getItem('wallets') || '[]')
  );
  const [transactions, setTransactions] = useState<ManualTransaction[]>(() =>
    JSON.parse(localStorage.getItem('transactions') || '[]')
  );
  const [orders, setOrders] = useState<Pedido[]>(() =>
    JSON.parse(localStorage.getItem('orders') || '[]')
  );

  // Persist state to localStorage whenever it changes
  React.useEffect(() => {
    localStorage.setItem('wallets', JSON.stringify(wallets));
  }, [wallets]);
  React.useEffect(() => {
    localStorage.setItem('transactions', JSON.stringify(transactions));
  }, [transactions]);
  React.useEffect(() => {
    localStorage.setItem('orders', JSON.stringify(orders));
  }, [orders]);

  const recalculateOrders = (
    currentOrders: Pedido[],
    allTransactions: ManualTransaction[]
  ): Pedido[] => {
    return currentOrders.map((order) => {
      const relatedCostTransactions = allTransactions.filter(
        (t) => t.pedidoId === order.id && t.type === 'saida'
      );
      const newCustoReal = relatedCostTransactions.reduce(
        (acc, t) => acc + t.amount,
        0
      );
      const newLucroReal = order.valorVenda - newCustoReal;
      const newNetMargin =
        order.valorVenda > 0 ? (newLucroReal / order.valorVenda) * 100 : 0;

      return {
        ...order,
        custoReal: newCustoReal,
        lucroReal: newLucroReal,
        netMarginRealizada: parseFloat(newNetMargin.toFixed(1)),
        detalhesCusto: {
          ...order.detalhesCusto,
          realizado: { ...order.detalhesCusto.realizado, total: newCustoReal },
        },
      };
    });
  };

  const handleSaveTransaction = (
    transactionData:
      | (Omit<ManualTransaction, 'id'> | ManualTransaction)
      | (Omit<ManualTransaction, 'id'> | ManualTransaction)[]
  ) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const transactionsToProcess = Array.isArray(transactionData)
      ? transactionData
      : [transactionData];

    // Handle Updates
    if (
      'id' in transactionsToProcess[0] &&
      transactionsToProcess.length === 1
    ) {
      const updatedTx = transactionsToProcess[0] as ManualTransaction;
      const oldTx = transactions.find((t) => t.id === updatedTx.id);
      if (!oldTx) return;

      const newTransactions = transactions.map((t) =>
        t.id === updatedTx.id ? updatedTx : t
      );

      setWallets((prev) => {
        const newWallets = [...prev];
        const oldTxDate = new Date(oldTx.date + 'T00:00:00');
        const newTxDate = new Date(updatedTx.date + 'T00:00:00');

        if (oldTxDate <= today) {
          const oldWalletIndex = newWallets.findIndex(
            (w) => w.id === oldTx.walletId
          );
          if (oldWalletIndex > -1) {
            const change =
              oldTx.type === 'entrada' ? -oldTx.amount : oldTx.amount;
            newWallets[oldWalletIndex] = {
              ...newWallets[oldWalletIndex],
              balance: newWallets[oldWalletIndex].balance + change,
            };
          }
        }

        if (newTxDate <= today) {
          const newWalletIndex = newWallets.findIndex(
            (w) => w.id === updatedTx.walletId
          );
          if (newWalletIndex > -1) {
            const change =
              updatedTx.type === 'entrada'
                ? updatedTx.amount
                : -updatedTx.amount;
            newWallets[newWalletIndex] = {
              ...newWallets[newWalletIndex],
              balance: newWallets[newWalletIndex].balance + change,
            };
          }
        }
        return newWallets;
      });

      const affectedOrderIds = new Set<string>();
      if (oldTx.pedidoId) affectedOrderIds.add(oldTx.pedidoId);
      if (updatedTx.pedidoId && updatedTx.pedidoId !== oldTx.pedidoId)
        affectedOrderIds.add(updatedTx.pedidoId);

      setTransactions(
        newTransactions.sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        )
      );
      if (affectedOrderIds.size > 0) {
        setOrders((currentOrders) =>
          recalculateOrders(currentOrders, newTransactions)
        );
      }

      // Handle Creations
    } else {
      const newTransactionsWithIds = (
        transactionsToProcess as Omit<ManualTransaction, 'id'>[]
      ).map((t) => ({
        ...t,
        id: `t-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      }));

      const newFullTransactions = [...transactions, ...newTransactionsWithIds];
      setTransactions(
        newFullTransactions.sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        )
      );

      const balanceChanges = new Map<string, number>();
      newTransactionsWithIds.forEach((tx) => {
        const transactionDate = new Date(tx.date + 'T00:00:00');
        if (transactionDate <= today) {
          const currentChange = balanceChanges.get(tx.walletId) || 0;
          const change = tx.type === 'entrada' ? tx.amount : -tx.amount;
          balanceChanges.set(tx.walletId, currentChange + change);
        }
      });

      setWallets((prevWallets) =>
        prevWallets.map((wallet) => {
          if (balanceChanges.has(wallet.id)) {
            return {
              ...wallet,
              balance: wallet.balance + (balanceChanges.get(wallet.id) || 0),
            };
          }
          return wallet;
        })
      );

      const affectedOrderIds = new Set(
        newTransactionsWithIds.map((t) => t.pedidoId).filter(Boolean)
      );
      if (affectedOrderIds.size > 0) {
        setOrders((currentOrders) =>
          recalculateOrders(currentOrders, newFullTransactions)
        );
      }
    }

    setTransactionModalOpen(false);
    setEditingTransaction(null);
  };

  const handleDeleteTransaction = (transactionId: string) => {
    const txToDelete = transactions.find((t) => t.id === transactionId);
    if (!txToDelete) return;

    const newTransactions = transactions.filter((t) => t.id !== transactionId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const txDate = new Date(txToDelete.date + 'T00:00:00');

    if (txDate <= today) {
      setWallets((prev) =>
        prev.map((w) => {
          if (w.id === txToDelete.walletId) {
            const change =
              txToDelete.type === 'entrada'
                ? -txToDelete.amount
                : txToDelete.amount;
            return { ...w, balance: w.balance + change };
          }
          return w;
        })
      );
    }

    setTransactions(newTransactions);

    if (txToDelete.pedidoId) {
      setOrders((currentOrders) =>
        recalculateOrders(currentOrders, newTransactions)
      );
    }
  };

  const handleToggleStatus = (transactionId: string) => {
    const txToToggle = transactions.find((t) => t.id === transactionId);
    if (!txToToggle) return;

    const currentEffectiveStatus = getTransactionStatus(txToToggle);
    const newStatus =
      currentEffectiveStatus === 'completed' ? 'pending' : 'completed';

    const newTransactions = transactions.map((t) =>
      t.id === transactionId ? { ...t, status: newStatus } : t
    );
    setTransactions(newTransactions);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const txDate = new Date(txToToggle.date + 'T00:00:00');

    if (txDate <= today) {
      setWallets((prevWallets) => {
        return prevWallets.map((wallet) => {
          if (wallet.id === txToToggle.walletId) {
            let change = 0;
            if (newStatus === 'completed') {
              change =
                txToToggle.type === 'entrada'
                  ? txToToggle.amount
                  : -txToToggle.amount;
            } else {
              // status is now 'pending'
              change =
                txToToggle.type === 'entrada'
                  ? -txToToggle.amount
                  : txToToggle.amount;
            }
            return { ...wallet, balance: wallet.balance + change };
          }
          return wallet;
        });
      });
    }
  };

  const handleBeginEditTransaction = (transaction: ManualTransaction) => {
    setEditingTransaction(transaction);
    setTransactionModalOpen(true);
  };

  const handleImportTransactions = (
    importedTransactions: Omit<ManualTransaction, 'id'>[],
    targetWalletId: string,
    ledgerBalance: number | null
  ) => {
    const newTransactionsWithIds = importedTransactions.map((t) => ({
      ...t,
      id: `t-imp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      status: 'completed' as const,
    }));

    setTransactions((prev) =>
      [...prev, ...newTransactionsWithIds].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      )
    );

    setWallets((prevWallets) =>
      prevWallets.map((wallet) => {
        if (wallet.id === targetWalletId) {
          if (ledgerBalance !== null) {
            return { ...wallet, balance: ledgerBalance };
          }

          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const netChange = newTransactionsWithIds.reduce((acc, tx) => {
            const transactionDate = new Date(tx.date + 'T00:00:00');
            if (transactionDate <= today) {
              return tx.type === 'entrada' ? acc + tx.amount : acc - tx.amount;
            }
            return acc;
          }, 0);
          return { ...wallet, balance: wallet.balance + netChange };
        }
        return wallet;
      })
    );
  };

  const handleImportNFe = (
    nfeData: NFeData,
    category: string,
    walletId: string,
    description: string
  ) => {
    const newTransaction: Omit<ManualTransaction, 'id'> = {
      type: 'saida',
      description: description,
      amount: nfeData.totalValue,
      category: category,
      date: new Date(nfeData.date).toISOString().split('T')[0],
      competenceDate: new Date(nfeData.date).toISOString().split('T')[0],
      walletId: walletId,
      paymentMethod: 'Boleto',
      isRecurring: false,
      accessKey: nfeData.accessKey,
      installments: 1,
    };
    handleSaveTransaction([newTransaction]);
  };

  const handleUpdateInvoiceTransactions = (
    invoiceSummary: ManualTransaction
  ) => {
    if (!invoiceSummary.accessKey) return;

    const finalTotal = invoiceSummary.customTotal ?? invoiceSummary.amount;
    const firstInstallmentDate =
      invoiceSummary.customFirstDate ?? invoiceSummary.date;

    setTransactions((prev) => {
      // 1. Remove all previous transactions related to this NFe's access key.
      const otherTransactions = prev.filter(
        (t) => t.accessKey !== invoiceSummary.accessKey
      );

      // 2. Generate the new set of transactions (installments).
      const newInvoiceTransactions: ManualTransaction[] = [];
      const installments = invoiceSummary.installments || 1;
      const installmentValue = finalTotal / installments;

      const competenceDate = parseISO(
        invoiceSummary.competenceDate || invoiceSummary.date
      );
      const firstDueDate = parseISO(firstInstallmentDate);

      for (let i = 0; i < installments; i++) {
        const newDueDate = addMonths(firstDueDate, i);

        newInvoiceTransactions.push({
          ...invoiceSummary,
          id: `t-inst-${invoiceSummary.id}-${i}`,
          invoiceId: invoiceSummary.id,
          amount: parseFloat(installmentValue.toFixed(2)),
          date: format(newDueDate, 'yyyy-MM-dd'),
          competenceDate: format(competenceDate, 'yyyy-MM-dd'),
          description: `${invoiceSummary.description.split(' (')[0]} (${
            i + 1
          }/${installments})`,
          installments: installments, // Store total number of installments on each child
          status: undefined, // Let status be re-evaluated
          customTotal: undefined, // Clear summary-only fields
          customFirstDate: undefined,
        });
      }
      return [...otherTransactions, ...newInvoiceTransactions].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );
    });
  };

  const handleAddWallet = (wallet: Omit<Wallet, 'id'>) => {
    const newWallet = { ...wallet, id: `w${Date.now()}` };
    setWallets((prev) => [...prev, newWallet]);
  };

  const handleUpdateWallet = (updatedWallet: Wallet) => {
    setWallets(
      wallets.map((w) => (w.id === updatedWallet.id ? updatedWallet : w))
    );
  };

  const handleUpdateOrder = (updatedOrder: Pedido) => {
    const newOrders = orders.map((o) =>
      o.id === updatedOrder.id ? updatedOrder : o
    );
    setOrders(newOrders);
  };

  const handleAddOrder = (orderData: {
    id: string;
    cliente: string;
    valorVenda: number;
  }): Pedido => {
    const newOrder: Pedido = {
      ...orderData,
      custoProjetado: 0,
      custoReal: 0,
      lucroReal: orderData.valorVenda,
      netMarginRealizada: 100,
      detalhesCusto: {
        projetado: {
          malha: 0,
          costura: 0,
          silk: 0,
          impostos: 0,
          frete: 0,
          extras: 0,
          total: 0,
        },
        realizado: {
          malha: 0,
          costura: 0,
          silk: 0,
          impostos: 0,
          frete: 0,
          extras: 0,
          total: 0,
        },
      },
    };
    setOrders((prev) => [...prev, newOrder]);
    return newOrder;
  };

  const renderContent = () => {
    switch (activeTab.id) {
      case 'dashboard':
        return (
          <Dashboard
            wallets={wallets}
            transactions={transactions}
            onAddWallet={handleAddWallet}
            onUpdateWallet={handleUpdateWallet}
            onEditTransaction={handleBeginEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onToggleTransactionStatus={handleToggleStatus}
          />
        );
      case 'liquidez':
        return <Liquidez transactions={transactions} />;
      case 'conciliacao':
        return (
          <Conciliacao
            wallets={wallets}
            onImportTransactions={handleImportTransactions}
            setActiveTab={setActiveTab}
          />
        );
      case 'lucratividade':
        return (
          <Lucratividade
            orders={orders}
            onAddOrder={handleAddOrder}
            onUpdateOrder={handleUpdateOrder}
          />
        );
      case 'nfe':
        return (
          <NotasFiscais
            transactions={transactions}
            wallets={wallets}
            onImportNFe={handleImportNFe}
            setActiveTab={setActiveTab}
            onUpdateInvoiceTransactions={handleUpdateInvoiceTransactions}
            onDeleteTransaction={handleDeleteTransaction}
          />
        );
      case 'relatorios':
        return (
          <RelatoriosAvancados
            transactions={transactions}
            wallets={wallets}
            onStatusToggle={handleToggleStatus}
          />
        );
      case 'glossario':
        return <Glossario />;
      default:
        return (
          <Dashboard
            wallets={wallets}
            transactions={transactions}
            onAddWallet={handleAddWallet}
            onUpdateWallet={handleUpdateWallet}
            onEditTransaction={handleBeginEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onToggleTransactionStatus={handleToggleStatus}
          />
        );
    }
  };

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderContent()}

      <button
        onClick={() => {
          setEditingTransaction(null);
          setTransactionModalOpen(true);
        }}
        className="fixed bottom-8 right-8 bg-[#000000] text-white rounded-full p-4 shadow-lg hover:bg-[#545454] transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#72BF03] no-print"
        aria-label="Adicionar Novo Lançamento"
        title="Novo Lançamento"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-8 w-8"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 6v12m6-6H6"
          />
        </svg>
      </button>

      <TransactionModal
        isOpen={isTransactionModalOpen}
        onClose={() => setTransactionModalOpen(false)}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        wallets={wallets}
        editingData={editingTransaction}
      />
    </Layout>
  );
};

export default App;
