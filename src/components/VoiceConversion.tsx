import React, { useState, useRef } from 'react';
import { Upload, Mic, RefreshCw, Layers } from 'lucide-react';
import VoiceSelector from './VoiceSelector';
import { Voice } from '../types';

export default function VoiceConversion({ voices }: { voices: Voice[] }) {
  const [transcription, setTranscription] = useState('');
  const [editedScript, setEditedScript] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  
  const [selectedVoice, setSelectedVoice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsTranscribing(true);
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('languageCode', 'ar-EG'); // Defaulting to Arabic for the prompt, but could be dynamic

    try {
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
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
      
      if (data.transcription) {
         setTranscription(data.transcription);
         setEditedScript(data.transcription);
      } else if (data.error) {
         alert("Transcription error: " + data.error);
      } else {
         alert("No transcription found. Audio might be unclear or unsupported format.");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to transcribe audio.");
    } finally {
      setIsTranscribing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRegenerate = async () => {
    if (!editedScript.trim() || !selectedVoice) return;
    setIsSynthesizing(true);
    setAudioUrl(null);
    try {
      const response = await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: editedScript,
          voice: { languageCode: selectedVoice.substring(0, 5), name: selectedVoice },
          audioConfig: { audioEncoding: 'MP3', pitch: 0, speakingRate: 1.0 },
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
      } else {
        alert("Error: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Failed to synthesize text.");
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
         <h2 className="text-xs uppercase font-bold tracking-[0.2em] text-[#45A29E] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#66FCF1]" />
            Voice Conversion Pipeline
         </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Step 1: Upload & STT */}
        <div className="space-y-4">
           <div className="bg-[#0F1218] border border-[#1F2833] rounded-lg p-6 flex flex-col items-center justify-center min-h-[200px] border-dashed">
              <input 
                 type="file" 
                 accept="audio/*,video/*" 
                 ref={fileInputRef} 
                 className="hidden" 
                 onChange={handleFileUpload} 
              />
              <button 
                 onClick={() => fileInputRef.current?.click()}
                 disabled={isTranscribing}
                 className="flex flex-col items-center gap-3 text-[#45A29E] hover:text-[#66FCF1] transition"
              >
                 <Upload size={32} />
                 <span className="font-bold text-xs uppercase tracking-widest">
                    {isTranscribing ? "Transcribing with Google STT..." : "Upload Audio/Video for STT"}
                 </span>
                 <span className="text-xs text-gray-500">Supports most standard audio formats</span>
              </button>
           </div>
           
           <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest block">Original Transcription</label>
              <textarea 
                 value={transcription}
                 readOnly
                 className="w-full h-32 bg-[#1F2833]/50 border border-[#30363d] rounded-lg p-3 text-[#C5C6C7] text-sm resize-none focus:outline-none"
                 dir="auto"
              />
           </div>
        </div>

        {/* Step 2: Slang & Script Editor */}
        <div className="space-y-4">
           <div className="space-y-2">
              <div className="flex justify-between items-center">
                 <label className="text-[10px] uppercase font-bold text-[#45A29E] tracking-widest">Slang & Script Editor</label>
                 <span className="text-[10px] text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded uppercase font-bold">Inject Cairene Slang</span>
              </div>
              <textarea 
                 value={editedScript}
                 onChange={(e) => setEditedScript(e.target.value)}
                 className="w-full h-48 bg-[#0A0B10] border border-[#30363d] rounded-lg p-4 text-[#C5C6C7] focus:outline-none focus:border-[#66FCF1] resize-none font-sans transition-colors"
                 dir="auto"
                 placeholder="Edit transcription here to alter digital footprint..."
              />
           </div>

           <div className="space-y-4 pt-2">
              <VoiceSelector 
                 voices={voices} 
                 selectedVoice={selectedVoice} 
                 onVoiceSelect={setSelectedVoice} 
              />
              
              <button 
                 onClick={handleRegenerate}
                 disabled={isSynthesizing || !editedScript.trim()}
                 className="w-full py-3 bg-[#45A29E] bg-opacity-20 border border-[#45A29E] text-[#66FCF1] rounded text-[11px] uppercase font-bold hover:bg-opacity-30 flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                 <RefreshCw className={`w-4 h-4 ${isSynthesizing ? 'animate-spin' : ''}`} />
                 {isSynthesizing ? "Synthesizing..." : "Regenerate & Mux"}
              </button>

              {audioUrl && (
                 <audio src={audioUrl} controls className="w-full mt-4" />
              )}
           </div>
        </div>
      </div>
    </div>
  );
}
