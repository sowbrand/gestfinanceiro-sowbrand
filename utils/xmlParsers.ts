
import type { NFeData, NFeItem } from '../types';

// =================================================================================
// HELPER FUNCTIONS - Namespace Agnostic & Context-Aware
// =================================================================================

/**
 * [PRIVADO] Finds the first element in a document or element that matches the local name, ignoring namespaces.
 * @param root The document or element to search within.
 * @param localName The tag name to find (e.g., "RazaoSocial").
 * @returns The found Element or null.
 */
const _findNode = (root: Element | Document, localName: string): Element | null => {
    // Attempt a direct, non-namespaced lookup first for performance in simple XMLs.
    const directMatch = root.getElementsByTagName(localName);
    if (directMatch.length > 0) return directMatch[0];

    // Fallback to iterating all child nodes for namespace-prefixed tags (e.g., <ns4:RazaoSocial>)
    const allNodes = root.getElementsByTagName('*');
    for (let i = 0; i < allNodes.length; i++) {
        const node = allNodes[i];
        if (node.localName === localName) {
            return node;
        }
    }
    return null;
};

/**
 * [PRIVADO] Gets the text content of the first element matching a local name within a given root.
 * @param root The document or element to search within (can be null).
 * @param localName The tag name to find.
 * @returns The text content (trimmed) or an empty string.
 */
const _getValue = (root: Element | Document | null, localName: string): string => {
    if (!root) return '';
    const node = _findNode(root, localName);
    return node?.textContent?.trim() ?? '';
};

// =================================================================================
// PARSING STRATEGIES
// =================================================================================

/**
 * [PRIVADO] Parser for NF-e de Produto (Modelo 55).
 * Uses robust helpers to handle potential minor format variations.
 */
const _parseProductNFe = (xmlDoc: Document): NFeData => {
    const infNFe = _findNode(xmlDoc, 'infNFe');
    if (!infNFe) throw new Error("Estrutura da NF-e inválida: tag <infNFe> não encontrada.");

    const chNFe = _getValue(xmlDoc, 'chNFe');
    if (!chNFe) throw new Error("Não foi possível encontrar a Chave de Acesso (chNFe) no XML.");

    const emit = _findNode(infNFe, 'emit');
    const ide = _findNode(infNFe, 'ide');
    const total = _findNode(infNFe, 'total');
    
    // getElementsByTagName is efficient for finding all instances of a tag.
    const itemsDet = Array.from(infNFe.getElementsByTagName('det'));

    if (!emit || !ide || !total) {
        throw new Error("Estrutura da NF-e inválida: tags <emit>, <ide> ou <total> não encontradas.");
    }

    const items: NFeItem[] = itemsDet.map((item, index) => {
        const prod = _findNode(item, 'prod');
        if (!prod) return null;

        return {
            id: `${chNFe}-${index}`,
            code: _getValue(prod, 'cProd'),
            description: _getValue(prod, 'xProd'),
            quantity: parseFloat(_getValue(prod, 'qCom') || '0'),
            unitValue: parseFloat(_getValue(prod, 'vUnCom') || '0'),
            totalValue: parseFloat(_getValue(prod, 'vProd') || '0'),
        };
    }).filter((item): item is NFeItem => item !== null);

    if (items.length === 0) {
        throw new Error("Nenhum item (<det>) foi encontrado na NF-e.");
    }
    
    return {
        accessKey: chNFe,
        issuerName: _getValue(emit, 'xNome'),
        issuerCNPJ: _getValue(emit, 'CNPJ'),
        date: _getValue(ide, 'dhEmi').split('T')[0],
        totalValue: parseFloat(_getValue(total, 'vNF') || '0'),
        items,
    };
};

/**
 * [PRIVADO] Parser for NFS-e de Serviço (GINFES, ABRASF, Simplificado).
 * Context-aware to correctly identify provider vs. taker data.
 */
const _parseServiceNFe = (xmlDoc: Document): NFeData => {
    // 1. Find Provider Context to get the correct Name and CNPJ
    const providerNode = _findNode(xmlDoc, 'PrestadorServico') || _findNode(xmlDoc, 'Prestador');
    
    const issuerName = providerNode
        ? _getValue(providerNode, 'RazaoSocial') // GINFES/ABRASF standard
        : _getValue(xmlDoc, 'RazaoSocialPrestador'); // Fallback for simplified formats

    const issuerCNPJ = providerNode
        ? _getValue(providerNode, 'Cnpj')
        : _getValue(xmlDoc, 'CnpjPrestador');
    
    // 2. Extract other fields which are usually unique
    const totalValueStr = _getValue(xmlDoc, 'ValorServicos') || _getValue(xmlDoc, 'ValorLiquidoNfse');
    const totalValue = parseFloat(totalValueStr.replace(',', '.') || '0');
    if (isNaN(totalValue)) throw new Error("Valor dos Serviços não encontrado no XML da NFS-e.");
    
    const description = _getValue(xmlDoc, 'Discriminacao') || 'Serviço Prestado conforme nota fiscal.';
    const date = (_getValue(xmlDoc, 'DataEmissao') || _getValue(xmlDoc, 'DataEmissaoNFe')).split('T')[0];
    const accessKey = _getValue(xmlDoc, 'CodigoVerificacao') || _getValue(xmlDoc, 'Numero') || `SERV-${Date.now()}`;

    if (!issuerName || !date || !accessKey) {
        throw new Error("Dados essenciais (Emitente, Data, Identificador) não encontrados no XML da NFS-e.");
    }
    
    // 3. Normalize service description into a single item
    const items: NFeItem[] = [{
        id: 'service-item-1',
        code: 'SERV',
        description: description,
        quantity: 1,
        unitValue: totalValue,
        totalValue: totalValue,
    }];
    
    return { accessKey, issuerName, issuerCNPJ, date, totalValue, items };
};


// =================================================================================
// PUBLIC EXPORT - Orchestrator Function
// =================================================================================

/**
 * Parses XML content from NF-e (Product) or NFS-e (Service).
 * Automatically detects the invoice type and delegates to the correct parser.
 */
export const parseNFeXML = (xmlContent: string): NFeData => {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlContent, "application/xml");

    const parserError = xmlDoc.getElementsByTagName("parsererror");
    if (parserError.length > 0) {
        throw new Error("Erro de parsing do XML. O arquivo pode estar corrompido ou ter um formato inválido.");
    }

    // STRATEGY 1: Product NFe (Model 55) - has <infNFe>
    if (_findNode(xmlDoc, "infNFe")) {
        return _parseProductNFe(xmlDoc);
    }

    // STRATEGY 2: Service NFS-e (various models) - check for common service tags
    if (
        _findNode(xmlDoc, "CompNfse") ||
        _findNode(xmlDoc, "Nfse") ||
        _findNode(xmlDoc, "InfNfse") ||
        _findNode(xmlDoc, "RazaoSocialPrestador") // Simplified formats
    ) {
        return _parseServiceNFe(xmlDoc);
    }

    throw new Error("Formato de nota fiscal não reconhecido. Suportamos NF-e de Produto e NFS-e de Serviço.");
};
