
import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as Tone from 'tone';
import { Track, TrackType, SequencerState, AIRhythmResponse } from './types';
import { generateGroove } from './services/geminiService';
import Knob from './components/Knob';

// Constants
const TRACK_TYPES: TrackType[] = ['kick', 'snare', 'hihat', 'perc', 'synth'];
const INITIAL_BPM = 124;

const App: React.FC = () => {
  const [state, setState] = useState<SequencerState>({
    isPlaying: false,
    bpm: INITIAL_BPM,
    swing: 0,
    reverb: 40,
    currentStep: 0,
    tracks: TRACK_TYPES.map(type => ({
      id: Math.random().toString(36).substr(2, 9),
      name: type.toUpperCase(),
      type,
      steps: Array(16).fill(null).map(() => ({ active: false, velocity: 0.8 })),
      muted: false,
      soloed: false,
      volume: type === 'kick' ? 0 : -6
    }))
  });

  const [isAIThinking, setIsAIThinking] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('Techno');
  const [audioStarted, setAudioStarted] = useState(false);

  // Audio Engine References
  const synthsRef = useRef<Map<string, Tone.PolySynth | Tone.MembraneSynth | Tone.NoiseSynth>>(new Map());
  const loopRef = useRef<Tone.Loop | null>(null);
  const stateRef = useRef(state);
  const stepRef = useRef(0);

  // Keep stateRef updated
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Initialize Audio
  const initAudio = async () => {
    if (audioStarted) return;
    await Tone.start();
    setAudioStarted(true);

    const kick = new Tone.MembraneSynth({
        envelope: { attack: 0.001, decay: 0.4, sustain: 0.01, release: 1.4 },
        octaves: 8
    }).toDestination();
    
    const snare = new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.001, decay: 0.2, sustain: 0 }
    }).toDestination();
    
    const hihat = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.001, decay: 0.1, sustain: 0 }
    }).toDestination();

    const perc = new Tone.MetalSynth({
        frequency: 200,
        envelope: { attack: 0.001, decay: 0.1, release: 0.1 },
        harmonicity: 5.1,
        modulationIndex: 32,
        resonance: 4000,
        octaves: 1.5
    }).toDestination();

    const synth = new Tone.PolySynth(Tone.MonoSynth, {
        oscillator: { type: 'square' },
        envelope: { attack: 0.05, decay: 0.1, sustain: 0.3, release: 1 }
    }).toDestination();

    synthsRef.current.set('kick', kick as any);
    synthsRef.current.set('snare', snare as any);
    synthsRef.current.set('hihat', hihat as any);
    synthsRef.current.set('perc', perc as any);
    synthsRef.current.set('synth', synth as any);
  };

  // Sync Transport BPM
  useEffect(() => {
    Tone.Transport.bpm.value = state.bpm;
  }, [state.bpm]);

  // Transport Control
  useEffect(() => {
    if (state.isPlaying) {
      if (Tone.Transport.state !== 'started') {
        Tone.Transport.start(Tone.now() + 0.1);
      }
    } else {
      Tone.Transport.stop();
      stepRef.current = 0;
      setState(s => ({ ...s, currentStep: 0 }));
    }
  }, [state.isPlaying]);

  // Sequencer Loop
  useEffect(() => {
    if (!audioStarted) return;

    if (loopRef.current) loopRef.current.dispose();

    loopRef.current = new Tone.Loop((time) => {
      const step = stepRef.current;
      const currentTracks = stateRef.current.tracks;
      
      currentTracks.forEach(track => {
        if (track.steps[step].active && !track.muted) {
          const synth = synthsRef.current.get(track.type);
          if (synth) {
            if (track.type === 'kick') (synth as Tone.MembraneSynth).triggerAttackRelease("C1", "8n", time);
            else if (track.type === 'snare') (synth as Tone.NoiseSynth).triggerAttackRelease("8n", time);
            else if (track.type === 'hihat') (synth as Tone.NoiseSynth).triggerAttackRelease("32n", time);
            else if (track.type === 'perc') (synth as Tone.MetalSynth).triggerAttackRelease("32n", time);
            else if (track.type === 'synth') (synth as Tone.PolySynth).triggerAttackRelease(["C3", "E3", "G3"], "16n", time);
          }
        }
      });

      Tone.Draw.schedule(() => {
        setState(s => ({ ...s, currentStep: step }));
      }, time);

      stepRef.current = (step + 1) % 16;
    }, "16n").start(0);

    return () => {
      loopRef.current?.dispose();
    };
  }, [audioStarted]);

  // Handlers
  const togglePlay = async () => {
    if (!audioStarted) await initAudio();
    setState(s => ({ ...s, isPlaying: !s.isPlaying }));
  };

  const toggleStep = (trackId: string, stepIndex: number) => {
    setState(s => ({
      ...s,
      tracks: s.tracks.map(t => t.id === trackId ? {
        ...t,
        steps: t.steps.map((step, i) => i === stepIndex ? { ...step, active: !step.active } : step)
      } : t)
    }));
  };

  const handleAIInspire = async () => {
    setIsAIThinking(true);
    const groove = await generateGroove(aiPrompt);
    if (groove) {
      setState(s => ({
        ...s,
        tracks: s.tracks.map(track => {
          const aiTrack = groove.tracks.find(t => t.type === track.type);
          if (aiTrack) {
            return {
              ...track,
              steps: track.steps.map((step, i) => ({
                ...step,
                active: aiTrack.steps.includes(i)
              }))
            };
          }
          return track;
        })
      }));
    }
    setIsAIThinking(false);
  };

  const clearGrid = () => {
    setState(s => ({
        ...s,
        tracks: s.tracks.map(t => ({
            ...t,
            steps: t.steps.map(st => ({ ...st, active: false }))
        }))
    }));
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-8 flex flex-col gap-6 select-none overflow-y-auto">
      {/* Header & Main Controls */}
      <header className="flex flex-col md:flex-row justify-between items-center gap-4 bg-zinc-900/50 p-6 rounded-3xl border border-zinc-800 shadow-2xl">
        <div className="flex flex-col">
          <h1 className="text-2xl font-black tracking-tighter flex items-center gap-2">
            <span className="w-3 h-3 bg-white rounded-full animate-pulse" />
            GROOVY
          </h1>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Studio Version 1.0.4</p>
        </div>

        <div className="flex items-center gap-8">
          <div className="flex gap-4">
             <button 
                onClick={clearGrid}
                className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
             >
                Reset
             </button>
             <button 
              onClick={togglePlay}
              className={`h-14 w-14 rounded-full flex items-center justify-center transition-all ${state.isPlaying ? 'bg-white text-black scale-95 shadow-[0_0_20px_rgba(255,255,255,0.4)]' : 'bg-zinc-800 text-white hover:bg-zinc-700'}`}
            >
              {state.isPlaying ? (
                <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
              ) : (
                <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
              )}
            </button>
          </div>
          <div className="h-12 w-px bg-zinc-800" />
          <Knob 
            label="BPM" 
            value={state.bpm} 
            min={60} 
            max={200} 
            onChange={(v) => setState(s => ({ ...s, bpm: Math.round(v) }))} 
          />
          <Knob 
            label="Swing" 
            value={state.swing} 
            min={0} 
            max={100} 
            onChange={(v) => setState(s => ({ ...s, swing: Math.round(v) }))} 
            suffix="%" 
          />
          <Knob 
            label="Reverb" 
            value={state.reverb} 
            min={0} 
            max={100} 
            onChange={(v) => setState(s => ({ ...s, reverb: Math.round(v) }))} 
            suffix="%" 
          />
        </div>
      </header>

      {/* Sequencer Grid */}
      <main className="flex-1 bg-zinc-900/30 rounded-3xl border border-zinc-800/50 overflow-hidden flex flex-col md:flex-row">
        {/* Track List */}
        <div className="w-full md:w-32 border-b md:border-b-0 md:border-r border-zinc-800 flex flex-row md:flex-col">
          {state.tracks.map(track => (
            <div key={track.id} className="h-12 md:h-16 flex items-center justify-center border-b border-zinc-800 last:border-0 flex-1 md:flex-none md:w-full">
              <span className="text-[10px] font-black text-zinc-500 tracking-widest rotate-0 md:-rotate-90 md:whitespace-nowrap">
                {track.name}
              </span>
            </div>
          ))}
        </div>

        {/* Grid Cells */}
        <div className="flex-1 overflow-x-auto pb-4 md:pb-0">
          <div className="min-w-[640px] flex flex-col">
            {state.tracks.map((track) => (
              <div key={track.id} className="h-16 flex border-b border-zinc-800 last:border-0">
                {track.steps.map((step, i) => {
                  const isActiveStep = state.currentStep === i;
                  const isOnBeat = i % 4 === 0;
                  return (
                    <div 
                      key={i}
                      onClick={() => toggleStep(track.id, i)}
                      className={`flex-1 h-full flex items-center justify-center cursor-pointer transition-all duration-75 relative
                        ${isOnBeat ? 'bg-zinc-800/20' : ''}
                        ${isActiveStep ? 'bg-zinc-100/5' : ''}
                        hover:bg-zinc-100/10 border-r border-zinc-800/50 last:border-0
                      `}
                    >
                      <div 
                        className={`w-10 h-10 rounded-xl transition-all duration-150 transform
                          ${step.active ? 'bg-white scale-90 shadow-lg shadow-white/20' : 'bg-zinc-800 scale-75 opacity-50'}
                          ${isActiveStep && step.active ? 'scale-105 brightness-125' : ''}
                        `}
                      />
                      {isActiveStep && (
                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white opacity-40" />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* AI Panel & Bottom Controls */}
      <footer className="flex flex-col md:flex-row gap-6">
        <div className="flex-1 bg-zinc-900/50 p-6 rounded-3xl border border-zinc-800 flex flex-col md:flex-row items-center justify-between gap-6">
           <div className="flex items-center gap-4 w-full md:w-auto">
              <div className="p-2 bg-zinc-800 rounded-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold uppercase tracking-widest text-white">AI Studio Assistant</span>
                <span className="text-[10px] text-zinc-500">Gemini 3 Powered pattern engine</span>
              </div>
           </div>

           <div className="flex items-center gap-2 w-full md:w-auto bg-black/40 p-1.5 rounded-2xl border border-zinc-800">
             <input 
               type="text" 
               value={aiPrompt}
               onChange={(e) => setAiPrompt(e.target.value)}
               placeholder="Genre: Lo-fi, House, Dub..."
               className="bg-transparent text-sm px-4 py-2 outline-none w-full md:w-48 placeholder:text-zinc-600"
             />
             <button 
               onClick={handleAIInspire}
               disabled={isAIThinking}
               className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${isAIThinking ? 'bg-zinc-700 text-zinc-500 animate-pulse cursor-wait' : 'bg-white text-black hover:bg-zinc-200'}`}
             >
               {isAIThinking ? 'Generating...' : 'Inspire Me'}
             </button>
           </div>
        </div>


      </footer>

      {/* Welcome Overlay */}
      {!audioStarted && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-50 flex items-center justify-center p-6 text-center">
            <div className="max-w-md flex flex-col items-center gap-8">
                <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center animate-bounce shadow-[0_0_50px_rgba(255,255,255,0.2)]">
                    <svg className="w-10 h-10 text-black fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                </div>
                <div className="space-y-4">
                    <h2 className="text-4xl font-black tracking-tighter">INITIALIZE STUDIO</h2>
                    <p className="text-zinc-400 font-light leading-relaxed">
                        Welcome to Groovy. A minimalist workspace designed for effortless rhythm creation and sonic exploration. Click to wake the audio engine.
                    </p>
                </div>
                <button 
                    onClick={initAudio}
                    className="w-full py-4 bg-white text-black font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-zinc-200 transition-all hover:scale-105 active:scale-95"
                >
                    Create Music
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

export default App;
