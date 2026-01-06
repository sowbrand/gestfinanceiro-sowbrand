
import React, { useState } from 'react';
import Card from '../shared/Card';

const terms = [
  {
    term: 'Demonstrativo de Resultados (DRE)',
    definition: 'Um relatório que mostra se a empresa teve lucro ou prejuízo em um período. Ele lista todas as receitas (vendas) e subtrai todos os custos e despesas. É a "foto" da lucratividade da empresa.'
  },
  {
    term: 'Custo da Mercadoria Vendida (CMV)',
    definition: 'O custo direto para produzir o que você vende. Na SowBrand, isso inclui malha, costura, silk e qualquer outro custo direto de produção. Não inclui salários administrativos ou aluguel.'
  },
  {
    term: 'Despesas Operacionais',
    definition: 'As despesas para manter a empresa funcionando, que não estão diretamente ligadas à produção. Exemplos: salários da equipe de vendas, marketing, aluguel do escritório, software.'
  },
  {
    term: 'Margem Bruta',
    definition: 'A diferença entre o que você faturou com as vendas e o custo direto para produzir (CMV). É o lucro que sobra para pagar as despesas operacionais e ainda ter lucro no final.'
  },
  {
    term: 'Capital de Giro',
    definition: 'O dinheiro que a empresa precisa para manter a operação diária funcionando. É a diferença entre o que você tem a receber de clientes (contas a receber) e o que tem a pagar a fornecedores (contas a pagar).'
  }
];

const AccordionItem: React.FC<{term: string, definition: string, isOpen: boolean, onClick: () => void}> = ({ term, definition, isOpen, onClick }) => {
    return (
        <div className="border-b">
            <button onClick={onClick} className="w-full text-left py-4 px-2 flex justify-between items-center hover:bg-gray-50 focus:outline-none">
                <span className="text-lg font-semibold font-montserrat">{term}</span>
                 <svg className={`w-6 h-6 transform transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            {isOpen && (
                <div className="px-4 pb-4 text-[#545454] leading-relaxed">
                    {definition}
                </div>
            )}
        </div>
    )
}

const Glossario: React.FC = () => {
    const [openIndex, setOpenIndex] = useState<number | null>(0);

    const handleClick = (index: number) => {
        setOpenIndex(openIndex === index ? null : index);
    }
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold font-montserrat text-[#000000]">Glossário Financeiro</h1>
        <p className="text-[#545454] mt-1">Conceitos financeiros importantes explicados de forma simples e direta para o dia a dia.</p>
      </div>

      <Card>
        <div className="space-y-2">
            {terms.map((item, index) => (
                <AccordionItem 
                    key={item.term}
                    term={item.term}
                    definition={item.definition}
                    isOpen={openIndex === index}
                    onClick={() => handleClick(index)}
                />
            ))}
        </div>
      </Card>
    </div>
  );
};

export default Glossario;
