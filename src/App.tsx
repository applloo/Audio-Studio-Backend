/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import Studio from './components/Studio';
import VoiceConversion from './components/VoiceConversion';
import MultiCharacterScript from './components/MultiCharacterScript';
import { Mic, Layers, Settings2, PlaySquare, AlertCircle } from 'lucide-react';
import { Voice } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<'studio' | 'conversion' | 'multi'>('studio');
  const [voices, setVoices] = useState<Voice[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/voices')
      .then(async (res) => {
        const text = await res.text();
        let data;
        try {
           data = JSON.parse(text);
        } catch (e) {
           console.error("Failed to parse JSON, received:", text.substring(0, 100));
           if (text.includes("<html")) {
              setErrorMsg("Server is still starting or restarting. Please refresh the page in a few seconds.");
           } else {
              setErrorMsg("Failed to connect to the server.");
           }
           return;
        }

        if (!res.ok) {
           setErrorMsg(data.error || "Failed to load voices.");
        } else if (Array.isArray(data)) {
           setVoices(data);
        }
      })
      .catch(err => {
        console.error("Error fetching voices:", err);
        setErrorMsg("Failed to connect to the server.");
      });
  }, []);

  return (
    <div className="min-h-screen bg-[#0A0B10] text-[#C5C6C7] font-sans selection:bg-[#1F2833]">
      <header className="border-b border-[#1F2833] bg-[#0A0B10] sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#66FCF1] flex items-center justify-center text-[#0A0B10]">
              <div className="w-4 h-4 bg-[#0A0B10] rotate-45"></div>
            </div>
            <h1 className="text-lg font-bold tracking-widest uppercase text-white">Hybrid Audio Studio <span className="text-[#66FCF1] text-xs font-mono ml-2 opacity-70">PRO</span></h1>
          </div>
          
          <nav className="flex space-x-1">
            <TabButton 
              active={activeTab === 'studio'} 
              onClick={() => setActiveTab('studio')}
              icon={<PlaySquare size={16} />}
              label="Core Studio"
            />
            <TabButton 
              active={activeTab === 'conversion'} 
              onClick={() => setActiveTab('conversion')}
              icon={<Layers size={16} />}
              label="Voice Conversion"
            />
            <TabButton 
              active={activeTab === 'multi'} 
              onClick={() => setActiveTab('multi')}
              icon={<Settings2 size={16} />}
              label="Pro Multitrack"
            />
          </nav>
        </div>
      </header>

      {errorMsg && (
        <div className="bg-red-950/40 border-b border-red-500/20 px-4 py-3 flex items-start sm:items-center justify-center gap-3 text-red-400">
          <AlertCircle size={18} className="shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-xs sm:text-sm">{errorMsg}</p>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === 'studio' && <Studio voices={voices} />}
        {activeTab === 'conversion' && <VoiceConversion voices={voices} />}
        {activeTab === 'multi' && <MultiCharacterScript voices={voices} />}
      </main>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-widest transition-colors ${
        active 
          ? 'bg-[#1F2833] text-[#66FCF1]' 
          : 'text-[#45A29E] hover:text-[#66FCF1] hover:bg-[#1F2833]/50'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

