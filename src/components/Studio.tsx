import React, { useState } from 'react';
import VoiceSelector from './VoiceSelector';
import { Voice } from '../types';
import { Play, Download, Settings, Loader2, Smile, Frown, Angry, Sparkles } from 'lucide-react';

export default function Studio({ voices }: { voices: Voice[] }) {
  const [selectedVoice, setSelectedVoice] = useState<string | null>(null);
  const [text, setText] = useState<string>('');
  const [pitch, setPitch] = useState<number>(0);
  const [speakingRate, setSpeakingRate] = useState<number>(1.0);
  const [fileName, setFileName] = useState<string>('synthesized_audio');
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const [isAutoEmotionLoading, setIsAutoEmotionLoading] = useState(false);

  const handleAutoEmotion = async () => {
    if (!text.trim()) return;
    setIsAutoEmotionLoading(true);
    try {
      const response = await fetch('/api/auto-ssml', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      
      const responseText = await response.text();
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (e) {
         if (responseText.includes("<html")) {
            alert("Server is still starting or restarting. Please try again in a few seconds.");
         } else {
            alert("Failed to connect to the server.");
         }
         return;
      }
      
      if (data.ssml) {
        setText(data.ssml);
        synthesizeText(data.ssml, true);
      } else {
        alert("Error: " + (data.error || "Unknown error generating SSML."));
      }
    } catch (err) {
      console.error(err);
      alert("Failed to connect to the auto-emotion service.");
    } finally {
      setIsAutoEmotionLoading(false);
    }
  };

  const handlePreview = async () => {
    synthesizeText("مرحباً، هذا تجربة");
  };

  const handleSynthesize = async () => {
    if (!text.trim()) return;
    synthesizeText(text);
  };

  const synthesizeText = async (targetText: string, isSSML = false) => {
    if (!selectedVoice) return;
    setIsLoading(true);
    setAudioUrl(null);
    try {
      const response = await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: targetText,
          voice: { languageCode: selectedVoice.substring(0, 5), name: selectedVoice },
          audioConfig: { audioEncoding: 'MP3', pitch, speakingRate },
          isSSML
        })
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
      
      if (data.audioContent) {
        const audioBlob = new Blob([Uint8Array.from(atob(data.audioContent), c => c.charCodeAt(0))], { type: 'audio/mp3' });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);
        
        const audio = new Audio(url);
        audio.onplay = () => setIsPlaying(true);
        audio.onended = () => setIsPlaying(false);
        audio.play();
      } else {
        alert("Error: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Failed to synthesize text.");
    } finally {
      setIsLoading(false);
    }
  };

  const wrapSSML = (emotion: string) => {
     const currentText = text || "مرحباً، هذا تجربة";
     // Note: Journey voices support native emotions, but for standard SSML we can use prosody or emphasis tags as a fallback.
     // Google TTS SSML doesn't have a direct <emotion> tag universally, so we fake it with prosody for standard voices if needed.
     let ssml = `<speak>${currentText}</speak>`;
     if (emotion === 'happy') {
         ssml = `<speak><prosody pitch="+10%" rate="110%">${currentText}</prosody></speak>`;
     } else if (emotion === 'sad') {
         ssml = `<speak><prosody pitch="-10%" rate="80%">${currentText}</prosody></speak>`;
     } else if (emotion === 'angry') {
         ssml = `<speak><prosody pitch="+5%" rate="120%" volume="loud">${currentText}</prosody></speak>`;
     }
     synthesizeText(ssml, true);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
         <h2 className="text-xs uppercase font-bold tracking-[0.2em] text-[#45A29E] flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#66FCF1]" />
            Core TTS Studio
         </h2>
      </div>

      <VoiceSelector 
        voices={voices} 
        selectedVoice={selectedVoice} 
        onVoiceSelect={setSelectedVoice} 
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-4">
          <div className="bg-[#0F1218] border border-[#1F2833] rounded-lg p-6 space-y-6">
             <div className="flex justify-between items-center">
               <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest">Script Editor</label>
               <div className="flex gap-2">
                  <button 
                    onClick={handleAutoEmotion} 
                    disabled={isAutoEmotionLoading || !text.trim()}
                    className="flex items-center gap-1 px-2 py-1 bg-[#66FCF1]/10 hover:bg-[#66FCF1]/20 border border-[#66FCF1]/30 rounded text-[#66FCF1] text-[10px] uppercase font-bold transition disabled:opacity-50"
                    title="Auto-detect emotions and wrap with SSML"
                  >
                    {isAutoEmotionLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    Auto Emotion
                  </button>
                  <button onClick={() => wrapSSML('happy')} className="p-1.5 bg-[#1F2833] hover:bg-[#30363d] rounded text-emerald-400 transition" title="Happy"><Smile size={16}/></button>
                  <button onClick={() => wrapSSML('sad')} className="p-1.5 bg-[#1F2833] hover:bg-[#30363d] rounded text-blue-400 transition" title="Sad"><Frown size={16}/></button>
                  <button onClick={() => wrapSSML('angry')} className="p-1.5 bg-[#1F2833] hover:bg-[#30363d] rounded text-rose-400 transition" title="Angry"><Angry size={16}/></button>
               </div>
            </div>
            <textarea 
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter your script here... (ar-EG is default)"
              className="w-full h-48 bg-[#1F2833] border-none rounded-tr-xl rounded-br-xl rounded-bl-xl border-l-2 border-[#66FCF1] p-4 text-[#C5C6C7] focus:outline-none resize-none font-sans"
              dir="auto"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-[#0F1218] border border-[#1F2833] rounded-lg p-6 space-y-6">
             <div>
               <div className="flex justify-between mb-2">
                  <label className="text-[10px] font-bold uppercase text-[#45A29E]">Pitch</label>
                  <span className="text-[10px] text-[#66FCF1]">{pitch.toFixed(1)}</span>
               </div>
               <input 
                 type="range" min="-20" max="20" step="0.5" 
                 value={pitch} onChange={(e) => setPitch(parseFloat(e.target.value))}
                 className="w-full accent-[#66FCF1]"
               />
             </div>
             
             <div>
               <div className="flex justify-between mb-2">
                  <label className="text-[10px] font-bold uppercase text-[#45A29E]">Speed</label>
                  <span className="text-[10px] text-[#66FCF1]">{speakingRate.toFixed(2)}x</span>
               </div>
               <input 
                 type="range" min="0.25" max="4.0" step="0.05" 
                 value={speakingRate} onChange={(e) => setSpeakingRate(parseFloat(e.target.value))}
                 className="w-full accent-[#66FCF1]"
               />
             </div>
          </div>

          <div className="bg-[#0F1218] border border-[#1F2833] rounded-lg p-6 space-y-6">
             <div className="space-y-1.5">
               <label className="text-[11px] text-gray-500 block mb-1 uppercase">File Name</label>
               <input 
                  type="text" 
                  value={fileName} 
                  onChange={e => setFileName(e.target.value)}
                  className="w-full bg-[#1F2833] border border-[#30363d] rounded p-2 text-xs text-[#C5C6C7] focus:outline-none focus:border-[#66FCF1]"
               />
             </div>
             
             <div className="flex flex-col gap-2 pt-2">
                <button 
                  onClick={handlePreview}
                  disabled={isLoading || !selectedVoice}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-[#30363d] text-white rounded text-[11px] uppercase hover:bg-[#45A29E] transition disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  Smart Preview
                </button>
                <button 
                  onClick={handleSynthesize}
                  disabled={isLoading || !selectedVoice || !text.trim()}
                  className="w-full py-2 bg-[#45A29E] bg-opacity-20 border border-[#45A29E] text-[#66FCF1] rounded text-[11px] uppercase font-bold hover:bg-opacity-30 flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Generate Full Audio
                </button>
             </div>

             {audioUrl && (
                <div className="pt-2">
                   <a 
                     href={audioUrl} 
                     download={`${fileName || 'audio'}.mp3`}
                     className="w-full py-2 bg-[#66FCF1] bg-opacity-10 text-[#66FCF1] border border-[#66FCF1] rounded text-[11px] uppercase font-bold flex items-center justify-center gap-2 transition"
                   >
                     <Download className="w-4 h-4" />
                     Download MP3
                   </a>
                </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}
