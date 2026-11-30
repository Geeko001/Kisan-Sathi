import { useEffect, useRef, useState, useTransition } from 'react';
import { Mic, Send, Square, Volume2 } from 'lucide-react';

import { Card, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import { useLang, useT } from '../../i18n/Language';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
];

function pickMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const m of MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      /* ignore */
    }
  }
  return '';
}

function filenameFor(mime: string): string {
  if (mime.includes('ogg')) return 'audio.ogg';
  if (mime.includes('mp4')) return 'audio.mp4';
  return 'audio.webm';
}

/**
 * Voice assistant. **Simple mic toggle** → records audio in the browser → sends
 * audio to the Rust backend `/api/transcribe` (Groq Whisper) → transcript is fed
 * into the existing AI pipeline `/api/assistant/message`. Text fallback always.
 * Honest NOT_CONFIGURED / PROVIDER_ERROR; no fake transcripts; no audio stored.
 */
export function AskPage() {
  const t = useT();
  const { lang } = useLang();
  const speechLang = lang === 'en' ? 'en-IN' : 'hi-IN';

  const [supported, setSupported] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [, startTransition] = useTransition();

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const idRef = useRef(0);
  const nextId = () => `m${++idRef.current}`;

  useEffect(() => {
    setSupported(
      typeof navigator !== 'undefined' &&
        !!navigator.mediaDevices?.getUserMedia &&
        typeof MediaRecorder !== 'undefined',
    );
    api
      .assistantStatus()
      .then((s) => setAiConfigured(s.ai_configured))
      .catch(() => setAiConfigured(false));
  }, []);

  // Stop mic + release tracks on unmount.
  useEffect(() => {
    return () => {
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore */
      }
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  function stopTracks() {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  }

  async function send(textRaw: string) {
    const text = textRaw.trim();
    if (!text || sending) return;
    setSending(true);
    setNotice(null);
    startTransition(() => setMessages((m) => [...m, { id: nextId(), role: 'user', content: text }]));
    setInput('');
    try {
      const res = await api.assistantMessage(text, sessionId, speechLang);
      setSessionId(res.session_id);
      startTransition(() => setMessages((m) => [...m, { id: nextId(), role: 'assistant', content: res.reply }]));
      if (speakReplies && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(res.reply);
        u.lang = speechLang;
        window.speechSynthesis.speak(u);
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NOT_CONFIGURED') {
        setNotice(t('ask.ai.notconfigured2') + ' — ' + err.message);
      } else {
        setNotice(err instanceof ApiError ? err.message : t('ask.no.reply'));
      }
    } finally {
      setSending(false);
    }
  }

  async function finishRecording(mimeType: string) {
    stopTracks();
    recorderRef.current = null;
    const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
    chunksRef.current = [];
    if (!blob.size) {
      setNotice(t('ask.voice.failed'));
      return;
    }
    setTranscribing(true);
    setNotice(null);
    try {
      const res = await api.transcribe(blob, {
        filename: filenameFor(mimeType),
        language: speechLang === 'en-IN' ? 'en' : 'hi',
      });
      const text = (res.text ?? '').trim();
      if (!text) {
        setNotice(t('ask.voice.failed'));
        return;
      }
      await send(text);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NOT_CONFIGURED') {
        setNotice(t('ask.voice.notconfigured'));
      } else {
        setNotice(err instanceof ApiError ? err.message : t('ask.voice.failed'));
      }
    } finally {
      setTranscribing(false);
    }
  }

  async function toggleListening() {
    setNotice(null);
    if (listening) {
      // stop -> onstop fires -> finishRecording
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore */
      }
      setListening(false);
      return;
    }
    if (!supported) {
      setNotice(t('ask.no.voice.short'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMime();
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => void finishRecording(rec.mimeType || mimeType);
      recorderRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setNotice(t('ask.mic.err'));
      setListening(false);
      stopTracks();
    }
  }

  return (
    <Page title={t('ask.title')} subtitle={t('ask.subtitle')}>
      <Card>
        <div className="row" style={{ marginBottom: '0.5rem' }}>
          <button
            type="button"
            className={listening ? 'btn btn-recording' : 'btn'}
            onClick={() => void toggleListening()}
            disabled={!supported || transcribing || sending}
            aria-pressed={listening}
            aria-label={listening ? t('ask.stop') : t('ask.speak')}
          >
            {listening ? (
              <>
                <Square aria-hidden="true" className="icon icon-sm" /> {t('ask.stop')}
              </>
            ) : (
              <>
                <Mic aria-hidden="true" className="icon icon-sm" /> {t('ask.speak')}
              </>
            )}
          </button>
          {!supported ? <span className="muted small">{t('ask.no.voice')}</span> : null}
          {transcribing ? <span className="muted small" role="status">{t('ask.transcribing')}</span> : null}
          {'speechSynthesis' in window ? (
            <label className="small" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <input type="checkbox" checked={speakReplies} onChange={(e) => setSpeakReplies(e.target.checked)} />
              <Volume2 aria-hidden="true" className="icon icon-sm" /> {t('ask.speak.replies')}
            </label>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <div className="row">
            <label className="sr-only" htmlFor="ask-input">
              {t('ask.input.aria')}
            </label>
            <input
              id="ask-input"
              className="input"
              name="message"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('ask.input.placeholder')}
              maxLength={4000}
              autoComplete="off"
              enterKeyHint="send"
            />
            <button type="submit" className="btn" disabled={sending || !input.trim()}>
              <Send aria-hidden="true" className="icon icon-sm" />
              {sending ? t('state.sending') : t('state.send')}
            </button>
          </div>
        </form>

        {aiConfigured === false ? (
          <p className="muted small" role="status">
            {t('ask.ai.notconfigured')}
          </p>
        ) : null}
        {notice ? (
          <p className="state state-error" role="alert">
            {notice}
          </p>
        ) : null}
      </Card>

      {messages.length ? (
        <Card>
          <div className="chat" aria-live="polite" role="log" aria-label={t('ask.chat')}>
            {messages.map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'chat-user' : 'chat-bot'}>
                <strong>{m.role === 'user' ? t('ask.you') : t('ask.bot')}:</strong> {m.content}
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </Page>
  );
}
