import React, { useEffect, useState, useMemo } from 'react';
import { Voice } from '../types';

interface VoiceSelectorProps {
  selectedVoice: string | null;
  onVoiceSelect: (voiceName: string) => void;
  voices: Voice[];
}

export default function VoiceSelector({ selectedVoice, onVoiceSelect, voices }: VoiceSelectorProps) {
  const [selectedLanguage, setSelectedLanguage] = useState<string>('ar-XA');
  const [selectedGender, setSelectedGender] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');

  const languages = useMemo(() => {
    const langs = new Set<string>();
    voices.forEach(v => v.languageCodes.forEach(code => langs.add(code)));
    return Array.from(langs).sort();
  }, [voices]);

  useEffect(() => {
    if (languages.length > 0 && !languages.includes(selectedLanguage)) {
      // If preferred language isn't available, pick the first Arabic one or fallback to English
      const fallback = languages.find(l => l.startsWith('ar')) || languages.find(l => l.startsWith('en')) || languages[0];
      setSelectedLanguage(fallback);
    }
  }, [languages, selectedLanguage]);

  const filteredVoices = useMemo(() => {
    return voices.filter(v => {
      const matchLang = v.languageCodes.includes(selectedLanguage);
      const matchGender = selectedGender === 'ALL' || v.ssmlGender === selectedGender;
      
      let matchType = true;
      if (selectedType !== 'ALL') {
         if (selectedType === 'Journey') matchType = v.name.includes('Journey');
         else if (selectedType === 'Studio') matchType = v.name.includes('Studio');
         else if (selectedType === 'Neural2') matchType = v.name.includes('Neural2');
         else if (selectedType === 'WaveNet') matchType = v.name.includes('Wavenet');
         else if (selectedType === 'Standard') matchType = v.name.includes('Standard');
      }

      return matchLang && matchGender && matchType;
    });
  }, [voices, selectedLanguage, selectedGender, selectedType]);

  // Set default voice when language changes
  useEffect(() => {
    if (filteredVoices.length > 0 && (!selectedVoice || !filteredVoices.find(v => v.name === selectedVoice))) {
      onVoiceSelect(filteredVoices[0].name);
    }
  }, [filteredVoices, selectedVoice, onVoiceSelect]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-[#0F1218] border border-[#1F2833] rounded-lg">
      <div className="space-y-1.5">
        <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest block mb-1">Language/Region</label>
        <select 
          className="w-full bg-[#1F2833] border border-[#30363d] rounded p-2 text-xs focus:outline-none focus:border-[#66FCF1] text-[#C5C6C7] transition-colors"
          value={selectedLanguage}
          onChange={(e) => setSelectedLanguage(e.target.value)}
        >
          {languages.map(lang => (
            <option key={lang} value={lang}>{lang}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest block mb-1">Gender</label>
        <select 
          className="w-full bg-[#1F2833] border border-[#30363d] rounded p-2 text-xs focus:outline-none focus:border-[#66FCF1] text-[#C5C6C7] transition-colors"
          value={selectedGender}
          onChange={(e) => setSelectedGender(e.target.value)}
        >
          <option value="ALL">All Genders</option>
          <option value="MALE">Male</option>
          <option value="FEMALE">Female</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest block mb-1">Voice Type</label>
        <select 
          className="w-full bg-[#1F2833] border border-[#30363d] rounded p-2 text-xs focus:outline-none focus:border-[#66FCF1] text-[#C5C6C7] transition-colors"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        >
          <option value="ALL">All Types</option>
          <option value="Journey">Journey</option>
          <option value="Studio">Studio</option>
          <option value="Neural2">Neural2</option>
          <option value="WaveNet">WaveNet</option>
          <option value="Standard">Standard</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest block mb-1">Available Voices</label>
        <select 
          className="w-full bg-[#1F2833] border border-[#30363d] rounded p-2 text-xs focus:outline-none focus:border-[#66FCF1] text-[#C5C6C7] transition-colors"
          value={selectedVoice || ''}
          onChange={(e) => onVoiceSelect(e.target.value)}
        >
          {filteredVoices.map(voice => {
            const isPremium = voice.name.includes('Journey') || voice.name.includes('Studio');
            const displayName = voice.name.split('-').slice(2).join('-');
            return (
              <option key={voice.name} value={voice.name}>
                {isPremium ? '⭐ ' : ''}{displayName} ({voice.ssmlGender.toLowerCase()})
              </option>
            );
          })}
          {filteredVoices.length === 0 && <option disabled>No voices found</option>}
        </select>
      </div>
    </div>
  );
}
