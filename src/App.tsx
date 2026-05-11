import { useState, useRef, useEffect, ChangeEvent, MouseEvent } from 'react';
import { Play, Pause, Upload, Music, Loader2, Music2, Share2, Info, ChevronRight, Activity, Volume2, SkipBack, SkipForward } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { analyzeMusic, MusicAnalysis } from './lib/gemini';

// --- Waveform Component ---
function Waveform({ audioBuffer, currentTime, duration, onSeek }: { 
  audioBuffer: AudioBuffer | null, 
  currentTime: number, 
  duration: number,
  onSeek: (time: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!audioBuffer || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const data = audioBuffer.getChannelData(0);
    const step = Math.ceil(data.length / width);
    const amp = height / 2;

    ctx.clearRect(0, 0, width, height);
    
    for (let i = 0; i < width; i++) {
      let min = 1.0;
      let max = -1.0;
      for (let j = 0; j < step; j++) {
        const index = i * step + j;
        if (index >= data.length) break;
        const datum = data[index];
        if (datum < min) min = datum;
        if (datum > max) max = datum;
      }
      
      const isPlayed = i / width < currentTime / duration;
      ctx.fillStyle = isPlayed ? '#00F2FF' : 'rgba(255, 255, 255, 0.1)';
      const h = Math.max(2, (max - min) * amp * 0.8);
      ctx.fillRect(i, amp - h/2, 1.5, h);
    }
  }, [audioBuffer, currentTime, duration]);

  const handleClick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || duration === 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    onSeek(percentage * duration);
  };

  return (
    <div className="relative w-full h-24 cursor-pointer group">
      <canvas 
        ref={canvasRef} 
        width={800} 
        height={96} 
        className="w-full h-full"
        onClick={handleClick}
      />
    </div>
  );
}

// --- Main App Component ---
export default function App() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<MusicAnalysis | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAudioFile(file);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setAnalysis(null);
    setIsPlaying(false);
    setCurrentTime(0);

    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const arrayBuffer = await file.arrayBuffer();
    const buffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
    setAudioBuffer(buffer);
    setDuration(buffer.duration);
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleSeek = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleAnalyze = async () => {
    if (!audioFile) return;
    setIsAnalyzing(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string).split(',')[1];
        const result = await analyzeMusic(base64, audioFile.type);
        setAnalysis(result);
        setIsAnalyzing(false);
      };
      reader.readAsDataURL(audioFile);
    } catch (error) {
      console.error(error);
      setIsAnalyzing(false);
    }
  };

  // Helper to get active chord based on current time
  const getActiveChord = () => {
    if (!analysis || !analysis.chords.length) return null;
    const sortedChords = [...analysis.chords].sort((a, b) => a.timestamp - b.timestamp);
    let active = sortedChords[0];
    for (const item of sortedChords) {
      if (item.timestamp <= currentTime) {
        active = item;
      } else {
        break;
      }
    }
    return active;
  };

  const activeChord = getActiveChord();

  return (
    <div className="flex h-screen w-full bg-[#0A0A0B] text-slate-100 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-72 bg-[#0F0F11] border-r border-white/5 flex flex-col shrink-0">
        <div className="p-8">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-8 h-8 rounded-lg bg-cyan-500 flex items-center justify-center">
              <Music2 className="w-5 h-5 text-black" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">ToneTune.ai</h1>
          </div>
          
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-4">Minha Biblioteca</p>
            
            {audioFile ? (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 group animate-in fade-in slide-in-from-left-2 transition-all">
                <div className="w-10 h-10 rounded-md bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                  <Music className="w-5 h-5 text-white/50" />
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="text-sm font-semibold truncate text-white">{audioFile.name}</p>
                  <p className="text-[10px] text-slate-500 mono">{formatTime(duration)} • {analysis ? `${analysis.bpm} BPM` : '-- BPM'}</p>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center glass rounded-2xl border-dashed border-white/10">
                <Music2 className="w-8 h-8 text-white/10 mx-auto mb-2" />
                <p className="text-[10px] text-white/30 uppercase tracking-tighter">Nenhuma faixa carregada</p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-auto p-6">
          <label className="w-full flex items-center justify-center py-3 bg-white/5 border border-white/10 rounded-xl text-sm font-medium hover:bg-white/10 cursor-pointer transition-all group">
            <Upload className="w-4 h-4 mr-2 text-slate-400 group-hover:text-cyan-400" />
            <span>+ Nova Faixa</span>
            <input type="file" className="hidden" accept="audio/*" onChange={handleFileChange} />
          </label>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col p-8 overflow-hidden relative">
        <header className="flex justify-between items-start mb-8 shrink-0">
          <div className="space-y-1">
            <h2 className="text-3xl font-bold text-white tracking-tighter">
              {audioFile ? audioFile.name : 'Bem-vindo ao ToneTune'}
            </h2>
            <p className="text-slate-400 text-sm">
              {isAnalyzing ? 'Analisando harmônicos espectrais...' : analysis ? `Vibe: ${analysis.vibe}` : 'Carregue uma faixa para começar a análise.'}
            </p>
          </div>
          
          <div className="flex gap-4">
            <div className="glass rounded-2xl p-4 flex flex-col items-center min-w-[100px] relative overflow-hidden group">
              <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-tighter relative z-10">Tom Detectado</span>
              <span className="text-2xl font-bold mono relative z-10">{analysis ? analysis.key : '--'}</span>
              <div className="absolute inset-0 bg-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="glass rounded-2xl p-4 flex flex-col items-center min-w-[100px] relative overflow-hidden group">
              <span className="text-[10px] font-bold text-purple-400 uppercase tracking-tighter relative z-10">Confiança</span>
              <span className="text-2xl font-bold mono relative z-10">{analysis ? '98%' : '--'}</span>
              <div className="absolute inset-0 bg-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        </header>

        {/* Analysis Hero */}
        <div className="flex-1 flex flex-col gap-6 overflow-hidden">
          <div className="relative flex-[2] glass rounded-3xl p-8 overflow-hidden flex flex-col justify-center items-center group">
            {/* Background elements */}
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-cyan-500/5 to-transparent pointer-events-none" />
            
            <AnimatePresence mode="wait">
              {!audioFile ? (
                <motion.div 
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="text-center space-y-4"
                >
                  <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Music2 className="w-10 h-10 text-white/20" />
                  </div>
                  <h3 className="text-xl font-semibold text-white/40 tracking-tight">Sua música aparece aqui</h3>
                  <p className="text-white/20 text-sm max-w-xs mx-auto">Faça o upload de um arquivo de áudio para processar os acordes e o tom usando inteligência artificial.</p>
                </motion.div>
              ) : isAnalyzing ? (
                <motion.div 
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex flex-col items-center"
                >
                  <div className="relative mb-8">
                    <div className="absolute inset-0 bg-cyan-500 blur-3xl opacity-20 animate-pulse" />
                    <Loader2 className="w-16 h-16 text-cyan-400 animate-spin relative z-10" />
                  </div>
                  <span className="text-xs font-bold tracking-[0.4em] text-cyan-400 uppercase animate-pulse">Processando Harmônicos</span>
                </motion.div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                  className="relative z-10 text-center"
                >
                  <div className="mb-4 text-[10px] font-bold tracking-[0.4em] text-white/40 uppercase">
                    {activeChord ? 'Acorde Atual' : 'Tom Principal'}
                  </div>
                  <div className="text-[120px] font-black tracking-tighter leading-none text-white drop-shadow-2xl">
                    {activeChord ? activeChord.chord : (analysis ? analysis.key : '--')}
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleAnalyze}
                    className="mt-8 px-6 py-2 bg-cyan-500 text-black text-xs font-bold uppercase tracking-widest rounded-full shadow-lg shadow-cyan-500/20"
                  >
                    {!analysis ? 'Analisar Agora' : 'Refazer Análise'}
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Chord Timeline */}
          <div className="h-40 glass rounded-3xl p-6 relative overflow-hidden flex flex-col shrink-0">
            <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-4">Progressão de Acordes Sugerida</p>
            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
              {analysis && analysis.chords ? (
                analysis.chords.map((item, i) => {
                  const isActive = activeChord?.timestamp === item.timestamp && activeChord?.chord === item.chord;
                  return (
                    <motion.div 
                      key={i}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className={`flex-none w-28 h-20 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${isActive ? 'chord-active scale-105 z-10' : 'glass opacity-60 hover:opacity-100'}`}
                      onClick={() => handleSeek(item.timestamp)}
                    >
                      <span className={`text-[10px] ${isActive ? 'text-black/60 font-bold' : 'text-white/40'}`}>
                        {formatTime(item.timestamp)}
                      </span>
                      <span className={`text-xl font-bold mono ${isActive ? 'text-black' : 'text-white'}`}>
                        {item.chord}
                      </span>
                    </motion.div>
                  );
                })
              ) : (
                <div className="flex-1 flex items-center justify-center text-white/10 italic text-sm">
                  A progressão aparecerá após a análise...
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Player Footer */}
        <footer className="mt-8 flex items-center justify-between shrink-0 bg-transparent">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-6">
              <button className="text-slate-500 hover:text-white transition-colors"><SkipBack className="w-5 h-5" /></button>
              <button 
                onClick={togglePlay}
                className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition-transform shadow-lg shadow-white/10"
              >
                {isPlaying ? <Pause fill="currentColor" className="w-6 h-6" /> : <Play fill="currentColor" className="w-6 h-6 ml-1" />}
              </button>
              <button className="text-slate-500 hover:text-white transition-colors"><SkipForward className="w-5 h-5" /></button>
            </div>
            
            <div className="flex flex-col w-64 gap-1">
              <div className="flex justify-between text-[10px] font-medium mono text-slate-500">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
              <div className="group relative h-1.5 w-full bg-white/10 rounded-full overflow-hidden cursor-pointer" onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left;
                handleSeek((x / rect.width) * duration);
              }}>
                <div 
                  className="h-full bg-cyan-500 transition-all" 
                  style={{ width: `${(currentTime / duration) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-slate-500" />
              <div className="w-24 h-1 bg-white/10 rounded-full">
                <div className="h-full w-2/3 bg-white/40"></div>
              </div>
            </div>
            <button className="px-4 py-2 glass rounded-lg text-[10px] font-bold uppercase tracking-wider text-cyan-400 hover:bg-cyan-500/10 transition-all">
              Exportar MIDI
            </button>
          </div>
        </footer >

        {/* Background Decorative Wave */}
        <div className="absolute inset-x-0 bottom-32 opacity-20 pointer-events-none px-8">
          <Waveform 
            audioBuffer={audioBuffer} 
            currentTime={currentTime} 
            duration={duration} 
            onSeek={handleSeek} 
          />
        </div>

        <audio 
          ref={audioRef} 
          src={audioUrl || ''} 
          onTimeUpdate={handleTimeUpdate}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      </main>
    </div>
  );
}
