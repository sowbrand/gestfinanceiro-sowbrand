
import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="w-full py-4 bg-gray-50 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p className="text-xs text-gray-500">
          Copyright © {new Date().getFullYear()} Sow Brand – Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
