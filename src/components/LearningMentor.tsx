import React, { useCallback, useState, useRef, useEffect } from 'react';
import { DidacticLevel } from '../types';
import { fetchGeminiStream, MentorSource } from '../lib/geminiStream';
import {
  MentorChoice,
  MentorQuestAction,
  choiceReplyText,
  enrichAssistantMessage,
  parseMentorMessage,
  stripStreamingMentorText,
} from '../lib/mentorActions';
import MentorMessageExtras from './MentorMessageExtras';
import MentorCodeSandbox from './MentorCodeSandbox';
import { ComprehensionQuest } from '../hooks/useLearnerProfile';
import { getMentorPresenceLine } from '../lib/mentorPresence';
import {
  PassiveVoiceSignal,
  buildPassiveSignalPrompt,
  detectPassiveVoiceSignal,
} from '../lib/voiceSignals';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  choices?: MentorChoice[];
  actions?: MentorQuestAction[];
  allowShortGreeting?: boolean;
  parsed?: boolean;
  source?: MentorSource;
}

type SendMessageOptions = {
  systemContext?: string;
  voice?: boolean;
  resumeVoice?: boolean;
};

export interface MentorExternalRequest {
  id: number;
  text: string;
  systemContext?: string;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> & { [index: number]: { isFinal: boolean; [index: number]: { transcript: string } } } }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

const SPOKEN_REPLIES_KEY = 'aissistant-spoken-replies-v2';
const VOICE_CONVERSATION_KEY = 'aissistant-voice-conversation-v2';

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

function getPreferredFrenchVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const frenchVoices = voices.filter((voice) => /^fr(-|_)?/i.test(voice.lang));
  if (!frenchVoices.length) return null;
  const preferred = frenchVoices.find((voice) =>
    /google|microsoft|denise|henri|thomas|audrey|amelie/i.test(voice.name)
  );
  return preferred ?? frenchVoices[0] ?? null;
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' petit exemple de code affiche dans le chat. ')
    .replace(/\n---\nQUETES:[\s\S]*$/i, '')
    .replace(/[*_`>#-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 900);
}

/** Petit badge indiquant si la réponse vient du LLM en direct ou d'un script local. */
function SourceBadge({ source }: { source: MentorSource }) {
  if (!source) return null;
  const isLlm = source === 'gemini' || source === 'openrouter';
  const providerLabel = source === 'openrouter' ? 'OpenRouter' : 'Gemini';
  const title = isLlm
    ? `Reponse generee en direct par le modele (${providerLabel}).`
    : source === 'offline'
      ? 'Reponse de secours locale : aucune cle LLM configuree.'
      : "Reponse de secours locale : l'appel au modele a echoue.";
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
        isLlm
          ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-700/40'
          : 'bg-amber-900/40 text-amber-300 border border-amber-700/40'
      }`}
    >
      <span className="material-symbols-outlined text-[10px]">
        {isLlm ? 'smart_toy' : 'terminal'}
      </span>
      {isLlm ? `IA - ${providerLabel}` : 'Script local'}
    </span>
  );
}

interface LearningMentorProps {
  activeCode: string;
  activeFile: string;
  activeError: string | null;
  didacticLevel: DidacticLevel;
  missionHint?: string;
  missionTitle?: string;
  onAcceptQuest?: (label: string, task: string) => void;
  onApplySandbox?: (snippet: string) => void;
  errorHelpTrigger?: number;
  onLlmLogged?: () => void;
  className?: string;
  showHeader?: boolean;
  learnerContext?: string;
  comprehensionQuest?: ComprehensionQuest | null;
  onAcceptComprehensionQuest?: () => void;
  onDismissComprehensionQuest?: () => void;
  externalRequest?: MentorExternalRequest | null;
}

export default function LearningMentor({
  activeCode,
  activeFile,
  activeError,
  didacticLevel,
  missionHint,
  missionTitle,
  onAcceptQuest,
  onApplySandbox,
  errorHelpTrigger = 0,
  onLlmLogged,
  className = '',
  showHeader = true,
  learnerContext,
  comprehensionQuest,
  onAcceptComprehensionQuest,
  onDismissComprehensionQuest,
  externalRequest,
}: LearningMentorProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Je suis votre mentor. Posez une question ici — ou ouvrez le bac à sable pour essayer du code sans toucher l\'éditeur.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [presenceLine, setPresenceLine] = useState('');
  const [showPresenceLines, setShowPresenceLines] = useState(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('aissistant-presence-lines') !== '0';
  });
  const [voiceSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const [passiveListening, setPassiveListening] = useState(false);
  const [passiveSignal, setPassiveSignal] = useState<PassiveVoiceSignal | null>(null);
  const [speechSupported] = useState(() => typeof window !== 'undefined' && 'speechSynthesis' in window);
  const [spokenReplies, setSpokenReplies] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SPOKEN_REPLIES_KEY) === '1';
  });
  const [voiceConversation, setVoiceConversation] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(VOICE_CONVERSATION_KEY) === '1';
  });
  const [speaking, setSpeaking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceTranscriptRef = useRef('');
  const passiveListeningRef = useRef(false);
  const voiceConversationRef = useRef(voiceConversation);
  const voiceCancelledRef = useRef(false);
  const voiceErrorRef = useRef(false);
  const loadingRef = useRef(loading);
  const externalRequestHandledRef = useRef<number | null>(null);
  const activeAnswerControllerRef = useRef<AbortController | null>(null);
  const startVoiceInputRef = useRef<() => void>(() => {});

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    voiceConversationRef.current = voiceConversation;
  }, [voiceConversation]);

  useEffect(() => {
    passiveListeningRef.current = passiveListening;
  }, [passiveListening]);

  const stopSpeaking = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      activeAnswerControllerRef.current?.abort();
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const speakAssistantText = useCallback(
    (
      text: string,
      options: { force?: boolean; resumeAfter?: boolean } = {}
    ): boolean => {
      if (
        (!options.force && !spokenReplies) ||
        typeof window === 'undefined' ||
        !speechSupported
      ) {
        return false;
      }
      const spokenText = cleanTextForSpeech(text);
      if (!spokenText) return false;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      const voice = getPreferredFrenchVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = 'fr-FR';
      utterance.rate = 0.94;
      utterance.pitch = 0.92;
      utterance.onend = () => {
        setSpeaking(false);
        if (options.resumeAfter && voiceConversationRef.current) {
          window.setTimeout(() => startVoiceInputRef.current(), 220);
        }
      };
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [speechSupported, spokenReplies]
  );

  const toggleSpokenReplies = () => {
    if (!speechSupported) {
      setVoiceNotice('Lecture vocale indisponible dans ce navigateur.');
      return;
    }
    if (speaking) {
      stopSpeaking();
      return;
    }
    setSpokenReplies((current) => {
      const next = !current;
      localStorage.setItem(SPOKEN_REPLIES_KEY, next ? '1' : '0');
      if (!next) stopSpeaking();
      if (next) setVoiceNotice('Lecture vocale active pour les prochaines reponses.');
      if (!next) setVoiceNotice('Lecture vocale coupee.');
      return next;
    });
  };

  const finalizeAssistant = (msgId: string, raw: string, allowShortGreeting: boolean) => {
    const parsed = parseMentorMessage(raw, { allowShortGreeting });
    setMessages((m) =>
      m.map((msg) =>
        msg.id === msgId
          ? {
              ...msg,
              text: parsed.body,
              choices: parsed.choices,
              actions: parsed.actions,
              allowShortGreeting,
              parsed: true,
            }
          : msg
      )
    );
    return parsed.body;
  };

  const handleChoice = (choice: MentorChoice) => {
    onAcceptQuest?.(choice.label, choice.description);
    sendMessage(choiceReplyText(choice));
  };

  const isAbortError = (err: unknown) => err instanceof Error && err.name === 'AbortError';

  const buildContext = (question: string, extra?: string) => {
    const parts = [question];
    if (learnerContext) parts.unshift(learnerContext);
    if (missionTitle) parts.unshift(`Mission en cours : « ${missionTitle} »`);
    if (missionHint) parts.unshift(`Consigne : ${missionHint}`);
    if (extra) parts.push(extra);
    return parts.join('\n');
  };

  const sendMessage = async (text: string, optionsOrContext?: string | SendMessageOptions) => {
    if (!text.trim() || loading) return;
    const options =
      typeof optionsOrContext === 'string'
        ? { systemContext: optionsOrContext }
        : optionsOrContext ?? {};

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, sender: 'user', text: text.trim() };
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setLoading(true);
    setVoiceNotice('');

    const assistantId = `a-${Date.now()}`;
    const controller = new AbortController();
    activeAnswerControllerRef.current?.abort();
    activeAnswerControllerRef.current = controller;
    setMessages((m) => [...m, { id: assistantId, sender: 'assistant', text: '' }]);

    const conversationTurn = messages.filter((m) => m.sender === 'user').length + 1;
    const allowShortGreeting = conversationTurn <= 1;
    setPresenceLine(
      getMentorPresenceLine({
        code: activeCode,
        error: activeError,
        question: text,
        concept: activeFile,
        mode: activeError ? 'error' : 'global',
      })
    );

    try {
      const question = buildContext(
        options.systemContext ? `${options.systemContext}\n\nQuestion : ${text.trim()}` : text.trim()
      );
      const full = await fetchGeminiStream(
        '/api/gemini/explain',
        {
          code: activeCode,
          error: activeError || '',
          level: didacticLevel,
          userQuestion: question,
          concept: activeFile,
          conversationTurn,
        },
        (delta) => {
          if (delta) setPresenceLine('');
          setMessages((m) =>
            m.map((msg) =>
              msg.id === assistantId ? { ...msg, text: stripStreamingMentorText(delta) } : msg
            )
          );
        },
        ({ source }) => {
          setMessages((m) =>
            m.map((msg) => (msg.id === assistantId ? { ...msg, source } : msg))
          );
        },
        { signal: controller.signal }
      );
      if (!full) {
        setMessages((m) =>
          m.map((msg) =>
            msg.id === assistantId ? { ...msg, text: 'Je ne peux pas répondre pour le moment.' } : msg
          )
        );
      } else {
        const spokenBody = finalizeAssistant(assistantId, full, allowShortGreeting);
        const shouldResumeVoice = Boolean((options.resumeVoice || options.voice) && voiceConversationRef.current);
        const didSpeak = speakAssistantText(spokenBody, {
          force: Boolean(options.voice),
          resumeAfter: shouldResumeVoice,
        });
        if (shouldResumeVoice && !didSpeak) {
          setVoiceNotice('Lecture vocale indisponible. Cliquez sur le micro pour continuer.');
        }
      }
      onLlmLogged?.();
    } catch (err) {
      const aborted = isAbortError(err);
      if (aborted) {
        setMessages((m) =>
          m.map((msg) =>
            msg.id === assistantId ? { ...msg, text: 'Reponse interrompue.' } : msg
          )
        );
        setVoiceNotice('Reponse interrompue.');
      } else {
      setMessages((m) =>
        m.map((msg) =>
          msg.id === assistantId
            ? { ...msg, text: 'Connexion indisponible. Réessayez dans un instant.' }
            : msg
        )
      );
      }
    } finally {
      setLoading(false);
      if (activeAnswerControllerRef.current === controller) {
        activeAnswerControllerRef.current = null;
      }
      setPresenceLine('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  useEffect(() => {
    if (!externalRequest) return;
    if (loading) return;
    if (externalRequestHandledRef.current === externalRequest.id) return;
    externalRequestHandledRef.current = externalRequest.id;
    sendMessage(externalRequest.text, {
      systemContext: externalRequest.systemContext,
    });
  }, [externalRequest, loading]);

  const abortCurrentAnswer = () => {
    activeAnswerControllerRef.current?.abort();
    stopSpeaking();
    setVoiceNotice('Reponse interrompue.');
  };

  const sendVoiceQuestion = (text: string) => {
    sendMessage(
      text,
      {
        systemContext:
          "Mode vocal : reponds plus court qu'a l'ecrit. Garde 3 a 5 phrases maximum, commence par le blocage concret, et propose une seule prochaine action si possible. Si l'eleve rale, garde uniquement l'information utile pour diagnostiquer le blocage.",
        voice: false,
        resumeVoice: false,
      }
    );
  };

  const startVoiceInput = () => {
    if (loadingRef.current || recognitionRef.current) return;
    const Recognition = getSpeechRecognitionCtor();
    if (!Recognition) {
      setVoiceNotice("La dictee vocale n'est pas disponible dans ce navigateur.");
      return;
    }

    stopSpeaking();
    setVoiceDraft('');
    setVoiceNotice('');
    voiceCancelledRef.current = false;
    voiceErrorRef.current = false;
    voiceTranscriptRef.current = '';

    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = 'fr-FR';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let nextTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        nextTranscript += event.results[i][0]?.transcript ?? '';
      }
      const cleaned = nextTranscript.trim();
      if (cleaned) {
        voiceTranscriptRef.current = cleaned;
        setVoiceDraft(cleaned);
        setInput(cleaned);
      }
    };

    recognition.onerror = (event) => {
      voiceErrorRef.current = true;
      setVoiceListening(false);
      setVoiceNotice(
        event.error === 'not-allowed'
          ? 'Micro bloque par le navigateur.'
          : "Je n'ai pas pu capter la question."
      );
    };

    recognition.onend = () => {
      setVoiceListening(false);
      recognitionRef.current = null;
      if (voiceCancelledRef.current || voiceErrorRef.current) {
        voiceCancelledRef.current = false;
        voiceErrorRef.current = false;
        return;
      }
      const finalText = voiceTranscriptRef.current.trim();
      if (!finalText) return;
      setVoiceDraft('');
      sendVoiceQuestion(finalText);
    };

    try {
      recognition.start();
      setVoiceListening(true);
    } catch {
      recognitionRef.current = null;
      setVoiceListening(false);
      setVoiceNotice('Le micro est deja utilise ou indisponible.');
    }
  };

  const stopVoiceInput = () => {
    recognitionRef.current?.stop();
    setVoiceListening(false);
  };

  const cancelVoiceInput = () => {
    voiceCancelledRef.current = true;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setVoiceListening(false);
    setVoiceDraft('');
  };

  const stopPassiveListening = () => {
    voiceCancelledRef.current = true;
    passiveListeningRef.current = false;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setPassiveListening(false);
    setVoiceDraft('');
  };

  const startPassiveListening = () => {
    if (loadingRef.current || recognitionRef.current) return;
    const Recognition = getSpeechRecognitionCtor();
    if (!Recognition) {
      setVoiceNotice("L'ecoute passive n'est pas disponible dans ce navigateur.");
      return;
    }

    stopSpeaking();
    setVoiceDraft('');
    setVoiceNotice('Ecoute passive active.');
    setPassiveSignal(null);
    voiceCancelledRef.current = false;
    voiceErrorRef.current = false;
    voiceTranscriptRef.current = '';

    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = 'fr-FR';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interimTranscript = '';
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0]?.transcript ?? '';
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      const interim = interimTranscript.trim();
      if (interim) setVoiceDraft(interim);

      const finalText = finalTranscript.trim();
      if (!finalText) return;
      const signal = detectPassiveVoiceSignal(finalText);
      if (!signal) return;

      setPassiveSignal(signal);
      setVoiceDraft('');
      setVoiceNotice(`Signal detecte : ${signal.label}`);
      stopPassiveListening();
    };

    recognition.onerror = (event) => {
      voiceErrorRef.current = true;
      setPassiveListening(false);
      setVoiceNotice(
        event.error === 'not-allowed'
          ? 'Micro bloque par le navigateur.'
          : "L'ecoute passive s'est arretee."
      );
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      if (voiceCancelledRef.current || voiceErrorRef.current) {
        voiceCancelledRef.current = false;
        voiceErrorRef.current = false;
        return;
      }
      setPassiveListening(false);
      setVoiceDraft('');
    };

    try {
      recognition.start();
      passiveListeningRef.current = true;
      setPassiveListening(true);
    } catch {
      recognitionRef.current = null;
      setPassiveListening(false);
      setVoiceNotice('Le micro est deja utilise ou indisponible.');
    }
  };

  startVoiceInputRef.current = startVoiceInput;

  const toggleVoiceConversation = () => {
    if (voiceConversation) {
      localStorage.setItem(VOICE_CONVERSATION_KEY, '0');
      setVoiceConversation(false);
      cancelVoiceInput();
      stopSpeaking();
      setVoiceNotice('Mode conversation arrete.');
      return;
    }

    if (passiveListeningRef.current) stopPassiveListening();
    localStorage.setItem(VOICE_CONVERSATION_KEY, '1');
    setVoiceConversation(true);
    setVoiceNotice('Mode micro actif. Les reponses restent ecrites.');
    startVoiceInputRef.current();
  };

  const togglePassiveListening = () => {
    if (passiveListening) {
      stopPassiveListening();
      setVoiceNotice('Ecoute passive arretee.');
      return;
    }
    if (voiceConversation) {
      localStorage.setItem(VOICE_CONVERSATION_KEY, '0');
      setVoiceConversation(false);
    }
    startPassiveListening();
  };

  const analyzePassiveSignal = () => {
    if (!passiveSignal || loading) return;
    const signal = passiveSignal;
    setPassiveSignal(null);
    sendMessage(signal.summary, {
      systemContext: buildPassiveSignalPrompt(signal),
    });
  };

  const askAboutError = () => {
    if (!activeError) return;
    sendMessage(
      'Aide-moi à comprendre cette erreur et à trouver la correction moi-même.',
      `Mode coach d'erreur : NE DONNE PAS la correction complète. Pose des questions socratiques et des indices progressifs pour l'erreur : ${activeError}. Guide l'élève niveau ${didacticLevel}/3.`
    );
  };

  useEffect(() => {
    if (!errorHelpTrigger || !activeError) return;
    askAboutError();
  }, [errorHelpTrigger]);

  const showVoiceStatus =
    passiveListening ||
    passiveSignal ||
    voiceConversation ||
    speaking ||
    voiceListening ||
    voiceDraft ||
    voiceNotice;
  const voiceStatusText = voiceListening
    ? voiceDraft || "J'ecoute votre question..."
    : passiveListening
      ? voiceDraft || 'Ecoute passive active...'
      : passiveSignal
        ? `Signal detecte : ${passiveSignal.label}`
    : voiceNotice ||
      (speaking
        ? 'Lecture de la reponse...'
        : loading && voiceConversation
          ? 'Reponse en cours...'
            : voiceConversation
              ? 'Mode micro actif. Reponses ecrites.'
              : !voiceSupported
                ? 'Dictee vocale non disponible dans ce navigateur.'
                : !speechSupported
                ? 'Lecture vocale non disponible dans ce navigateur.'
                : '');
  const voiceStatusIcon = voiceListening
    ? 'graphic_eq'
    : passiveListening || passiveSignal
      ? 'hearing'
    : speaking
      ? 'volume_up'
      : voiceConversation
        ? 'record_voice_over'
        : voiceSupported
          ? 'graphic_eq'
          : 'mic_off';

  return (
    <section className={`ui-surface--dark flex flex-col rounded-xl border border-[#2d2d2d] bg-[#131415] overflow-hidden min-h-[220px] ${className}`}>
      {showHeader && (
        <div className="px-3 py-2 border-b border-[#2d2d2d] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-purple-400 text-[16px]">forum</span>
            <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">Mentor</span>
          </div>
          <span className="text-[9px] text-gray-500">Niv. {didacticLevel}</span>
        </div>
      )}

      {activeError && (
        <button
          type="button"
          onClick={askAboutError}
          disabled={loading}
          className="ui-skeuo-btn ui-skeuo-btn--block ui-skeuo-btn--sm ui-skeuo-btn--warm mx-2 mt-2"
        >
          <span className="material-symbols-outlined text-[13px]">error</span>
          Aide sur l'erreur (sans spoiler)
        </button>
      )}

      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-2 min-h-0">
        {messages.map((msg, idx) => {
          const isLastAssistant =
            msg.sender === 'assistant' &&
            !messages.slice(idx + 1).some((m) => m.sender === 'assistant');
          const isStreaming = loading && isLastAssistant && !msg.parsed;
          const enriched =
            msg.sender === 'assistant' && !isStreaming ? enrichAssistantMessage(msg) : msg;
          const displayText =
            isStreaming && msg.sender === 'assistant'
              ? stripStreamingMentorText(msg.text)
              : enriched.text;
          const displayChoices = isStreaming ? undefined : enriched.choices;
          const displayActions = isStreaming ? undefined : enriched.actions;
          return (
            <div
              key={msg.id}
              className={`flex flex-col gap-1 max-w-[95%] ${
                enriched.sender === 'user' ? 'self-end items-end' : 'self-start items-start'
              }`}
            >
              <div
                className={`text-[11px] leading-relaxed px-2.5 py-2 rounded-lg font-sans whitespace-pre-wrap ${
                  enriched.sender === 'user'
                    ? 'bg-purple-900/40 text-purple-100 max-w-[90%]'
                    : 'bg-[#212328] text-gray-300 border border-gray-800 max-w-[95%]'
                }`}
              >
                {displayText}
              </div>
              {enriched.sender === 'assistant' && !isStreaming && msg.source && (
                <SourceBadge source={msg.source} />
              )}
              {enriched.sender === 'assistant' && (
                <MentorMessageExtras
                  choices={displayChoices}
                  actions={displayActions}
                  interactive={isLastAssistant && !loading && !isStreaming}
                  surface="dark"
                  onChoice={handleChoice}
                  onQuest={onAcceptQuest}
                />
              )}
            </div>
          );
        })}
        {loading && !messages.some((m) => m.sender === 'assistant' && m.text) && (
          <div className="text-[10px] text-gray-500 flex items-start gap-1 px-2">
            <span className="material-symbols-outlined text-sm animate-spin mt-[1px]">autorenew</span>
            <span>{showPresenceLines && presenceLine ? presenceLine : 'Reflexion...'}</span>
            {showPresenceLines && (
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('aissistant-presence-lines', '0');
                  setShowPresenceLines(false);
                }}
                className="ml-1 text-[9px] text-gray-600 hover:text-gray-300 bg-transparent border-none p-0 cursor-pointer underline"
              >
                masquer
              </button>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <MentorCodeSandbox
        mainCode={activeCode}
        surface="dark"
        onApply={onApplySandbox}
        disabled={loading}
      />

      {comprehensionQuest && (
        <div className="mx-2 mb-2 rounded-lg border border-cyan-700/40 bg-cyan-950/20 px-2.5 py-2">
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-[15px] text-cyan-300 mt-0.5">psychology_alt</span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold text-cyan-200 uppercase tracking-wide">
                {comprehensionQuest.title}
              </p>
              <p className="text-[11px] text-gray-300 leading-relaxed mt-0.5">
                {comprehensionQuest.prompt}
              </p>
              <div className="flex gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={onAcceptComprehensionQuest}
                  className="ui-skeuo-btn ui-skeuo-btn--sm"
                >
                  {comprehensionQuest.acceptText}
                </button>
                <button
                  type="button"
                  onClick={onDismissComprehensionQuest}
                  className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--ghost"
                >
                  Plus tard
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="p-2 border-t border-[#2d2d2d] flex flex-wrap gap-1 flex-shrink-0">
        <button
          type="button"
          disabled={loading}
          onClick={() => sendMessage('Explique-moi ce fichier comme à un débutant, sans me donner de code à copier.')}
          className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--ghost"
        >
          Comprendre le fichier
        </button>
        {missionHint && (
          <button
            type="button"
            disabled={loading}
            onClick={() => sendMessage(`Indice sur ma mission actuelle : ${missionHint}`)}
            className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--ghost"
          >
            Indice mission
          </button>
        )}
      </div>

      {showVoiceStatus && (
        <div className="voice-mentor-status mx-2 mb-2">
          <span className={`material-symbols-outlined text-[13px] ${voiceListening ? 'animate-pulse text-cyan-300' : 'text-gray-500'}`}>
            {voiceStatusIcon}
          </span>
          <span className="min-w-0 truncate">
            {voiceStatusText}
          </span>
        </div>
      )}

      {passiveSignal && (
        <div className="passive-signal-card mx-2 mb-2">
          <div className="min-w-0 flex-1">
            <p className="passive-signal-card__label">{passiveSignal.label}</p>
            <p className="passive-signal-card__text">{passiveSignal.transcript}</p>
          </div>
          <div className="passive-signal-card__actions">
            <button
              type="button"
              disabled={loading}
              onClick={analyzePassiveSignal}
              className="ui-skeuo-btn ui-skeuo-btn--sm"
            >
              Analyser
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => setPassiveSignal(null)}
              className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--ghost"
            >
              Ignorer
            </button>
          </div>
        </div>
      )}

      <div className="voice-mentor-tools mx-2 mb-1">
        <button
          type="button"
          disabled={!voiceSupported || (loading && !passiveListening)}
          onClick={togglePassiveListening}
          title={passiveListening ? 'Arreter l ecoute passive' : 'Ecoute passive'}
          aria-label={passiveListening ? 'Arreter l ecoute passive' : 'Ecoute passive'}
          className={`voice-mentor-btn ${passiveListening ? 'voice-mentor-btn--passive' : ''}`}
        >
          <span className="material-symbols-outlined text-[16px]">hearing</span>
        </button>
        <button
          type="button"
          disabled={!voiceSupported || passiveListening}
          onClick={toggleVoiceConversation}
          title={voiceConversation ? 'Quitter le mode micro continu' : 'Mode micro continu sans lecture vocale'}
          aria-label={voiceConversation ? 'Quitter le mode micro continu' : 'Mode micro continu sans lecture vocale'}
          className={`voice-mentor-btn ${voiceConversation ? 'voice-mentor-btn--conversation' : ''}`}
        >
          <span className="material-symbols-outlined text-[16px]">record_voice_over</span>
        </button>
        <button
          type="button"
          disabled={loading || !voiceSupported || passiveListening}
          onClick={voiceListening ? stopVoiceInput : startVoiceInput}
          title={voiceSupported ? (voiceListening ? 'Arreter la dictee' : 'Dicter une question') : 'Dictee non disponible'}
          aria-label={voiceSupported ? (voiceListening ? 'Arreter la dictee' : 'Dicter une question') : 'Dictee non disponible'}
          className={`voice-mentor-btn ${voiceListening ? 'voice-mentor-btn--listening' : ''}`}
        >
          <span className="material-symbols-outlined text-[16px]">
            {voiceListening ? 'stop_circle' : 'mic'}
          </span>
        </button>
        <button
          type="button"
          disabled={!speechSupported}
          onClick={toggleSpokenReplies}
          title={speaking ? 'Arreter la lecture' : spokenReplies ? 'Desactiver les reponses lues' : 'Lire les prochaines reponses'}
          aria-label={speaking ? 'Arreter la lecture' : spokenReplies ? 'Desactiver les reponses lues' : 'Lire les prochaines reponses'}
          className={`voice-mentor-btn ${spokenReplies ? 'voice-mentor-btn--speaker' : ''}`}
        >
          <span className="material-symbols-outlined text-[16px]">
            {speaking ? 'stop_circle' : spokenReplies ? 'volume_up' : 'volume_off'}
          </span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="voice-mentor-form p-2 pt-0 flex gap-1 flex-shrink-0 min-w-0">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="Votre question…"
          className="min-w-0 flex-1 text-[11px] bg-[#1e2025] border border-[#333] rounded-lg px-2 py-1.5 text-gray-200 focus:outline-none focus:border-[#4a8fd4] placeholder-gray-600"
        />
        <button
          type={loading ? 'button' : 'submit'}
          onClick={loading ? abortCurrentAnswer : undefined}
          disabled={!loading && !input.trim()}
          className="ui-skeuo-btn ui-skeuo-btn--sm px-3 flex-shrink-0"
          title={loading ? 'Interrompre la reponse' : 'Envoyer'}
          aria-label={loading ? 'Interrompre la reponse' : 'Envoyer'}
        >
          <span className="material-symbols-outlined text-[16px]">{loading ? 'stop' : 'send'}</span>
        </button>
      </form>
    </section>
  );
}
