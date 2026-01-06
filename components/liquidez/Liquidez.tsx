
import React, { useState, useMemo } from 'react';
import Card from '../shared/Card';
import type { ManualTransaction, CalendarEvent } from '../../types';

const getDaysInMonth = (year: number, month: number) => {
  const date = new Date(year, month, 1);
  const days = [];
  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
};

interface LiquidezProps {
  transactions: ManualTransaction[];
}

const Liquidez: React.FC<LiquidezProps> = ({ transactions }) => {
  const [currentDate, setCurrentDate] = useState(new Date(2026, 0, 1)); // January 2026
  
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const calendarData = useMemo(() => {
    const data: { [key: string]: CalendarEvent[] } = {};
    transactions.forEach(t => {
      const dateString = t.date;
      if (!data[dateString]) {
        data[dateString] = [];
      }
      data[dateString].push({
        type: t.type,
        description: t.description,
        value: t.amount
      });
    });
    return data;
  }, [transactions]);
  
  const daysOfMonth = getDaysInMonth(year, month);
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  
  const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };
  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const isPrevMonthDisabled = year === 2026 && month === 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Calendário de Liquidez</h1>
        <p className="text-[#545454] mt-1">Visualize suas entradas e saídas de caixa dia a dia para antecipar necessidades.</p>
      </div>
      <Card>
        <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold font-montserrat">{monthNames[month]} {year}</h2>
            <div className="flex space-x-2">
              <button onClick={goToPreviousMonth} disabled={isPrevMonthDisabled} className="p-2 rounded-full hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
              </button>
              <button onClick={goToNextMonth} className="p-2 rounded-full hover:bg-gray-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" /></svg>
              </button>
            </div>
        </div>
        <div className="grid grid-cols-7 gap-px bg-gray-200 border border-gray-200">
          {weekDays.map(day => (
            <div key={day} className="text-center font-semibold py-2 bg-white text-sm text-[#545454]">{day}</div>
          ))}
          {Array.from({ length: firstDayOfMonth }).map((_, i) => (
            <div key={`empty-${i}`} className="bg-gray-50"></div>
          ))}
          {daysOfMonth.map(day => {
            const dateString = day.toISOString().split('T')[0];
            const dayEvents = calendarData[dateString] || [];
            
            return (
              <div key={day.toString()} className="h-32 bg-white p-2 flex flex-col overflow-hidden">
                <span className="font-semibold text-gray-800">{day.getDate()}</span>
                <div className="mt-1 flex-1 space-y-1 overflow-y-auto text-xs [&::-webkit-scrollbar]:hidden">
                  {dayEvents.length > 0 && dayEvents.length <= 3 ? (
                    dayEvents.map((event, index) => (
                      <div key={index} className={`p-1 rounded ${event.type === 'entrada' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                        <p className="truncate font-medium">{event.description}</p>
                        <p className="font-bold">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(event.value)}</p>
                      </div>
                    ))
                  ) : dayEvents.length > 3 ? (
                    <div className="flex flex-wrap items-start gap-1 pt-2 bg-transparent">
                        {dayEvents.some(e => e.type === 'entrada') && (
                            <div className="relative group">
                                <span className="cursor-pointer text-xs font-bold bg-green-100 text-green-800 px-2 py-1 rounded-full">E</span>
                                <div className="absolute bottom-full mb-2 w-64 bg-black text-white text-xs rounded py-2 px-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10">
                                    <h4 className="font-bold border-b pb-1 mb-1">Entradas</h4>
                                    {dayEvents.filter(e => e.type === 'entrada').map((e, i) => (
                                        <p key={i}>{e.description}: <span className="font-semibold">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(e.value)}</span></p>
                                    ))}
                                </div>
                            </div>
                        )}
                        {dayEvents.some(e => e.type === 'saida') && (
                            <div className="relative group">
                                <span className="cursor-pointer text-xs font-bold bg-red-100 text-red-800 px-2 py-1 rounded-full">S</span>
                                 <div className="absolute bottom-full mb-2 w-64 bg-black text-white text-xs rounded py-2 px-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10">
                                    <h4 className="font-bold border-b pb-1 mb-1">Saídas</h4>
                                    {dayEvents.filter(s => s.type === 'saida').map((s, i) => (
                                        <p key={i}>{s.description}: <span className="font-semibold">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(s.value)}</span></p>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};

export default Liquidez;
