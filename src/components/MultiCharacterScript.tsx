import React, { useState, useEffect } from 'react';
import { Voice, DialogueBlock, VoiceConfig } from '../types';
import VoiceSelector from './VoiceSelector';
import { Settings2, Plus, Trash2, Play, Wind, Clock, Loader2, Save } from 'lucide-react';

export default function MultiCharacterScript({ voices }: { voices: Voice[] }) {
  const [blocks, setBlocks] = useState<DialogueBlock[]>([]);
  const [lexicon, setLexicon] = useState<{ find: string; replace: string }[]>([]);
  const [lexiconInput, setLexiconInput] = useState({ find: '', replace: '' });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrls, setAudioUrls] = useState<string[]>([]);
  const [videoPrompt, setVideoPrompt] = useState<string>('');

  useEffect(() => {
    if (voices.length > 0 && blocks.length === 0) {
      handleAddBlock(voices);
    }
  }, [voices]);

  const handleAddBlock = (availableVoices = voices) => {
    const defaultVoice = availableVoices.find(v => v.languageCodes.includes('ar-EG'))?.name || availableVoices[0]?.name || '';
    
    const newBlock: DialogueBlock = {
      id: Math.random().toString(36).substring(7),
      characterName: `Character ${blocks.length + 1}`,
      text: '',
      voiceConfig: {
        voiceName: defaultVoice,
        languageCode: defaultVoice.substring(0, 5),
        pitch: 0,
        speakingRate: 1.0,
      },
      isSSML: false
    };
    setBlocks([...blocks, newBlock]);
  };

  const handleUpdateBlock = (id: string, updates: Partial<DialogueBlock>) => {
    setBlocks(blocks.map(b => b.id === id ? { ...b, ...updates } : b));
  };

  const handleUpdateVoiceConfig = (id: string, updates: Partial<VoiceConfig>) => {
     setBlocks(blocks.map(b => b.id === id ? { ...b, voiceConfig: { ...b.voiceConfig, ...updates } } : b));
  };

  const handleDeleteBlock = (id: string) => {
    setBlocks(blocks.filter(b => b.id !== id));
  };

  const applyLexicon = (text: string) => {
     let processed = text;
     lexicon.forEach(entry => {
        const regex = new RegExp(`\\b${entry.find}\\b`, 'g');
        processed = processed.replace(regex, entry.replace);
     });
     return processed;
  };

  const insertSSML = (id: string, currentText: string, tag: string) => {
     handleUpdateBlock(id, { text: currentText + tag, isSSML: true });
  };

  const handleGenerate = async () => {
     setIsGenerating(true);
     setAudioUrls([]);
     
     // Apply lexicon and prepare blocks
     const preparedBlocks = blocks.map(b => {
        let textToUse = applyLexicon(b.text);
        if (b.isSSML && !textToUse.startsWith('<speak>')) {
           textToUse = `<speak>${textToUse}</speak>`;
        }
        return {
           text: textToUse,
           voice: { languageCode: b.voiceConfig.languageCode, name: b.voiceConfig.voiceName },
           audioConfig: { audioEncoding: 'MP3', pitch: b.voiceConfig.pitch, speakingRate: b.voiceConfig.speakingRate },
           isSSML: b.isSSML
        };
     });

     try {
       const response = await fetch('/api/synthesize-multi', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ blocks: preparedBlocks })
       });
       
       const textResponse = await response.text();
       let data;
       try {
         data = JSON.parse(textResponse);
       } catch (e) {
         if (textResponse.includes("<html")) {
           alert("Server is still starting or restarting. Please try again in a few seconds.");
         } else {
           alert("Failed to connect to the server.");
         }
         return;
       }
       
       if (data.audioContents) {
         const urls = data.audioContents.map((content: string) => {
            const audioBlob = new Blob([Uint8Array.from(atob(content), c => c.charCodeAt(0))], { type: 'audio/mp3' });
            return URL.createObjectURL(audioBlob);
         });
         setAudioUrls(urls);
       } else {
         alert("Error: " + (data.error || "Unknown error"));
       }
     } catch (err) {
       console.error(err);
       alert("Failed to synthesize multi-character speech.");
     } finally {
       setIsGenerating(false);
     }
  };

  const generateVideoPrompt = () => {
     const characters = Array.from(new Set(blocks.map(b => b.characterName))).join(", ");
     const prompt = `A cinematic video featuring ${characters}. 3D characters must have human-like eyes and lips integrated into the objects for lip-sync accuracy. Mouths must be explicitly described as 'tightly closed' when not speaking to prevent AI overlapping voices.`;
     setVideoPrompt(prompt);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-24">
      <div className="flex items-center justify-between">
         <h2 className="text-xs uppercase font-bold tracking-[0.2em] text-[#45A29E] flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-[#66FCF1]" />
            Pro Multitrack & Chat-UI
         </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
         {/* Main Chat Script UI */}
         <div className="lg:col-span-3 space-y-4">
            {blocks.map((block, index) => (
               <div key={block.id} className="bg-[#0F1218] rounded-lg border border-[#1F2833] p-4 flex gap-4">
                  <div className="flex flex-col items-center gap-2">
                     <div className="w-8 h-8 rounded bg-[#1F2833] border border-[#45A29E] flex items-center justify-center text-[10px] font-bold text-[#66FCF1]">
                        {block.characterName.substring(0, 2).toUpperCase()}
                     </div>
                     <button onClick={() => handleDeleteBlock(block.id)} className="text-[#45A29E] hover:text-rose-400 transition mt-2">
                        <Trash2 size={16} />
                     </button>
                  </div>
                  <div className="flex-1 space-y-3">
                     <div className="flex items-center gap-2">
                        <input 
                           type="text" 
                           value={block.characterName}
                           onChange={e => handleUpdateBlock(block.id, { characterName: e.target.value })}
                           className="bg-transparent border-b border-[#30363d] text-[10px] font-bold uppercase text-white focus:outline-none focus:border-[#66FCF1] w-32 pb-1"
                           placeholder="CHARACTER"
                        />
                        <div className="flex-1">
                           <VoiceSelector 
                              voices={voices} 
                              selectedVoice={block.voiceConfig.voiceName} 
                              onVoiceSelect={(v) => handleUpdateVoiceConfig(block.id, { voiceName: v, languageCode: v.substring(0, 5) })} 
                           />
                        </div>
                     </div>

                     <div className="flex gap-2">
                        <button onClick={() => insertSSML(block.id, block.text, '<break time="0.5s"/>')} className="text-[9px] uppercase font-bold bg-[#1F2833] hover:text-[#66FCF1] px-2 py-1 rounded flex items-center gap-1 transition-colors"><Clock size={10}/> Pause (0.5s)</button>
                        <button onClick={() => insertSSML(block.id, block.text, '<breath/>')} className="text-[9px] uppercase font-bold bg-[#1F2833] hover:text-[#66FCF1] px-2 py-1 rounded flex items-center gap-1 transition-colors"><Wind size={10}/> Breath</button>
                     </div>

                     <textarea 
                        value={block.text}
                        onChange={(e) => handleUpdateBlock(block.id, { text: e.target.value })}
                        className="w-full h-24 bg-[#1F2833] rounded-tr-xl rounded-br-xl rounded-bl-xl border-l-2 border-[#66FCF1] p-3 text-sm text-[#C5C6C7] focus:outline-none resize-none"
                        placeholder="Dialogue..."
                        dir="auto"
                     />
                     <div className="flex items-center gap-4">
                        <label className="text-[10px] uppercase font-bold text-[#45A29E] flex items-center gap-2">
                           Pitch: 
                           <input type="range" min="-20" max="20" step="0.5" className="w-24 accent-[#66FCF1]" value={block.voiceConfig.pitch} onChange={e => handleUpdateVoiceConfig(block.id, { pitch: parseFloat(e.target.value) })}/>
                        </label>
                        <label className="text-[10px] uppercase font-bold text-[#45A29E] flex items-center gap-2">
                           Speed: 
                           <input type="range" min="0.25" max="4.0" step="0.05" className="w-24 accent-[#66FCF1]" value={block.voiceConfig.speakingRate} onChange={e => handleUpdateVoiceConfig(block.id, { speakingRate: parseFloat(e.target.value) })}/>
                        </label>
                     </div>
                  </div>
               </div>
            ))}

            <button 
               onClick={() => handleAddBlock()}
               className="w-full py-4 border border-dashed border-[#30363d] rounded-lg text-[#45A29E] hover:text-[#66FCF1] hover:border-[#66FCF1] hover:bg-[#1F2833]/50 transition flex items-center justify-center gap-2 text-xs uppercase tracking-widest font-bold"
            >
               <Plus size={20} />
               Add Dialogue Block
            </button>
         </div>

         {/* Sidebar Tools */}
         <div className="space-y-6">
            <div className="bg-[#0F1218] border border-[#1F2833] rounded-lg p-5 space-y-4">
               <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest block">Custom Lexicon</label>
               
               <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                  {lexicon.map((item, i) => (
                     <div key={i} className="flex gap-2 text-[10px] font-mono bg-[#0A0B10] p-2 rounded items-center border border-[#30363d]">
                        <span className="flex-1 truncate">{item.find} → {item.replace}</span>
                        <button onClick={() => setLexicon(lexicon.filter((_, idx) => idx !== i))} className="text-rose-400 hover:text-rose-300"><Trash2 size={12}/></button>
                     </div>
                  ))}
               </div>

               <div className="flex gap-2">
                  <input type="text" placeholder="Slang" className="w-1/2 bg-[#1F2833] border border-[#30363d] rounded px-2 py-1 text-[10px] text-white focus:outline-none focus:border-[#66FCF1]" value={lexiconInput.find} onChange={e => setLexiconInput({...lexiconInput, find: e.target.value})}/>
                  <input type="text" placeholder="Phonetic" className="w-1/2 bg-[#1F2833] border border-[#30363d] rounded px-2 py-1 text-[10px] text-white focus:outline-none focus:border-[#66FCF1]" value={lexiconInput.replace} onChange={e => setLexiconInput({...lexiconInput, replace: e.target.value})}/>
               </div>
               <button 
                  onClick={() => {
                     if(lexiconInput.find && lexiconInput.replace) {
                        setLexicon([...lexicon, lexiconInput]);
                        setLexiconInput({find:'', replace:''});
                     }
                  }}
                  className="w-full py-2 bg-[#45A29E] bg-opacity-20 border border-[#45A29E] text-[#66FCF1] rounded text-[10px] uppercase font-bold hover:bg-opacity-30 transition flex items-center justify-center gap-1"
               >
                  <Save size={12}/> Add to Lexicon
               </button>
            </div>

            <div className="bg-[#0F1218] border border-[#1F2833] rounded-lg p-5 space-y-4">
               <button 
                  onClick={handleGenerate}
                  disabled={isGenerating || blocks.length === 0}
                  className="w-full py-3 bg-[#66FCF1] text-[#0A0B10] font-bold rounded text-xs tracking-tighter hover:bg-white uppercase flex items-center justify-center gap-2 transition disabled:opacity-50"
               >
                  {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  Render Full Scene
               </button>

               {audioUrls.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-zinc-800">
                     <span className="text-xs font-medium text-zinc-400">Sequential Audio Outputs:</span>
                     {audioUrls.map((url, i) => (
                        <div key={i} className="flex flex-col gap-1">
                           <span className="text-xs text-zinc-500">{blocks[i]?.characterName}</span>
                           <audio src={url} controls className="w-full h-8" />
                        </div>
                     ))}
                  </div>
               )}
            </div>

            <div className="p-4 bg-gradient-to-br from-[#1F2833] to-[#0A0B10] rounded-xl border border-[#45A29E] border-opacity-30 relative overflow-hidden space-y-3">
               <h3 className="text-[10px] font-bold text-[#66FCF1] uppercase tracking-widest">Video Prompt Generator</h3>
               <button 
                  onClick={generateVideoPrompt}
                  className="w-full py-2 bg-[#45A29E] bg-opacity-20 border border-[#45A29E] text-[#66FCF1] text-[10px] font-bold uppercase rounded transition"
               >
                  Generate Object Talk Prompt
               </button>
               {videoPrompt && (
                  <textarea 
                     readOnly 
                     value={videoPrompt}
                     className="w-full h-24 bg-transparent border border-[#30363d] rounded p-2 text-[9px] text-gray-400 leading-relaxed italic resize-none outline-none"
                  />
               )}
            </div>
         </div>
      </div>
    </div>
  );
}
