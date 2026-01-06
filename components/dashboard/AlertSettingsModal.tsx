
import React, { useState, useEffect } from 'react';
import type { AlertSettings } from '../../types';

interface AlertSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    settings: AlertSettings;
    onSave: (newSettings: AlertSettings) => void;
}

const AlertSettingsModal: React.FC<AlertSettingsModalProps> = ({ isOpen, onClose, settings, onSave }) => {
    const [currentSettings, setCurrentSettings] = useState<AlertSettings>(settings);

    useEffect(() => {
        setCurrentSettings(settings);
    }, [settings]);

    if (!isOpen) {
        return null;
    }

    const handleSave = () => {
        onSave(currentSettings);
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center border-b pb-3">
                    <h2 className="text-xl font-bold font-montserrat">Configurar Alertas Proativos</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                
                <div className="mt-4 space-y-6">
                    {/* Alerta de Fundos Insuficientes */}
                    <div>
                        <div className="flex items-center justify-between">
                            <label htmlFor="insufficientFunds" className="font-semibold text-gray-700">Alerta de Fundos Insuficientes</label>
                            <input type="checkbox" id="insufficientFunds" checked={currentSettings.insufficientFunds.enabled} onChange={e => setCurrentSettings({...currentSettings, insufficientFunds: {...currentSettings.insufficientFunds, enabled: e.target.checked}})} className="h-4 w-4 text-[#72BF03] border-gray-300 rounded focus:ring-[#72BF03]"/>
                        </div>
                        <p className="text-sm text-gray-500">Notificar sobre contas a pagar sem cobertura de caixa projetada.</p>
                        <div className="mt-2">
                            <label htmlFor="daysInAdvance" className="text-sm font-medium text-gray-700">Alertar com quantos dias de antecedência?</label>
                            <input type="number" id="daysInAdvance" value={currentSettings.insufficientFunds.daysInAdvance} onChange={e => setCurrentSettings({...currentSettings, insufficientFunds: {...currentSettings.insufficientFunds, daysInAdvance: parseInt(e.target.value, 10)}})} disabled={!currentSettings.insufficientFunds.enabled} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm disabled:bg-gray-50" />
                        </div>
                    </div>
                    
                    {/* Alerta de Receita Alta */}
                     <div>
                        <div className="flex items-center justify-between">
                            <label htmlFor="highRevenue" className="font-semibold text-gray-700">Alerta de Receita Inesperada</label>
                            <input type="checkbox" id="highRevenue" checked={currentSettings.highRevenue.enabled} onChange={e => setCurrentSettings({...currentSettings, highRevenue: {...currentSettings.highRevenue, enabled: e.target.checked}})} className="h-4 w-4 text-[#72BF03] border-gray-300 rounded focus:ring-[#72BF03]"/>
                        </div>
                        <p className="text-sm text-gray-500">Notificar quando um recebimento for maior que o esperado.</p>
                         <div className="mt-2">
                            <label htmlFor="percentageThreshold" className="text-sm font-medium text-gray-700">Alertar se for acima de (%):</label>
                            <input type="number" id="percentageThreshold" value={currentSettings.highRevenue.percentageThreshold} onChange={e => setCurrentSettings({...currentSettings, highRevenue: {...currentSettings.highRevenue, percentageThreshold: parseInt(e.target.value, 10)}})} disabled={!currentSettings.highRevenue.enabled} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm disabled:bg-gray-50" />
                        </div>
                    </div>

                    {/* Alerta de Necessidade de Caixa Futura */}
                    <div>
                        <div className="flex items-center justify-between">
                            <label htmlFor="futureCashNeed" className="font-semibold text-gray-700">Alerta de Margem de Segurança</label>
                            <input type="checkbox" id="futureCashNeed" checked={currentSettings.futureCashNeed.enabled} onChange={e => setCurrentSettings({...currentSettings, futureCashNeed: {...currentSettings.futureCashNeed, enabled: e.target.checked}})} className="h-4 w-4 text-[#72BF03] border-gray-300 rounded focus:ring-[#72BF03]"/>
                        </div>
                        <p className="text-sm text-gray-500">Notificar quando o saldo projetado ficar abaixo da margem de segurança.</p>
                         <div className="mt-2">
                            <label htmlFor="safetyMargin" className="text-sm font-medium text-gray-700">Margem de segurança (R$):</label>
                            <input type="number" id="safetyMargin" value={currentSettings.futureCashNeed.safetyMargin} onChange={e => setCurrentSettings({...currentSettings, futureCashNeed: {...currentSettings.futureCashNeed, safetyMargin: parseInt(e.target.value, 10)}})} disabled={!currentSettings.futureCashNeed.enabled} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#72BF03] focus:border-[#72BF03] sm:text-sm disabled:bg-gray-50" />
                        </div>
                    </div>
                </div>

                <div className="mt-6 pt-4 border-t flex justify-end">
                    <button onClick={onClose} className="bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded-lg mr-2 hover:bg-gray-300 transition-colors">
                        Cancelar
                    </button>
                    <button onClick={handleSave} className="bg-[#72BF03] text-white font-bold py-2 px-4 rounded-lg hover:bg-green-700 transition-colors">
                        Salvar Configurações
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AlertSettingsModal;
