
import type { Tab } from './types';

export const TABS: Tab[] = [
  { id: 'dashboard', label: 'Dashboard Financeiro' },
  { id: 'liquidez', label: 'Calendário de Liquidez' },
  { id: 'conciliacao', label: 'Conciliação Inteligente' },
  { id: 'lucratividade', label: 'Lucratividade por Pedido' },
  { id: 'nfe', label: 'Notas Fiscais' },
  { id: 'relatorios', label: 'Relatórios' },
  { id: 'glossario', label: 'Glossário Financeiro' },
];

export const TRANSACTION_CATEGORIES: Record<string, Record<string, string[]>> = {
  entrada: {
    "Venda de Produto": [
      "Venda de Camiseta T-shirt",
      "Venda de Camisa Polo",
      "Venda de Kit Amostra",
      "Venda de Coleção Nova",
      "Revenda de Mercadorias",
      "Outros Produtos"
    ],
    "Receitas Financeiras": [
      "Rendimento de Aplicações",
      "Descontos Obtidos",
      "Juros Recebidos"
    ],
    "Outras Entradas": [
      "Aporte de Capital",
      "Empréstimos de Sócios",
      "Empréstimos Bancários",
      "Venda de Ativo Imobilizado",
      "Reembolsos / Estornos",
      "Fretes Recebidos"
    ]
  },
  saida: {
    "Custo de Produção": [
      "Compra de Malha / Tecido",
      "Compra de Aviamentos",
      "Serviço de Corte",
      "Serviço de Costura (Facção)",
      "Serviço de Estamparia",
      "Serviço de Bordado",
      "Embalagens",
      "Compra de Mercadoria p/ Revenda"
    ],
    "Despesas Administrativas": [
      "Aluguel Imóvel",
      "Condomínio",
      "Conta de Energia Elétrica",
      "Conta de Água e Saneamento",
      "Internet / Telefonia",
      "Software / Licenças",
      "Honorários Contábeis",
      "BPO Financeiro",
      "Material de Escritório",
      "Material de Limpeza / Higiene",
      "Seguro de Imóvel"
    ],
    "Comercial e Vendas": [
      "Marketing e Publicidade (Ads)",
      "Comissões de Venda",
      "Material Gráfico",
      "Brindes e Bonificações"
    ],
    "Logística e Transporte": [
      "Fretes e Entregas (Transportadora)",
      "Combustível",
      "Pedágios e Estacionamento",
      "Manutenção de Veículos",
      "Correios"
    ],
    "Pessoal e Diretoria": [
      "Salários Colaboradores",
      "Pró-labore (Sócios)",
      "Distribuição de Lucros",
      "Vale-Alimentação / Refeição",
      "Uniformes",
      "Cursos e Treinamentos",
      "Remuneração Autônomos"
    ],
    "Impostos e Taxas": [
      "DAS (Simples Nacional)",
      "ICMS / Diferencial de Alíquota",
      "Taxas e Tarifas Bancárias",
      "Taxas de Cartão de Crédito",
      "IPTU"
    ],
    "Investimentos": [
      "Máquinas e Equipamentos Industriais",
      "Móveis e Utensílios",
      "Reformas e Benfeitorias",
      "Computadores e Periféricos"
    ]
  }
};

// SAFETY FALLBACK: Flatten the object to prevent 'White Screen' crashes in Dashboard/Charts
export const CATEGORIES = [
  ...Object.values(TRANSACTION_CATEGORIES.entrada).flat(),
  ...Object.values(TRANSACTION_CATEGORIES.saida).flat()
];

export const WALLETS = [
  { id: 'inter', name: 'Banco Inter' },
  { id: 'nubank', name: 'Nubank' },
  { id: 'santander', name: 'Santander' },
  { id: 'caixa', name: 'Caixa' },
  { id: 'c6', name: 'C6 Bank' },
  { id: 'itau', name: 'Itaú' },
  { id: 'bb', name: 'Banco do Brasil' },
  { id: 'dinheiro', name: 'Dinheiro em Espécie' }
];
