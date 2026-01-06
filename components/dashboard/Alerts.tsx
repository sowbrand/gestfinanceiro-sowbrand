
import React, { useState, useMemo } from 'react';
import { addDays, subDays, isWithinInterval, parseISO, startOfDay, differenceInDays } from 'date-fns';
import Card from '../shared/Card';
import type { Alert, AlertSettings, ManualTransaction, Wallet } from '../../types';
import AlertSettingsModal from './AlertSettingsModal';
import { getTransactionStatus } from '../../utils/filterLogic';

const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const AlertIcon: React.FC<{ type: Alert['type'] }> = ({ type }) => {
    switch (type) {
        case 'critical':
            return <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
        case 'warning':
            return <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
        case 'info':
            return <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
    }
};

const getBorderColor = (type: Alert['type']) => {
    switch (type) {
        case 'critical': return 'border-red-500';
        case 'warning': return 'border-yellow-500';
        case 'info': return 'border-blue-500';
    }
}

interface AlertsProps {
    wallets: Wallet[];
    transactions: ManualTransaction[];
}

const Alerts: React.FC<AlertsProps> = ({ wallets, transactions }) => {
    const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [settings, setSettings] = useState<AlertSettings>({
        insufficientFunds: { enabled: true, daysInAdvance: 7 },
        highRevenue: { enabled: true, percentageThreshold: 15000 }, // Using as a flat value for now
        futureCashNeed: { enabled: true, safetyMargin: 5000 }
    });
    
    const alerts = useMemo<Alert[]>(() => {
        const generatedAlerts: Alert[] = [];
        const today = startOfDay(new Date());

        // --- 1. Insufficient Funds Logic ---
        if (settings.insufficientFunds.enabled) {
            const lookAheadEndDate = addDays(today, settings.insufficientFunds.daysInAdvance);
            const currentBalance = wallets.reduce((acc, w) => acc + w.balance, 0);

            const relevantTransactions = transactions
                .filter(t => {
                    const status = getTransactionStatus(t);
                    const tDate = parseISO(t.date);
                    return (status === 'pending' || status === 'overdue') && isWithinInterval(tDate, { start: today, end: lookAheadEndDate });
                })
                .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

            let projectedBalance = currentBalance;
            let foundCritical = false;

            for (const tx of relevantTransactions) {
                if (foundCritical) break;
                const change = tx.type === 'entrada' ? tx.amount : -tx.amount;
                projectedBalance += change;

                if (projectedBalance < 0 && tx.type === 'saida') {
                    const daysRemaining = differenceInDays(parseISO(tx.date), today);
                    generatedAlerts.push({
                        id: `insufficient-funds-${tx.id}`,
                        type: 'critical',
                        title: `Cobertura de Caixa Negativa em ${daysRemaining} dia(s)`,
                        message: `O pagamento de '${tx.description}' de ${formatCurrency(tx.amount)} pode deixar seu caixa negativo. Saldo projetado: ${formatCurrency(projectedBalance)}.`,
                        recommendedAction: "Adie pagamentos ou antecipe recebíveis para garantir a cobertura."
                    });
                    foundCritical = true;
                }
            }
        }
        
        // --- 2. Safety Margin Logic ---
        if (settings.futureCashNeed.enabled) {
            const lookAheadEndDate = addDays(today, 30);
            const currentBalance = wallets.reduce((acc, w) => acc + w.balance, 0);
            
            const futureTransactions = transactions.filter(t => {
                const status = getTransactionStatus(t);
                const tDate = parseISO(t.date);
                return (status === 'pending' || status === 'overdue') && isWithinInterval(tDate, { start: today, end: lookAheadEndDate });
            });

            const projectedChange = futureTransactions.reduce((acc, t) => t.type === 'entrada' ? acc + t.amount : acc - t.amount, 0);
            const projectedBalance = currentBalance + projectedChange;

            if (projectedBalance < settings.futureCashNeed.safetyMargin) {
                 generatedAlerts.push({
                    id: 'safety-margin-alert',
                    type: 'warning',
                    title: 'Atenção à Margem de Segurança',
                    message: `Sua projeção de caixa para os próximos 30 dias é de ${formatCurrency(projectedBalance)}, abaixo da sua margem de segurança de ${formatCurrency(settings.futureCashNeed.safetyMargin)}.`,
                    recommendedAction: "Considere antecipar recebíveis ou renegociar pagamentos para manter a liquidez."
                });
            }
        }

        // --- 3. High Revenue Logic (Simplified) ---
        if (settings.highRevenue.enabled) {
            const sevenDaysAgo = subDays(today, 7);
            const highValueTransactions = transactions.filter(t => {
                const status = getTransactionStatus(t);
                const tDate = parseISO(t.date);
                return t.type === 'entrada' && 
                       status === 'completed' && 
                       isWithinInterval(tDate, { start: sevenDaysAgo, end: today }) &&
                       t.amount > settings.highRevenue.percentageThreshold;
            });

            highValueTransactions.forEach(tx => {
                generatedAlerts.push({
                    id: `high-revenue-${tx.id}`,
                    type: 'info',
                    title: 'Recebimento Acima do Padrão',
                    message: `Um recebimento de ${formatCurrency(tx.amount)} (${tx.description}) foi concluído. Verifique se o valor está correto.`,
                    recommendedAction: "Confirme com o cliente e ajuste o contas a receber se necessário."
                });
            });
        }
        
        return generatedAlerts;
    }, [transactions, wallets, settings]);

    const dismissAlert = (id: string) => {
        setDismissedAlerts(prev => [...prev, id]);
    };

    const displayedAlerts = alerts.filter(a => !dismissedAlerts.includes(a.id));

    return (
        <>
            <Card>
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-semibold font-montserrat">Alertas Proativos de Caixa</h2>
                    <button onClick={() => setIsModalOpen(true)} className="text-sm text-[#545454] hover:text-[#000000] flex items-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        Configurar Alertas
                    </button>
                </div>

                {displayedAlerts.length === 0 ? (
                    <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-100 rounded-md text-green-800">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <div>
                            <p className="font-semibold text-sm">Tudo certo por aqui!</p>
                            <p className="text-xs text-green-700">Nenhuma anomalia detectada na sua projeção de caixa atual.</p>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                        {displayedAlerts.map(alert => (
                            <div key={alert.id} className={`p-3 rounded-lg border-l-4 ${getBorderColor(alert.type)} bg-gray-50`}>
                                <div className="flex">
                                    <div className="flex-shrink-0">
                                        <AlertIcon type={alert.type} />
                                    </div>
                                    <div className="ml-3 flex-grow">
                                        <h3 className="text-md font-bold text-[#000000]">{alert.title}</h3>
                                        <div className="text-sm text-[#545454] mt-1">
                                            <p>{alert.message}</p>
                                        </div>
                                    </div>
                                    <div className="ml-4 flex-shrink-0 self-start">
                                        <button onClick={() => dismissAlert(alert.id)} className="text-gray-400 hover:text-gray-600">
                                            <span className="sr-only">Dispensar</span>
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
            <AlertSettingsModal 
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                settings={settings}
                onSave={(newSettings) => {
                    setSettings(newSettings);
                    setIsModalOpen(false);
                }}
            />
        </>
    );
};

export default Alerts;
