import React, { useState, useEffect, useRef } from 'react';
import { VoiceCandidate } from '../types';
import { base64ToWavBlobUrl } from '../utils/audioUtils';
import {
  Mic,
  MicOff,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  Sparkles,
  Crown,
  Database,
  Radio,
  Sliders,
  Send,
  Eye,
  Flame,
  CheckCircle2,
  Tv,
  Maximize2,
  Minimize2,
  HelpCircle,
  Copy,
  Trash2,
  Bookmark,
  Share2,
  Layers,
  Zap,
  Activity,
  ScrollText,
} from 'lucide-react';

interface LiveStudioProps {
  lionCandidate: VoiceCandidate;
  defaultScript: string;
  onGenerateAudioForText?: (text: string) => Promise<string | null>;
}

interface MemoryItem {
  id: string;
  timestamp: string;
  speaker: 'user' | 'lion';
  text: string;
  isPinned?: boolean;
}

export const LiveStudio: React.FC<LiveStudioProps> = ({
  lionCandidate,
  defaultScript,
}) => {
  // Live Avatar States: 'idle' | 'listening' | 'speaking'
  const [avatarState, setAvatarState] = useState<'idle' | 'listening' | 'speaking'>('idle');
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [inputText, setInputText] = useState<string>('');
  const [isProcessingAudio, setIsProcessingAudio] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Teleprompter Controls
  const [prompterText, setPrompterText] = useState<string>(defaultScript);
  const [isPrompterRunning, setIsPrompterRunning] = useState<boolean>(false);
  const [prompterSpeed, setPrompterSpeed] = useState<number>(2); // 1-5
  const [prompterFontSize, setPrompterFontSize] = useState<number>(24); // px
  const prompterContainerRef = useRef<HTMLDivElement | null>(null);

  // Memory ledger persisted in localStorage
  const [memories, setMemories] = useState<MemoryItem[]>(() => {
    try {
      const stored = localStorage.getItem('ACUITY_LION_LIVE_MEMORIES');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.warn('Could not load lion memories', e);
    }
    return [
      {
        id: 'mem-1',
        timestamp: 'תחילת השידור',
        speaker: 'lion',
        text: 'אני האריה של ACUITY. אני זוכר כל מילה שאתה אומר לי, וכל חוק שנקבע כאן נשאר לנצח.',
        isPinned: true,
      },
      {
        id: 'mem-2',
        timestamp: 'חוק ברזל 001',
        speaker: 'lion',
        text: 'הפה אומר תפסיק. והמשחק אומר תמשיך. תמיד להסתכל על הידיים, לא על המילים.',
        isPinned: true,
      },
    ];
  });

  const [activeTab, setActiveTab] = useState<'studio' | 'teleprompter' | 'memory' | 'architecture'>('studio');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // References
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const speechRecognitionRef = useRef<any>(null);

  // Save memories to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ACUITY_LION_LIVE_MEMORIES', JSON.stringify(memories));
    } catch (e) {
      console.warn('Failed to save lion memories', e);
    }
  }, [memories]);

  // Teleprompter auto-scroll loop
  useEffect(() => {
    let animationFrameId: number;
    if (isPrompterRunning && prompterContainerRef.current) {
      const scrollStep = () => {
        if (prompterContainerRef.current) {
          prompterContainerRef.current.scrollTop += prompterSpeed * 0.7;
          if (
            prompterContainerRef.current.scrollTop >=
            prompterContainerRef.current.scrollHeight - prompterContainerRef.current.clientHeight
          ) {
            setIsPrompterRunning(false);
            return;
          }
        }
        animationFrameId = requestAnimationFrame(scrollStep);
      };
      animationFrameId = requestAnimationFrame(scrollStep);
    }
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPrompterRunning, prompterSpeed]);

  // Web Speech API Initialization for Hebrew
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'he-IL';

      recognition.onstart = () => {
        setIsMicActive(true);
        setAvatarState('listening');
      };

      recognition.onresult = (event: any) => {
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error !== 'no-speech') {
          setAudioError(`שגיאת זיהוי קול: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsMicActive(false);
        if (avatarState === 'listening') {
          setAvatarState('idle');
        }
      };

      speechRecognitionRef.current = recognition;
    }

    return () => {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch (e) {
          // ignore
        }
      }
    };
  }, []);

  const toggleMicListening = () => {
    if (!speechRecognitionRef.current) {
      setAudioError('הדפדפן שלך אינו תומך בזיהוי דיבור מובנה. ניתן להקליד ישירות בתיבת הטקסט!');
      return;
    }

    setAudioError(null);
    if (isMicActive) {
      try {
        speechRecognitionRef.current.stop();
      } catch (e) {}
      setIsMicActive(false);
      setAvatarState('idle');
    } else {
      try {
        setTranscript('');
        speechRecognitionRef.current.start();
      } catch (err: any) {
        console.error('Could not start recognition:', err);
        setAudioError('אנא אשר גישה למיקרופון בדפדפן כדי לדבר לאריה.');
      }
    }
  };

  // Have the Lion Speak given text in his authoritative deep bass
  const handleLionSpeakText = async (textToSpeak: string) => {
    if (!textToSpeak.trim()) return;

    setAudioError(null);
    setIsProcessingAudio(true);
    setAvatarState('speaking');

    // Add user question / text to memory
    const userMem: MemoryItem = {
      id: `mem-${Date.now()}-user`,
      timestamp: new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }),
      speaker: 'user',
      text: textToSpeak,
    };

    setMemories((prev) => [userMem, ...prev]);

    try {
      const response = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToSpeak,
          voiceName: lionCandidate.baseVoice || 'Fenrir',
          style: lionCandidate.deliveryStylePrompt,
          model: lionCandidate.model || 'gemini-3.8-flash-lite-tts',
          candidateId: 'mastermind',
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'שגיאה בהפקת קול האריה');
      }

      const audioBlobUrl = base64ToWavBlobUrl(data.audioBase64);

      if (audioElementRef.current) {
        audioElementRef.current.src = audioBlobUrl;
        audioElementRef.current.onended = () => {
          setAvatarState('idle');
          setIsProcessingAudio(false);
        };
        await audioElementRef.current.play();
      }

      // Add lion response confirmation to memory
      const lionMem: MemoryItem = {
        id: `mem-${Date.now()}-lion`,
        timestamp: new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }),
        speaker: 'lion',
        text: `[הושמע בקול האריה]: ״${textToSpeak}״`,
        isPinned: false,
      };
      setMemories((prev) => [lionMem, ...prev]);
    } catch (err: any) {
      console.error('Error generating Lion speech:', err);
      setAudioError(err?.message || 'שגיאה בחיבור למודל הקול של האריה.');
      setAvatarState('idle');
      setIsProcessingAudio(false);
    }
  };

  const handleSendPromptFromInput = () => {
    if (inputText.trim()) {
      handleLionSpeakText(inputText);
      setInputText('');
    } else if (transcript.trim()) {
      handleLionSpeakText(transcript);
      setTranscript('');
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleDeleteMemory = (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  };

  const handleTogglePinMemory = (id: string) => {
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isPinned: !m.isPinned } : m))
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Audio Element Hidden Anchor */}
      <audio ref={audioElementRef} className="hidden" preload="auto" />

      {/* Top Banner / Studio Control Room */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-[#0d0d14] to-stone-950 border border-amber-500/30 p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-amber-300 to-amber-600" />
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>ACUITY LIVE STUDIO • אולפן חי אינטראקטיבי</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black font-cinzel text-white tracking-wide flex items-center gap-3">
              <span>The Lion Interactive Live Studio</span>
              <span className="text-xs font-hebrew font-normal text-amber-400 bg-amber-400/10 px-2.5 py-0.5 rounded-full border border-amber-400/20">
                אווטאר חי + זיכרון תמידי
              </span>
            </h2>

            <p className="text-sm sm:text-base text-stone-300 leading-relaxed font-hebrew" dir="rtl">
              האריה יושב על הכס, מעשן את הסיגר, ומסתכל עליך בריכוז. דבר אליו במיקרופון או הקלד משפט — הוא יקלוט אותך, ידבר בקול הבס שלו, ויזכור את כל השיחות בזיכרון התמידי שלו.
            </p>
          </div>

          {/* Quick Tab Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'studio', label: 'אולפן חי והקראה', icon: Tv },
              { id: 'teleprompter', label: 'טלפרומפטר חי', icon: ScrollText },
              { id: 'memory', label: 'זיכרון האריה', icon: Database },
              { id: 'architecture', label: 'תנועת IDOL וחיבור ל-TikTok', icon: Sliders },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-amber-400 text-stone-950 border-amber-400 shadow-md shadow-amber-400/20'
                      : 'bg-stone-900/80 border-stone-800 text-stone-300 hover:text-white hover:bg-stone-850'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* VIEWPORT 1: MAIN INTERACTIVE STUDIO */}
      {activeTab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Live Lion Avatar Canvas (9:16 Cinematic Viewport) */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[360px] aspect-[9/16] rounded-3xl overflow-hidden bg-black border-2 border-amber-500/40 shadow-2xl shadow-amber-500/10 group">
              {/* The Live Video Element */}
              <video
                ref={videoRef}
                src="/assets/aistudio/VID-20261106-WA0057_1__fae7bb56.mp4"
                autoPlay
                loop
                muted
                playsInline
                className={`w-full h-full object-cover transition-transform duration-700 ${
                  avatarState === 'speaking'
                    ? 'scale-105 brightness-110'
                    : avatarState === 'listening'
                    ? 'scale-102 brightness-105'
                    : 'scale-100'
                }`}
              />

              {/* Dynamic Aura Overlay based on State */}
              <div
                className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${
                  avatarState === 'speaking'
                    ? 'bg-amber-500/15 ring-4 ring-amber-400 ring-inset'
                    : avatarState === 'listening'
                    ? 'bg-emerald-500/15 ring-4 ring-emerald-400 ring-inset animate-pulse'
                    : 'bg-transparent'
                }`}
              />

              {/* Top Status HUD */}
              <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20 pointer-events-none">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-stone-700 text-[11px] font-mono text-white">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      avatarState === 'speaking'
                        ? 'bg-amber-400 animate-ping'
                        : avatarState === 'listening'
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-stone-400'
                    }`}
                  />
                  <span className="font-bold uppercase">
                    {avatarState === 'speaking'
                      ? 'Lion Speaking'
                      : avatarState === 'listening'
                      ? 'Listening to You'
                      : 'Idle (Smoking)'}
                  </span>
                </div>

                <div className="px-2.5 py-1 rounded-full bg-amber-500/20 backdrop-blur-md border border-amber-500/40 text-[10px] font-bold text-amber-300">
                  LIVE 60FPS
                </div>
              </div>

              {/* Bottom State Bar & Audio Visualizer Overlay */}
              <div className="absolute bottom-4 left-4 right-4 z-20 bg-stone-950/85 backdrop-blur-md border border-amber-500/30 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white flex items-center gap-1.5 font-hebrew">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    <span>מלך האריות (The Lion)</span>
                  </span>
                  <span className="text-[10px] font-mono text-amber-400">
                    {avatarState === 'speaking' ? 'מדבר עכשיו...' : avatarState === 'listening' ? 'מקשיב לך...' : 'בהמתנה (IDLE)'}
                  </span>
                </div>

                {/* Simulated Audio Spectrum Waveform */}
                <div className="flex items-end justify-center gap-1 h-6 px-2">
                  {[40, 75, 95, 60, 85, 100, 70, 90, 65, 45, 80, 50, 95, 60, 40].map((h, i) => (
                    <div
                      key={i}
                      className={`w-1 rounded-full transition-all duration-150 ${
                        avatarState === 'speaking'
                          ? 'bg-gradient-to-t from-amber-500 to-yellow-300'
                          : avatarState === 'listening'
                          ? 'bg-gradient-to-t from-emerald-500 to-green-300'
                          : 'bg-stone-800'
                      }`}
                      style={{
                        height:
                          avatarState === 'speaking'
                            ? `${Math.max(15, (h * Math.random() + 20) % 100)}%`
                            : avatarState === 'listening'
                            ? `${Math.max(20, (h * 0.7) % 80)}%`
                            : '20%',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-3 text-center text-xs font-mono text-stone-400">
              Live Loop: תנועת נשימה, סיגר פעיל ומבט סמכותי
            </div>
          </div>

          {/* Right Column: Interaction Console & Voice Echo */}
          <div className="lg:col-span-7 space-y-6">
            {/* Control Panel: Microphone & Speech-To-Text */}
            <div className="p-6 rounded-2xl bg-[#0e0e14] border border-amber-500/30 space-y-5 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Mic className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white font-hebrew">
                      דבר אל האריה או הקלד משפט
                    </h3>
                    <p className="text-xs text-stone-400 font-hebrew" dir="rtl">
                      הוא יקשיב לך בעברית, יחזור אחריך בקול הבס שלו וישמור הכל בזיכרון.
                    </p>
                  </div>
                </div>

                {/* Big Mic Button */}
                <button
                  onClick={toggleMicListening}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-lg ${
                    isMicActive
                      ? 'bg-red-600 hover:bg-red-500 text-white animate-pulse shadow-red-500/30'
                      : 'bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-amber-400/20'
                  }`}
                >
                  {isMicActive ? (
                    <>
                      <MicOff className="w-4 h-4" />
                      <span>עצור הקשבה חיה</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>הפעל מיקרופון חי (דבר אליו)</span>
                    </>
                  )}
                </button>
              </div>

              {/* Error Banner if any */}
              {audioError && (
                <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs font-hebrew" dir="rtl">
                  {audioError}
                </div>
              )}

              {/* Live Transcript Box (Speech-To-Text) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-400">
                  <span className="font-bold font-hebrew">
                    {isMicActive ? '🎙️ מקשיב לקולך כרגע (זיהוי דיבור חי):' : 'קלט קולי אחרון / תמלול:'}
                  </span>
                  {transcript && (
                    <button
                      onClick={() => setTranscript('')}
                      className="text-stone-400 hover:text-white cursor-pointer"
                    >
                      נקה
                    </button>
                  )}
                </div>

                <div
                  className={`min-h-[64px] p-3.5 rounded-xl border text-sm font-hebrew leading-relaxed transition-all ${
                    isMicActive
                      ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-200'
                      : 'bg-stone-950 border-stone-850 text-stone-300'
                  }`}
                  dir="rtl"
                >
                  {transcript ? (
                    <span>{transcript}</span>
                  ) : (
                    <span className="text-stone-400 italic">
                      {isMicActive
                        ? 'האריה מאזין... דבר עכשיו למיקרופון בעברית!'
                        : 'לחץ על ״הפעל מיקרופון חי״ כדי לדבר, או הקלד משפט למטה.'}
                    </span>
                  )}
                </div>
              </div>

              {/* Manual Text Input / Quick Prompt */}
              <div className="space-y-2">
                <label className="text-xs text-stone-300 font-bold block font-hebrew">
                  או הקלד משפט מדויק שהאריה יגיד עכשיו:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendPromptFromInput()}
                    placeholder="לדוגמה: יאללה חברים, מי שרוצה להישאר כבש שימשיך לגלול..."
                    className="flex-1 bg-stone-950 border border-stone-800 rounded-xl px-4 py-3 text-sm text-white placeholder-stone-400 font-hebrew focus:outline-none focus:border-amber-400 transition-colors"
                    dir="rtl"
                  />

                  <button
                    onClick={handleSendPromptFromInput}
                    disabled={isProcessingAudio || (!inputText.trim() && !transcript.trim())}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 text-stone-950 font-bold text-xs flex items-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {isProcessingAudio ? (
                      <Activity className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{isProcessingAudio ? 'מפיק קול...' : 'דבר דרך האריה'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Preset Phrases */}
              <div className="space-y-2 pt-2">
                <span className="text-[11px] font-mono text-amber-400 block uppercase">
                  משפטי מחץ מהירים בלחיצה אחת:
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    'מי שבא לו להמשיך להיות כבש, שימשיך לגלול.',
                    'הפה אומר תפסיק. והמשחק אומר תמשיך.',
                    'Let\'s talk about something interesting.',
                    'תשמרו את הכסף שלכם. אל תשלחו מתנות.',
                    'אני זוכר כל מה שאתה אומר לי. תמיד.',
                  ].map((phrase, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleLionSpeakText(phrase)}
                      disabled={isProcessingAudio}
                      className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-300 border border-stone-800 hover:border-amber-400/40 text-xs font-hebrew transition-all cursor-pointer disabled:opacity-50"
                      dir="rtl"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent Interaction History Preview */}
            <div className="p-5 rounded-2xl bg-[#0e0e14] border border-stone-850 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-300 font-hebrew flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-amber-400" />
                  <span>שיחות אחרונות בזיכרון התמידי ({memories.length})</span>
                </span>

                <button
                  onClick={() => setActiveTab('memory')}
                  className="text-xs text-amber-400 hover:text-amber-300 font-bold font-hebrew cursor-pointer"
                >
                  פתח ספר זיכרונות מלא ←
                </button>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {memories.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-stone-950/80 border border-stone-850 text-xs font-hebrew space-y-1"
                    dir="rtl"
                  >
                    <div className="flex items-center justify-between text-[11px] text-stone-400">
                      <span className="font-bold text-amber-400">
                        {item.speaker === 'lion' ? '🦁 מלך האריות' : '👤 אתה'}
                      </span>
                      <span>{item.timestamp}</span>
                    </div>
                    <p className="text-stone-200">{item.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEWPORT 2: BUILT-IN LIVE TELEPROMPTER */}
      {activeTab === 'teleprompter' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#0d0d14] border border-amber-500/30 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white font-hebrew flex items-center gap-2">
                  <ScrollText className="w-5 h-5 text-amber-400" />
                  <span>טלפרומפטר חי לשידורים ולהקראות</span>
                </h3>
                <p className="text-xs text-stone-400 font-hebrew" dir="rtl">
                  קרא ישירות מהמסך בשידור חי בזמן שהאריה מלווה אותך. שלוט במהירות הגלילה ובגודל הגופן.
                </p>
              </div>

              {/* Prompter Controls */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsPrompterRunning(!isPrompterRunning)}
                  className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-md ${
                    isPrompterRunning
                      ? 'bg-amber-400 text-stone-950 shadow-amber-400/20'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-stone-950 shadow-emerald-500/20'
                  }`}
                >
                  {isPrompterRunning ? (
                    <>
                      <Pause className="w-4 h-4 fill-current" />
                      <span>עצור גלילה</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>הפעל גלילה אוטומטית</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => {
                    if (prompterContainerRef.current) prompterContainerRef.current.scrollTop = 0;
                  }}
                  className="p-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800 cursor-pointer"
                  title="חזור להתחלה"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Speed & Font Size Sliders */}
            <div className="flex flex-wrap items-center gap-6 p-4 rounded-xl bg-stone-950 border border-stone-850 text-xs text-stone-300 font-hebrew" dir="rtl">
              <div className="flex items-center gap-3">
                <span>מהירות גלילה:</span>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  value={prompterSpeed}
                  onChange={(e) => setPrompterSpeed(parseFloat(e.target.value))}
                  className="accent-amber-400 cursor-pointer"
                />
                <span className="font-mono font-bold text-amber-400">{prompterSpeed}x</span>
              </div>

              <div className="flex items-center gap-3">
                <span>גודל גופן:</span>
                <input
                  type="range"
                  min="18"
                  max="42"
                  step="2"
                  value={prompterFontSize}
                  onChange={(e) => setPrompterFontSize(parseInt(e.target.value))}
                  className="accent-amber-400 cursor-pointer"
                />
                <span className="font-mono font-bold text-amber-400">{prompterFontSize}px</span>
              </div>
            </div>

            {/* The Scrolling Teleprompter Box */}
            <div
              ref={prompterContainerRef}
              style={{ fontSize: `${prompterFontSize}px` }}
              className="h-96 overflow-y-auto p-8 rounded-2xl bg-black border-2 border-stone-800 text-stone-100 font-hebrew font-bold leading-loose text-center select-none shadow-inner scroll-smooth"
              dir="rtl"
            >
              <div className="space-y-6 max-w-2xl mx-auto py-12">
                {prompterText.split('\n\n').map((paragraph, idx) => (
                  <p key={idx} className="hover:text-amber-300 transition-colors">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            {/* Direct Send to Lion Voice */}
            <div className="flex justify-between items-center pt-2">
              <button
                onClick={() => handleLionSpeakText(prompterText)}
                disabled={isProcessingAudio}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-amber-400/20 disabled:opacity-50"
              >
                <Crown className="w-4 h-4" />
                <span>הקרא את כל הטקסט הזה בקול האריה</span>
              </button>

              <button
                onClick={() => handleCopy(prompterText, 'prompter-copy')}
                className="text-xs text-amber-400 hover:text-white flex items-center gap-1.5 cursor-pointer font-hebrew"
              >
                {copiedId === 'prompter-copy' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>העתק תסריט</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEWPORT 3: LION'S ETERNAL MEMORY HUB */}
      {activeTab === 'memory' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#0d0d14] border border-amber-500/30 space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white font-hebrew flex items-center gap-2">
                  <Database className="w-5 h-5 text-amber-400" />
                  <span>ספר הזיכרון התמידי של האריה (Persistent Memory)</span>
                </h3>
                <p className="text-xs text-stone-400 font-hebrew" dir="rtl">
                  כל שיחה, רעיון, משפט וחוק נשמרים ישירות בדפדפן (localStorage) ולא יימחקו גם כשתסגור את האתר.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-mono font-bold">
                  {memories.length} רשומות בזיכרון
                </span>
                <button
                  onClick={() => {
                    if (confirm('האם אתה בטוח שברצונך לאפס את הזיכרון?')) {
                      setMemories([]);
                    }
                  }}
                  className="px-3 py-1 rounded-xl bg-stone-900 hover:bg-red-950/60 text-stone-400 hover:text-red-300 border border-stone-800 hover:border-red-500/40 text-xs transition-colors cursor-pointer"
                >
                  נקה זיכרון
                </button>
              </div>
            </div>

            {/* Memory List */}
            <div className="space-y-3 font-hebrew" dir="rtl">
              {memories.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border transition-all flex items-start justify-between gap-4 ${
                    item.isPinned
                      ? 'bg-amber-950/20 border-amber-500/50 shadow-md shadow-amber-500/10'
                      : 'bg-stone-950/80 border-stone-800'
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`font-bold ${
                          item.speaker === 'lion' ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {item.speaker === 'lion' ? '🦁 מלך האריות' : '👤 אתה'}
                      </span>
                      <span className="text-stone-400 text-[11px] font-mono">• {item.timestamp}</span>
                      {item.isPinned && (
                        <span className="text-[10px] bg-amber-400/20 text-amber-300 px-1.5 py-0.2 rounded border border-amber-400/30">
                          נעוץ בזיכרון
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-stone-200 leading-relaxed">{item.text}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleTogglePinMemory(item.id)}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        item.isPinned
                          ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                          : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-white'
                      }`}
                      title={item.isPinned ? 'בטל נעיצה' : 'נעץ בזיכרון'}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleLionSpeakText(item.text.replace(/\[הושמע בקול האריה\]:\s*״?/, '').replace(/״$/, ''))}
                      className="p-1.5 rounded-lg bg-stone-900 text-stone-300 hover:text-amber-400 hover:bg-stone-800 border border-stone-800 transition-colors cursor-pointer"
                      title="הקרא שוב בקול האריה"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>

                    <button
                      onClick={() => handleDeleteMemory(item.id)}
                      className="p-1.5 rounded-lg bg-stone-900 text-stone-400 hover:text-red-400 hover:bg-stone-800 border border-stone-800 transition-colors cursor-pointer"
                      title="מחק רשומה"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEWPORT 4: IDLE MOVEMENT & TIKTOK LIVE STUDIO ARCHITECTURE */}
      {activeTab === 'architecture' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-gradient-to-br from-stone-900 via-[#101018] to-stone-950 border border-amber-500/30 space-y-6 shadow-xl">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold mb-2">
                <Sliders className="w-3.5 h-3.5" />
                <span>ארכיטקטורת תנועת IDOL וחיבור ל-TikTok Live Studio</span>
              </div>
              <h3 className="text-xl font-bold text-white font-hebrew">
                איך הופכים את האריה לדמות חיה ב-TikTok Live Studio ו-OBS?
              </h3>
              <p className="text-xs text-stone-300 font-hebrew" dir="rtl">
                הנה ההסבר המדויק על אופן פעולת תנועת ה-IDOL, סנכרון השפתיים (Lip-sync), והחיבור למצלמה וירטואלית.
              </p>
            </div>

            {/* 3 Architecture Blocks */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-hebrew" dir="rtl">
              {/* Block 1 */}
              <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs">
                  01
                </div>
                <h4 className="text-sm font-bold text-white">תנועת IDOL (מנוחה ונשימה)</h4>
                <p className="text-xs text-stone-300 leading-relaxed">
                  תנועת ה-IDOL היא לופ וידאו מושלם (Seamless Loop) של 3-5 שניות: נשימת חזה כבדה, עשן סיגר שמתמר בקצב אחיד, ומצמוץ עדין. הדמות תמיד חיה ונושמת, אף פעם לא קפואה כתמונה.
                </p>
              </div>

              {/* Block 2 */}
              <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs">
                  02
                </div>
                <h4 className="text-sm font-bold text-white">מעבר לדיבור (Talking State)</h4>
                <p className="text-xs text-stone-300 leading-relaxed">
                  ברגע שאתה מדבר או שהאריה מדבר, מערכת ה-Audio Reactive מזהה את עוצמת גלי הקול (Decibels) ומפעילה שכבת תנועת לסת (Visemes / Jaw Open) מסונכרנת בדיוק לתדרי הבס של Fenrir.
                </p>
              </div>

              {/* Block 3 */}
              <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs">
                  03
                </div>
                <h4 className="text-sm font-bold text-white">חיבור ל-TikTok Live Studio</h4>
                <p className="text-xs text-stone-300 leading-relaxed">
                  משתמשים ב-OBS Virtual Camera או ב-Browser Source ב-TikTok Live Studio. האולפן שבנינו פה מספק את הפיד הישיר ב-Full HD שמוקרן על המסך שלך בשידור חי!
                </p>
              </div>
            </div>

            {/* Quick Setup Checklist */}
            <div className="p-4 rounded-xl bg-stone-950 border border-amber-500/20 space-y-3 font-hebrew text-xs" dir="rtl">
              <span className="font-bold text-amber-300 block">
                📋 צעדי החיבור המומלצים לשידור לייב:
              </span>
              <ul className="space-y-1.5 text-stone-300 list-disc list-inside">
                <li>פתח את מסך ה-Live Studio בלשונית נפרדת במסך מלא (F11).</li>
                <li>ב-TikTok Live Studio או OBS, הוסף <strong>Window Capture</strong> ובחר בחלון האולפן.</li>
                <li>בחר ״חיתוך אנכי 9:16״ על חלון הווידאו של האריה.</li>
                <li>הפעל את המיקרופון החי — כל מילה שתגיד, האריה יענה ויקריא בקולו הבס המהפנט!</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
