import type { AiLanguageMode } from '../../types/domain';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence?: number;
}

interface BrowserSpeechRecognitionResult {
  [index:number]: BrowserSpeechRecognitionAlternative;
  length:number;
  isFinal?: boolean;
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function resolveSpeechLangTag(mode: AiLanguageMode): string {
  if (mode === 'te') return 'te-IN';
  return 'en-IN';
}

export function startVoiceRecognition(params: {
  languageMode: AiLanguageMode;
  onTranscript: (text: string) => void;
  onInterim?: (pending:boolean)=>void;
  onAlternatives?: (items:BrowserSpeechRecognitionAlternative[])=>void;
  silenceMs?: number;
  maxDurationMs?:30000|60000;
  mixedLocale?: 'te-IN'|'en-IN';
  onError: (message: string) => void;
  onEnd?: () => void;
}): (() => void) | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    params.onError(
      'Voice recognition is not supported in this browser. Type your English or Telugu command directly.'
    );
    return null;
  }

  let active=true;
  let session: BrowserSpeechRecognitionInstance | undefined;
  let retries=0;
  let committed='';
  let partial=false;
  let silence:ReturnType<typeof setTimeout>;
  let restart:ReturnType<typeof setTimeout>;
  const hardLimit=setTimeout(finish,params.maxDurationMs===60000?60000:30000);
  let previousResult=0;
  let pauseEstimate=0;
  function finish() {
    if (!active) return;
    active=false;
    clearTimeout(silence);
    clearTimeout(hardLimit);
    clearTimeout(restart);
    document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('pagehide',finish);
    try { if (session?.abort) session.abort(); else session?.stop(); } catch { /* already closed */ }
    params.onEnd?.();
  }
  function visibility() { if(document.hidden) finish(); }
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',finish);
  function listen() {
    if (!active || !Ctor) return;
    const rec=new Ctor();
    session=rec;
    const current=()=>active && session===rec;
    rec.lang=params.languageMode==='mixed'?params.mixedLocale??'en-IN':resolveSpeechLangTag(params.languageMode);
    rec.interimResults=true;
    rec.maxAlternatives=3;
    rec.continuous=true;
    let finalText='';
    rec.onresult=event=>{
      if (!current()) return;
      const results=Array.from(event.results).filter(r=>r[0]?.transcript);
      partial=results.some(r=>r.isFinal===false);
      params.onInterim?.(partial);
      const join=(parts:BrowserSpeechRecognitionResult[])=>[committed,...parts.map(r=>r[0].transcript.trim())].filter(Boolean).join(' ');
      finalText=join(results.filter(r=>r.isFinal!==false));
      const full=join(results);
      if (full) params.onTranscript(full);
      const last=results.at(-1);
      if (last) params.onAlternatives?.(Array.from(last).map(a=>({
        transcript:[join(results.slice(0,-1)),a.transcript].join(' ').trim(),confidence:a.confidence
      })));
      clearTimeout(silence);
      const now=performance.now();
      if(previousResult>0) pauseEstimate=Math.max(pauseEstimate*.75,now-previousResult);
      previousResult=now;
      const thinking=/(?:\b(?:umm+|uh+|actually|ante|and|or|except|not)|అంటే|మరి)[, ]*$/i.test(full);
      const adaptive=Math.max(params.silenceMs??4500,thinking?8000:0,partial?6000:0,pauseEstimate*1.5);
      silence=setTimeout(finish,Math.max(1500,Math.min(10000,adaptive)));
    };
    rec.onerror=e=>{
      if (!current()) return;
      if (e.error==='no-speech' && retries<2) return;
      params.onError('Voice capture error: '+(e.error||'microphone unavailable'));
      finish();
    };
    rec.onend=()=>{
      if (!current()) return;
      if(partial&&!finalText){
        params.onError('Speech ended mid-phrase. Check the incomplete transcript or type the correction.');
        finish();
        return;
      }
      partial=false;
      session=undefined;
      committed=finalText || committed;
      if (++retries<=2) restart=setTimeout(listen,250);
      else finish();
    };
    try {rec.start();} catch {params.onError('Microphone could not start. Check permission or type instead.');finish();}
  }
  listen();
  return finish;
}

export function speakAiSummary(text: string, languageMode: AiLanguageMode, state?:(active:boolean)=>void): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const clean = text.trim();
  if (!clean) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  const containsTelugu = /[\u0C00-\u0C7F]/.test(clean);
  utterance.lang = containsTelugu || languageMode === 'te' ? 'te-IN' : 'en-IN';
  utterance.rate = 1.0;
  utterance.onstart=()=>state?.(true);
  utterance.onend=utterance.onerror=()=>state?.(false);
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeakingAiSummary(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}
