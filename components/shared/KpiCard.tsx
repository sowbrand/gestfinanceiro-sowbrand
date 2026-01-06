
import React from 'react';
import type { KpiData } from '../../types';

const InfoIcon: React.FC<{className?: string}> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

const TrendArrow: React.FC<{type: 'increase' | 'decrease'}> = ({ type }) => {
    if (type === 'increase') {
        return <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>;
    }
    return <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 17l5-5m0 0l-5-5m5 5H6" /></svg>;
};


const KpiCard: React.FC<{ kpi: KpiData, className?: string }> = ({ kpi, className }) => {
  return (
    <div className={`p-6 rounded-lg shadow-md transition-transform hover:scale-105 flex flex-col justify-between ${className}`}>
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-[#545454] uppercase tracking-wider font-montserrat">{kpi.title}</h3>
          <div className="relative group">
              <InfoIcon className="h-5 w-5 text-gray-400 cursor-pointer" />
              <div className="absolute bottom-full right-0 mb-2 w-48 bg-black text-white text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10">
                  {kpi.description}
              </div>
          </div>
        </div>
        <p className="mt-2 text-3xl font-bold text-[#000000]">{kpi.value}</p>
      </div>
      {kpi.change && kpi.changeType && (
        <div className="mt-4 flex items-center space-x-1 text-sm">
            <TrendArrow type={kpi.changeType} />
            <span className={kpi.changeType === 'increase' ? 'text-green-600' : 'text-red-600'}>
                <b className="font-bold">{kpi.change}</b>
            </span>
            <span className="text-gray-500">vs. Mês Anterior</span>
        </div>
      )}
    </div>
  );
};

export default KpiCard;
