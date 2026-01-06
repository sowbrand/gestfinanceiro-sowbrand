
import React, { useState, useEffect } from 'react';
import type { Pedido, CostDetail } from '../../types';

interface CostEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    pedido: Pedido;
    onSave: (pedidoId: string, newCosts: Omit<CostDetail, 'total'>) => void;
    costType: 'projetado' | 'realizado';
}

const CostEditModal: React.FC<CostEditModalProps> = ({ isOpen, onClose, pedido, onSave, costType }) => {
    const [costs, setCosts] = useState(pedido.detalhesCusto[costType]);

    useEffect(() => {
        if (isOpen) {
            setCosts(pedido.detalhesCusto[costType]);
        }
    }, [pedido, isOpen, costType]);
    
    if (!isOpen) return null;

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setCosts(prev => ({
            ...prev,
            [name]: parseFloat(value) || 0
        }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const { total, ...newCosts } = costs;
        onSave(pedido.id, newCosts);
    };

    const costFields: (keyof Omit<CostDetail, 'total'>)[] = [
        'malha', 'costura', 'silk', 'impostos', 'frete', 'extras',
        'modelagem', 'corte', 'tinturaria', 'bordado', 'impressao_dtf', 'prensa_dtf', 'acabamento'
    ];

    const title = costType === 'projetado' ? 'Editar Custos Projetados' : 'Atualizar Custos Realizados';

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl p-6 sm:p-8 w-full max-w-2xl max-h-full overflow-y-auto" onClick={e => e.stopPropagation()}>
                <form onSubmit={handleSubmit}>
                    <div className="flex justify-between items-center border-b pb-4">
                        <h2 className="text-2xl font-bold font-montserrat">{title} - Pedido {pedido.id}</h2>
                        <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>
                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {costFields.map(field => (
                             <div key={field}>
                                <label htmlFor={`${field}-${costType}`} className="block text-sm font-medium text-gray-700 capitalize">{field.replace('_', ' ')}</label>
                                <input 
                                    type="number" 
                                    id={`${field}-${costType}`} 
                                    name={field}
                                    value={costs[field] || ''}
                                    onChange={handleInputChange}
                                    className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm"
                                    placeholder="0.00"
                                />
                            </div>
                        ))}
                    </div>
                    <div className="mt-8 pt-6 border-t flex justify-end">
                         <button type="button" onClick={onClose} className="bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded-lg mr-2 hover:bg-gray-300 transition-colors">
                            Cancelar
                        </button>
                        <button type="submit" className="bg-[#72BF03] text-white font-bold py-2 px-6 rounded-lg hover:bg-green-700 transition-colors">
                            Salvar Custos
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CostEditModal;
