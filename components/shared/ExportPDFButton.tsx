import React from 'react';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

// FIX: The module augmentation was causing a "module not found" error during type checking.
// The 'jspdf-autotable' library extends jsPDF at runtime. We'll use a type assertion
// to inform TypeScript about the 'autoTable' method, which is a safer alternative to module augmentation in this context.
type jsPDFWithAutoTable = jsPDF & {
  autoTable: (options: any) => jsPDF;
};

interface ExportPDFButtonProps<T> {
  data: T[];
  columns: { header: string; dataKey: keyof T }[];
  title: string;
  filename: string;
}

const ExportPDFButton = <T,>({ data, columns, title, filename }: ExportPDFButtonProps<T>) => {
  const handleExport = () => {
    const doc = new jsPDF('p', 'mm', 'a4') as jsPDFWithAutoTable;
    
    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('SowBrand - Relatório Financeiro', 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text(title, 105, 28, { align: 'center' });
    
    // Table
    doc.autoTable({
      head: [columns.map(c => c.header)],
      body: data.map(item => columns.map(c => String(item[c.dataKey]))),
      startY: 40,
      theme: 'grid',
      headStyles: {
        fillColor: '#72BF03',
        textColor: [255, 255, 255],
        fontStyle: 'bold'
      },
      alternateRowStyles: {
        fillColor: [245, 245, 245]
      },
      didDrawPage: (data) => {
        // Footer
        const year = new Date().getFullYear();
        const footerText = `Copyright © ${year} Sow Brand – Todos os direitos reservados.`;
        const totalPages = doc.internal.getNumberOfPages();
        
        doc.setFontSize(9);
        doc.setTextColor(150);

        // Copyright text centered
        const textWidth = doc.getStringUnitWidth(footerText) * doc.internal.getFontSize() / doc.internal.scaleFactor;
        const textOffset = (doc.internal.pageSize.getWidth() - textWidth) / 2;
        doc.text(footerText, textOffset, doc.internal.pageSize.getHeight() - 10);

        // Page number on the right
        const pageStr = `Página ${data.pageNumber} de ${totalPages}`;
        doc.text(pageStr, doc.internal.pageSize.getWidth() - 15, doc.internal.pageSize.getHeight() - 10, { align: 'right' });
      }
    });

    doc.save(`${filename}.pdf`);
  };

  return (
    <button
      onClick={handleExport}
      className="bg-gray-700 text-white font-bold py-2 px-4 rounded-lg hover:bg-black transition-colors text-sm flex items-center"
    >
      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
      Exportar PDF
    </button>
  );
};

export default ExportPDFButton;
