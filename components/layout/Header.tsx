
import React from 'react';
import type { Tab } from '../../types';
import { TABS } from '../../constants';

interface HeaderProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
}

const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  return (
    <header className="bg-white shadow-sm no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          <div className="flex items-center">
            <span className="font-montserrat font-bold text-2xl text-[#000000]">
              Sow<span className="text-[#72BF03]">Brand</span>
            </span>
          </div>
          <div className="hidden sm:block">
            <nav className="flex space-x-4">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 ${
                    activeTab.id === tab.id
                      ? 'text-[#000000] border-b-2 border-[#72BF03]'
                      : 'text-[#545454] hover:text-[#000000]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
