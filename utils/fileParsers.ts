
import type { BankTransaction } from '../types';

interface OfxParseResult {
    transactions: BankTransaction[];
    ledgerBalance: number | null;
}

/**
 * Parses a currency string from an OFX file that might be in Brazilian (1.000,00)
 * or Standard/US (1,000.00 / 1000.00) format.
 * @param value The raw string value to parse.
 * @returns A correctly parsed number.
 */
const parseOfxNumber = (value: string): number => {
    if (!value) return 0;
    let clean = value.trim();

    const hasComma = clean.includes(',');
    const hasDot = clean.includes('.');

    // Scenario A: Contains both separators (e.g., "1.000,00" or "1,000.00")
    if (hasComma && hasDot) {
        const lastCommaIndex = clean.lastIndexOf(',');
        const lastDotIndex = clean.lastIndexOf('.');
        if (lastCommaIndex > lastDotIndex) {
            // Brazilian format: "1.000,00". Remove dots, replace comma with dot.
            clean = clean.replace(/\./g, '').replace(',', '.');
        } else {
            // Standard/US format: "1,000.00". Remove commas.
            clean = clean.replace(/,/g, '');
        }
    } 
    // Scenario B: Contains only a comma (e.g., "200,00")
    else if (hasComma) {
        // Assumed Brazilian format. Replace comma with dot.
        clean = clean.replace(',', '.');
    }
    // Scenario C: Contains only a dot ("1770.03") or no separator ("1000")
    // No changes needed, parseFloat handles this correctly.
    
    return parseFloat(clean);
};


/**
 * Parses the YYYYMMDDHHMMSS date format from OFX files.
 * @param ofxDate The date string from the OFX file.
 * @returns A date string in YYYY-MM-DD format.
 */
const parseOfxDate = (ofxDate: string): string => {
    const year = ofxDate.substring(0, 4);
    const month = ofxDate.substring(4, 6);
    const day = ofxDate.substring(6, 8);
    return `${year}-${month}-${day}`;
};

/**
 * Parses the content of an OFX file using a robust Regex approach.
 * It extracts both the list of transactions and the final ledger balance.
 * @param ofxContent The raw text content from the OFX file.
 * @returns An object containing an array of BankTransaction objects and the ledgerBalance.
 */
export const parseOfxFile = (ofxContent: string): OfxParseResult => {
    const transactions: BankTransaction[] = [];
    const transactionBlocks = ofxContent.match(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/g) || [];
    let ledgerBalance: number | null = null;

    // Aggressive Balance Finder
    // Priority 1: Try strict standard format
    let balanceMatch = ofxContent.match(/<LEDGERBAL>[\s\S]*?<BALAMT>([-+]?[\d.,]+)/i);

    // Priority 2 (C6 Fix): If fail, try finding ANY <BALAMT> tag, allowing for whitespace
    if (!balanceMatch) {
        balanceMatch = ofxContent.match(/<BALAMT>\s*([-+]?[\d.,]+)/i);
    }
    
    // If a balance is found, parse it using the smart parser. Otherwise, it remains null (valid for C6).
    if (balanceMatch && balanceMatch[1]) {
        ledgerBalance = parseOfxNumber(balanceMatch[1]);
    }

    transactionBlocks.forEach((block: string, index: number) => {
        const dateMatch = block.match(/<DTPOSTED>(\d+)/);
        const amountMatch = block.match(/<TRNAMT>([-\d.,]+)/);
        let descriptionMatch = block.match(/<MEMO>(.*)/);
        if (!descriptionMatch) {
            descriptionMatch = block.match(/<NAME>(.*)/);
        }
        
        if (dateMatch && amountMatch && descriptionMatch) {
            // Clean up description from residual SGML/XML tags and entities.
            const rawDescription = descriptionMatch[1];
            const cleanDescription = rawDescription
                .replace(/<\/(MEMO|NAME)>/gi, '')
                .replace(/&amp;/g, '&')
                .trim();
            
            const amount = parseOfxNumber(amountMatch[1]);

            transactions.push({
                id: `bt-ofx-${Date.now()}-${index}`,
                date: parseOfxDate(dateMatch[1]),
                description: cleanDescription,
                amount: amount,
                type: amount < 0 ? 'debit' : 'credit',
            });
        }
    });

    return { transactions, ledgerBalance };
};
