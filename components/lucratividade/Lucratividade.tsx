
import React, { useState, useEffect } from 'react';
import type { Pedido, CostDetail } from '../../types';
import Card from '../shared/Card';
import CostEditModal from './CostEditModal';

interface NewOrderModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (orderData: { id: string, cliente: string, valorVenda: number }) => void;
    existingIds: string[];
}

const NewOrderModal: React.FC<NewOrderModalProps> = ({ isOpen, onClose, onSave, existingIds }) => {
    const [id, setId] = useState('');
    const [cliente, setCliente] = useState('');
    const [valorVenda, setValorVenda] = useState<number | ''>('');
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!id || !cliente || !valorVenda) {
            setError('Todos os campos são obrigatórios.');
            return;
        }
        if (existingIds.includes(id.toUpperCase())) {
            setError(`O identificador "${id.toUpperCase()}" já existe. Use um diferente.`);
            return;
        }
        onSave({ id: id.toUpperCase(), cliente, valorVenda: Number(valorVenda) });
        // Reset state for next time
        setId('');
        setCliente('');
        setValorVenda('');
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl p-6 sm:p-8 w-full max-w-md" onClick={e => e.stopPropagation()}>
                <form onSubmit={handleSubmit}>
                    <h2 className="text-2xl font-bold font-montserrat mb-6">Criar Novo Pedido</h2>
                    {error && <p className="bg-red-100 text-red-700 p-3 rounded-md mb-4 text-sm">{error}</p>}
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="orderId" className="block text-sm font-medium text-gray-700">Identificador (ex: P1003)</label>
                            <input type="text" id="orderId" value={id} onChange={e => setId(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                        </div>
                        <div>
                            <label htmlFor="clientName" className="block text-sm font-medium text-gray-700">Nome do Cliente</label>
                            <input type="text" id="clientName" value={cliente} onChange={e => setCliente(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                        </div>
                        <div>
                            <label htmlFor="saleValue" className="block text-sm font-medium text-gray-700">Valor da Venda (R$)</label>
                            <input type="number" id="saleValue" value={valorVenda} onChange={e => setValorVenda(parseFloat(e.target.value))} required placeholder="12500.00" className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm" />
                        </div>
                    </div>
                    <div className="mt-8 pt-6 border-t flex justify-end">
                        <button type="button" onClick={onClose} className="bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded-lg mr-2 hover:bg-gray-300 transition-colors">Cancelar</button>
                        <button type="submit" className="bg-[#72BF03] text-white font-bold py-2 px-6 rounded-lg hover:bg-green-700 transition-colors">Criar Pedido</button>
                    </div>
                </form>
            </div>
        </div>
    );
};


const CostList: React.FC<{ data: CostDetail }> = ({ data }) => (
    <div className="space-y-2 text-sm">
        {Object.entries(data)
            .filter(([key, value]) => key !== 'total' && typeof value === 'number' && value > 0)
            .map(([key, value]) => (
             <div key={key} className="flex justify-between border-b pb-1">
                <span className="text-[#545454] capitalize">{key.replace('_', ' ')}</span>
                <span className="font-semibold">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value as number)}</span>
            </div>
        ))}
         <div className="flex justify-between pt-2 font-bold">
            <span>Total</span>
            <span>{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(data.total)}</span>
        </div>
    </div>
);

interface LucratividadeProps {
    orders: Pedido[];
    onAddOrder: (orderData: { id: string, cliente: string, valorVenda: number }) => Pedido;
    onUpdateOrder: (order: Pedido) => void;
}

const Lucratividade: React.FC<LucratividadeProps> = ({ orders, onAddOrder, onUpdateOrder }) => {
    const [selectedPedido, setSelectedPedido] = useState<Pedido | null>(orders.length > 0 ? orders[0] : null);
    const [isProjectedEditModalOpen, setIsProjectedEditModalOpen] = useState(false);
    const [isRealizedEditModalOpen, setIsRealizedEditModalOpen] = useState(false);
    const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);

    useEffect(() => {
        if (selectedPedido && !orders.find(o => o.id === selectedPedido.id)) {
            setSelectedPedido(orders.length > 0 ? orders[0] : null);
        } else if (!selectedPedido && orders.length > 0) {
            setSelectedPedido(orders[0]);
        }
    }, [orders, selectedPedido]);

    const handleSaveCosts = (pedidoId: string, newCosts: Omit<CostDetail, 'total'>, costType: 'projetado' | 'realizado') => {
        const pedido = orders.find(p => p.id === pedidoId);
        if (!pedido) return;

        const newTotal = Object.values(newCosts).reduce((sum, val) => sum + (val || 0), 0);
        let updatedPedido: Pedido;

        if (costType === 'projetado') {
            const updatedProjetado = { ...pedido.detalhesCusto.projetado, ...newCosts, total: newTotal };
            updatedPedido = {
                ...pedido,
                custoProjetado: newTotal,
                detalhesCusto: { ...pedido.detalhesCusto, projetado: updatedProjetado },
            };
        } else { // realizado
            const updatedRealizado = { ...pedido.detalhesCusto.realizado, ...newCosts, total: newTotal };
            const newLucroReal = pedido.valorVenda - newTotal;
            const newNetMargin = (newLucroReal / pedido.valorVenda) * 100;
            updatedPedido = {
                ...pedido,
                custoReal: newTotal,
                lucroReal: newLucroReal,
                netMarginRealizada: parseFloat(newNetMargin.toFixed(1)),
                detalhesCusto: { ...pedido.detalhesCusto, realizado: updatedRealizado },
            };
        }
        
        onUpdateOrder(updatedPedido);
        setSelectedPedido(updatedPedido);
        setIsProjectedEditModalOpen(false);
        setIsRealizedEditModalOpen(false);
    };

    const handleCreateOrder = (orderData: { id: string, cliente: string, valorVenda: number }) => {
        const newOrder = onAddOrder(orderData);
        setSelectedPedido(newOrder);
        setIsNewOrderModalOpen(false);
    };

    const handleOpenRealizedModal = () => {
        if (selectedPedido && selectedPedido.detalhesCusto.realizado.total === 0 && selectedPedido.detalhesCusto.projetado.total > 0) {
            const updatedPedido = {
                ...selectedPedido,
                detalhesCusto: {
                    ...selectedPedido.detalhesCusto,
                    realizado: { ...selectedPedido.detalhesCusto.projetado }
                },
            };
            
            const newTotal = updatedPedido.detalhesCusto.realizado.total;
            const newLucroReal = updatedPedido.valorVenda - newTotal;
            const newNetMargin = (newLucroReal / updatedPedido.valorVenda) * 100;
            
            updatedPedido.custoReal = newTotal;
            updatedPedido.lucroReal = newLucroReal;
            updatedPedido.netMarginRealizada = parseFloat(newNetMargin.toFixed(1));

            onUpdateOrder(updatedPedido);
            setSelectedPedido(updatedPedido);
        }
        setIsRealizedEditModalOpen(true);
    };

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Lucratividade por Pedido (Unit Economics)</h1>
          <p className="text-[#545454] mt-1">Analise a rentabilidade real de cada venda e entenda onde o dinheiro está sendo ganho ou perdido.</p>
        </div>

        <div className="lg:flex lg:space-x-6">
          <div className="lg:w-1/3">
              <Card>
                  <h3 className="font-montserrat font-semibold mb-4">Pedidos</h3>
                  <div className="space-y-2">
                      {orders.map(p => (
                          <div key={p.id} 
                              onClick={() => setSelectedPedido(p)}
                              className={`p-3 rounded-lg cursor-pointer transition-colors ${selectedPedido?.id === p.id ? 'bg-[#72BF03] text-white shadow-md' : 'bg-gray-100 hover:bg-gray-200'}`}>
                              <p className="font-bold">{p.id} - {p.cliente}</p>
                              <p className="text-sm">Lucro: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.lucroReal)}</p>
                          </div>
                      ))}
                  </div>
                   <button onClick={() => setIsNewOrderModalOpen(true)} className="mt-4 w-full bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors">
                        + Novo Pedido
                    </button>
              </Card>
          </div>
          <div className="lg:w-2/3 mt-6 lg:mt-0">
              {selectedPedido ? (
              <Card>
                  <h3 className="text-2xl font-bold font-montserrat mb-1">Pedido {selectedPedido.id}: Real vs. Projetado</h3>
                  <p className="text-[#545454] mb-6">Cliente: {selectedPedido.cliente}</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div>
                          <div className="flex justify-between items-center mb-2">
                            <h4 className="font-bold font-montserrat text-lg">Custo Projetado</h4>
                            <button onClick={() => setIsProjectedEditModalOpen(true)} className="text-sm bg-[#545454] text-white font-bold py-1 px-3 rounded-lg hover:bg-[#000000] transition-colors">
                                Editar Custos
                            </button>
                          </div>
                          <CostList data={selectedPedido.detalhesCusto.projetado} />
                      </div>
                      <div>
                           <div className="flex justify-between items-center mb-2">
                            <h4 className="font-bold font-montserrat text-lg">Custo Realizado</h4>
                            <button onClick={handleOpenRealizedModal} className="text-sm border border-[#72BF03] text-[#72BF03] font-bold py-1 px-3 rounded-lg hover:bg-green-50 transition-colors">
                                Atualizar Realizado
                            </button>
                          </div>
                          <CostList data={selectedPedido.detalhesCusto.realizado} />
                      </div>
                  </div>

                  <div className="mt-8 pt-6 border-t">
                      <h3 className="text-xl font-semibold font-montserrat mb-4">Análise Final de Lucratividade</h3>
                      <div className="space-y-3">
                          <div className="flex justify-between items-center text-lg">
                              <span className="text-[#545454]">Valor da Venda:</span>
                              <span className="font-bold">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedPedido.valorVenda)}</span>
                          </div>
                          <div className="flex justify-between items-center text-lg">
                              <span className="text-[#545454]">Custo Real:</span>
                              <span className="font-bold text-red-600">({new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedPedido.custoReal)})</span>
                          </div>
                          <div className="flex justify-between items-center text-2xl bg-gray-100 p-3 rounded-lg">
                              <span className="font-bold font-montserrat text-[#000000]">Lucro Real:</span>
                              <span className="font-bold text-[#72BF03]">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedPedido.lucroReal)}</span>
                          </div>
                          <div className="flex justify-between items-center text-2xl bg-gray-100 p-3 rounded-lg">
                              <span className="font-bold font-montserrat text-[#000000]">Net Margin Realizada:</span>
                              <span className="font-bold text-[#72BF03]">{selectedPedido.netMarginRealizada}%</span>
                          </div>
                      </div>
                  </div>
              </Card>
              ) : (
                  <Card className="flex items-center justify-center h-full">
                      <p className="text-[#545454]">Selecione um pedido para ver os detalhes ou crie um novo.</p>
                  </Card>
              )}
          </div>
        </div>
      </div>
      {selectedPedido && (
        <>
            <CostEditModal 
                isOpen={isProjectedEditModalOpen}
                onClose={() => setIsProjectedEditModalOpen(false)}
                pedido={selectedPedido}
                // FIX: Changed from spread operator `...args` to explicit parameters to fix TypeScript error.
                onSave={(pedidoId, newCosts) => handleSaveCosts(pedidoId, newCosts, 'projetado')}
                costType="projetado"
            />
            <CostEditModal 
                isOpen={isRealizedEditModalOpen}
                onClose={() => setIsRealizedEditModalOpen(false)}
                pedido={selectedPedido}
                // FIX: Changed from spread operator `...args` to explicit parameters to fix TypeScript error.
                onSave={(pedidoId, newCosts) => handleSaveCosts(pedidoId, newCosts, 'realizado')}
                costType="realizado"
            />
        </>
      )}
      <NewOrderModal 
        isOpen={isNewOrderModalOpen}
        onClose={() => setIsNewOrderModalOpen(false)}
        onSave={handleCreateOrder}
        existingIds={orders.map(o => o.id)}
      />
    </>
  );
};

export default Lucratividade;
