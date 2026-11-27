import { useEffect, useRef, useState } from 'react';

import { Card, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';

// Minimal Web Speech typings (browser SpeechRecognition; not in lib.dom).
interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number };
  resultIndex: number;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SRConstructor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SRConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: SRConstructor;
    webkitSpeechRecognition?: SRConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

/** Voice assistant (P1): browser speech→text + text fallback; only text goes to backend. */
export function AskPage() {
  const [supported, setSupported] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [speakReplies, setSpeakReplies] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
    api
      .assistantStatus()
      .then((s) => setAiConfigured(s.ai_configured))
      .catch(() => setAiConfigured(false));
  }, []);

  function toggleListening() {
    setNotice(null);
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setNotice('इस ब्राउज़र में आवाज़ पहचान नहीं चलती — टाइप करके पूछें।');
      return;
    }
    const rec = new Ctor();
    rec.lang = 'hi-IN'; // Hindi-first
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let finalText = '';
      let interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        // `isFinal` exists on real results; guard defensively.
        if ((r as unknown as { isFinal?: boolean }).isFinal === false) interim += r[0].transcript;
        else finalText += r[0].transcript;
      }
      setTranscript((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      setNotice(`आवाज़ त्रुटि: ${e.error ?? 'unknown'} — टाइप करके पूछें।`);
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setNotice('माइक्रोफ़ोन नहीं खुल पाया — अनुमति दें या टाइप करें।');
      setListening(false);
    }
  }

  async function send(textRaw: string) {
    const text = textRaw.trim();
    if (!text || sending) return;
    setSending(true);
    setNotice(null);
    recognitionRef.current?.stop();
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setInput('');
    setTranscript('');
    try {
      const res = await api.assistantMessage(text, sessionId, 'hi-IN');
      setSessionId(res.session_id);
      setMessages((m) => [...m, { role: 'assistant', content: res.reply }]);
      if (speakReplies && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(res.reply);
        u.lang = 'hi-IN';
        window.speechSynthesis.speak(u);
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NOT_CONFIGURED') {
        setNotice('AI सहायक कॉन्फ़िगर नहीं है — ' + err.message);
      } else {
        setNotice(err instanceof ApiError ? err.message : 'जवाब नहीं मिल पाया');
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Page title="बोलकर पूछें · Ask" subtitle="हिंदी में बोलें या टाइप करें — केवल टेक्स्ट भेजा जाता है, आवाज़ नहीं।">
      <Card>
        <div className="row" style={{ marginBottom: '0.5rem' }}>
          <button
            type="button"
            className={listening ? 'btn btn-recording' : 'btn'}
            onClick={toggleListening}
            disabled={!supported}
            aria-pressed={listening}
          >
            {listening ? '⏹ रोकें' : '🎤 बोलें'}
          </button>
          {!supported ? <span className="muted small">इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं।</span> : null}
          {'speechSynthesis' in window ? (
            <label className="small" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <input type="checkbox" checked={speakReplies} onChange={(e) => setSpeakReplies(e.target.checked)} />
              जवाब बोलकर सुनाएँ
            </label>
          ) : null}
        </div>

        {transcript ? <p className="muted small">📝 {transcript}</p> : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(transcript || input);
          }}
        >
          <div className="row">
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={transcript ? transcript : 'टाइप करें या बोलें…'}
              maxLength={4000}
              aria-label="संदेश"
            />
            <button type="submit" className="btn" disabled={sending || (!input.trim() && !transcript.trim())}>
              {sending ? '…' : 'भेजें'}
            </button>
          </div>
        </form>

        {aiConfigured === false ? (
          <p className="muted small" role="status">
            AI प्रोवाइडर कॉन्फ़िगर नहीं है — आवाज़/टाइपिंग चलेगी, लेकिन जवाब आने के लिए सर्वर पर AI की ज़रूरत है। कोई नकली जवाब नहीं।
          </p>
        ) : null}
        {notice ? <p className="state state-error" role="alert">{notice}</p> : null}
      </Card>

      {messages.length ? (
        <Card>
          <div className="chat" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'chat-user' : 'chat-bot'}>
                <strong>{m.role === 'user' ? 'आप' : 'किसान साथी'}:</strong> {m.content}
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </Page>
  );
}
