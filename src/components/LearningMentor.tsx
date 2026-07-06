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
import MentorMarkdown from './MentorMarkdown';
import { ComprehensionQuest } from '../hooks/useLearnerProfile';
import { getMentorPresenceLine } from '../lib/mentorPresence';
import {
  PassiveVoiceSignal,
  buildPassiveSignalPrompt,
  detectPassiveVoiceSignal,
} from '../lib/voiceSignals';
import { fetchMentorSpeechUrl } from '../lib/geminiTts';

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

/**
 * Commande externe pilotant le mentor depuis l'extérieur (pastille minimisée,
 * accès rapide). « start-passive » lance l'écoute passive ; « focus-input »
 * place le curseur dans le champ de dialogue.
 */
export interface MentorExternalControl {
  id: number;
  action: 'start-passive' | 'focus-input';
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
const UI_ACTION_GUIDANCE =
  "Regle UI: quand c'est pertinent, terminé par une seule action concrete dans l'interface: sélectionner une ligne, ouvrir le flux, lancer un mini-exercice, modifier une valeur, exécuter le script ou essayer dans le bac a sable. Évite les listes longues de choix.";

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
    ? `Réponse générée en direct par le modèle (${providerLabel}).`
    : source === 'offline'
      ? 'Réponse de secours locale : aucune cle LLM configuree.'
      : "Réponse de secours locale : l'appel au modèle a échoue.";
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

function MentorThinking({ text }: { text: string }) {
  return (
    <div className="mentor-thinking" role="status" aria-live="polite">
      <span className="mentor-thinking__blob" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="mentor-thinking__text">{text}</span>
    </div>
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
  onQuestAction?: (label: string, task: string) => void;
  errorHelpTrigger?: number;
  onLlmLogged?: () => void;
  className?: string;
  showHeader?: boolean;
  learnerContext?: string;
  comprehensionQuest?: ComprehensionQuest | null;
  onAcceptComprehensionQuest?: () => void;
  onDismissComprehensionQuest?: () => void;
  externalRequest?: MentorExternalRequest | null;
  externalControl?: MentorExternalControl | null;
}

export default function LearningMentor({
  activeCode,
  activeFile,
  activeError,
  didacticLevel,
  missionHint,
  missionTitle,
  onAcceptQuest,
  onQuestAction,
  errorHelpTrigger = 0,
  onLlmLogged,
  className = '',
  showHeader = true,
  learnerContext,
  comprehensionQuest,
  onAcceptComprehensionQuest,
  onDismissComprehensionQuest,
  externalRequest,
  externalControl,
}: LearningMentorProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Je suis votre mentor. Posez une question ici — ou dites-moi simplement si vous ne savez pas par où commencer.',
    },
  ]);
  const [input, setInput] = useState('');
  const composerRef = useRef<HTMLTextAreaElement>(null);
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
  const [helpSignal, setHelpSignal] = useState<PassiveVoiceSignal | null>(null);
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioUrlRef = useRef<string | null>(null);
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

  const stopCurrentAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.onended = null;
      audio.onerror = null;
      audioRef.current = null;
    }
    if (currentAudioUrlRef.current) {
      URL.revokeObjectURL(currentAudioUrlRef.current);
      currentAudioUrlRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    stopCurrentAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, [stopCurrentAudio]);

  useEffect(() => {
    return () => {
      activeAnswerControllerRef.current?.abort();
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const speakAssistantText = useCallback(
    async (
      text: string,
      options: { force?: boolean; resumeAfter?: boolean } = {}
    ): Promise<boolean> => {
      if ((!options.force && !spokenReplies) || typeof window === 'undefined') {
        return false;
      }
      const spokenText = cleanTextForSpeech(text);
      if (!spokenText) return false;

      // Coupe toute lecture en cours (audio Gemini + synthese navigateur).
      stopCurrentAudio();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();

      const afterEnd = () => {
        setSpeaking(false);
        if (options.resumeAfter && voiceConversationRef.current) {
          window.setTimeout(() => startVoiceInputRef.current(), 220);
        }
      };

      // 1) Voix naturelle Gemini TTS.
      const url = await fetchMentorSpeechUrl(spokenText);
      if (url) {
        const audio = new Audio(url);
        audioRef.current = audio;
        currentAudioUrlRef.current = url;
        const cleanupUrl = () => {
          if (currentAudioUrlRef.current === url) {
            URL.revokeObjectURL(url);
            currentAudioUrlRef.current = null;
            audioRef.current = null;
          }
        };
        audio.onended = () => {
          cleanupUrl();
          afterEnd();
        };
        audio.onerror = () => {
          cleanupUrl();
          setSpeaking(false);
        };
        try {
          setSpeaking(true);
          await audio.play();
          return true;
        } catch {
          // Lecture auto bloquee -> on tente la synthese navigateur.
          cleanupUrl();
          setSpeaking(false);
        }
      }

      // 2) Repli : synthese vocale du navigateur.
      if (!speechSupported) return false;
      const utterance = new SpeechSynthesisUtterance(spokenText);
      const voice = getPreferredFrenchVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = 'fr-FR';
      utterance.rate = 0.94;
      utterance.pitch = 0.92;
      utterance.onend = afterEnd;
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [speechSupported, spokenReplies, stopCurrentAudio]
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
      if (next) setVoiceNotice('Lecture vocale active pour les prochaines réponses.');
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
    parts.push(UI_ACTION_GUIDANCE);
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
    setHelpSignal(null);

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
        const didSpeak = await speakAssistantText(spokenBody, {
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
            msg.id === assistantId ? { ...msg, text: 'Réponse interrompue.' } : msg
          )
        );
        setVoiceNotice('Réponse interrompue.');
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

  // Un message court qui exprime la désorientation ouvre la carte de pistes
  // déterministes plutôt que de partir au LLM (qui ne ferait qu'en parler).
  const submitComposer = () => {
    const text = input.trim();
    if (!text || loading) return;
    const signal = detectPassiveVoiceSignal(text);
    if (signal?.kind === 'help' && text.split(/\s+/).length <= 8) {
      setInput('');
      setVoiceNotice('');
      setHelpSignal(signal);
      return;
    }
    sendMessage(input);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitComposer();
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    submitComposer();
  };

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    composer.style.height = 'auto';
    composer.style.height = `${Math.min(composer.scrollHeight, 132)}px`;
  }, [input]);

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
    setVoiceNotice('Réponse interrompue.');
  };

  const sendVoiceQuestion = (text: string) => {
    sendMessage(
      text,
      {
        systemContext:
          "Mode vocal : reponds plus court qu'a l'écrit. Garde 3 a 5 phrases maximum, commence par le blocage concret, et propose une seule prochaine action si possible. Si l'élève rale, garde uniquement l'information utile pour diagnostiquer le blocage.",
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
      setVoiceNotice('Le micro est déjà utilisé ou indisponible.');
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
      setVoiceNotice("L'écoute passive n'est pas disponible dans ce navigateur.");
      return;
    }

    stopSpeaking();
    setVoiceDraft('');
    setVoiceNotice('Écoute passive activée.');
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

      setVoiceDraft('');
      stopPassiveListening();
      if (signal.kind === 'help') {
        // Desorientation : on montre des pistes cliquables et fiables dans l'UI
        // plutôt que d'envoyer la phrase au LLM qui se contenterait d'en parler.
        setVoiceNotice('Je vous montre des pistes concretes.');
        setHelpSignal(signal);
      } else {
        setVoiceNotice(`${signal.label} — je prépare une réponse...`);
        sendMessage(signal.summary, {
          systemContext: buildPassiveSignalPrompt(signal),
          voice: true,
        });
      }
    };

    recognition.onerror = (event) => {
      voiceErrorRef.current = true;
      setPassiveListening(false);
      setVoiceNotice(
        event.error === 'not-allowed'
          ? 'Micro bloque par le navigateur.'
          : "L'écoute passive s'est arrêtée."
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
      setVoiceNotice('Le micro est déjà utilisé ou indisponible.');
    }
  };

  startVoiceInputRef.current = startVoiceInput;

  const toggleVoiceConversation = () => {
    if (voiceConversation) {
      localStorage.setItem(VOICE_CONVERSATION_KEY, '0');
      setVoiceConversation(false);
      cancelVoiceInput();
      stopSpeaking();
      setVoiceNotice('Mode conversation arrête.');
      return;
    }

    if (passiveListeningRef.current) stopPassiveListening();
    localStorage.setItem(VOICE_CONVERSATION_KEY, '1');
    setVoiceConversation(true);
    setVoiceNotice('Mode micro actif. Les réponses restent écrites.');
    startVoiceInputRef.current();
  };

  const togglePassiveListening = () => {
    if (passiveListening) {
      stopPassiveListening();
      setVoiceNotice('Écoute passive arrêtée.');
      return;
    }
    if (voiceConversation) {
      localStorage.setItem(VOICE_CONVERSATION_KEY, '0');
      setVoiceConversation(false);
    }
    startPassiveListening();
  };

  // Commande externe (pastille minimisée / accès rapide) : on n'agit qu'une fois
  // par identifiant, après le montage du mentor (l'écoute ou le focus s'amorcent).
  const externalControlHandledRef = useRef<number | null>(null);
  useEffect(() => {
    if (!externalControl) return;
    if (externalControlHandledRef.current === externalControl.id) return;
    externalControlHandledRef.current = externalControl.id;
    if (externalControl.action === 'start-passive') {
      if (!passiveListeningRef.current) startPassiveListening();
    } else if (externalControl.action === 'focus-input') {
      composerRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalControl]);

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

  // Pistes deterministes proposees quand l'élève dit qu'il ne sait pas quoi faire.
  // Chaque entrée déclenche une action concrete et fiable, pas un message vague.
  type HelpProposal = { label: string; hint: string; run: () => void };
  const buildHelpProposals = (signal: PassiveVoiceSignal): HelpProposal[] => {
    const proposals: HelpProposal[] = [];
    if (activeError) {
      proposals.push({
        label: "Comprendre l'erreur",
        hint: 'Des indices progressifs pour la corriger toi-même, sans spoiler.',
        run: askAboutError,
      });
    }
    proposals.push({
      label: 'Comprendre ce fichier',
      hint: 'Une vue d’ensemble courte, puis survole une ligne pour le détail.',
      run: () =>
        sendMessage(
          "Donne-moi une vue d'ensemble TRES courte de ce fichier : 3 phrases maximum, ton chaleureux et concret, dis seulement a quoi il sert globalement. NE détaillé PAS ligne par ligne et ne donne aucun code. Terminé par une phrase qui m'invite a survoler une ligne pour en obtenir l'explication détaillée.",
        ),
    });
    proposals.push({
      label: 'Par où commencer',
      hint: 'Deux ou trois premières actions concrètes à faire maintenant.',
      run: () =>
        sendMessage(signal.summary, {
          systemContext: buildPassiveSignalPrompt(signal),
          voice: true,
        }),
    });
    if (missionHint) {
      proposals.push({
        label: 'Indice sur ma mission',
        hint: missionHint,
        run: () => sendMessage(`Indice sur ma mission actuelle : ${missionHint}`),
      });
    }
    return proposals;
  };

  const runHelpProposal = (proposal: HelpProposal) => {
    setHelpSignal(null);
    proposal.run();
  };

  const showVoiceStatus =
    passiveListening ||
    voiceConversation ||
    speaking ||
    voiceListening ||
    voiceDraft ||
    voiceNotice;
  const voiceStatusText = voiceListening
    ? voiceDraft || "J'écoute votre question..."
    : passiveListening
      ? voiceDraft || 'Écoute passive active...'
    : voiceNotice ||
      (speaking
        ? 'Lecture de la réponse...'
        : loading && voiceConversation
          ? 'Réponse en cours...'
            : voiceConversation
              ? 'Mode micro actif. Reponses ecrites.'
              : !voiceSupported
                ? 'Dictee vocale non disponible dans ce navigateur.'
                : !speechSupported
                ? 'Lecture vocale non disponible dans ce navigateur.'
                : '');
  const voiceStatusIcon = voiceListening
    ? 'graphic_eq'
    : passiveListening
      ? 'hearing'
    : speaking
      ? 'volume_up'
      : voiceConversation
        ? 'record_voice_over'
        : voiceSupported
          ? 'graphic_eq'
          : 'mic_off';
  const lastAssistantMessage = [...messages].reverse().find((message) => message.sender === 'assistant');
  const showStreamingPulse = loading && Boolean(lastAssistantMessage?.text.trim());

  return (
    <section className={`mentor-modern ui-surface--light flex flex-col rounded-[22px] overflow-hidden min-h-0 ${className}`}>
      {showHeader && (
        <div className="px-3 py-2 border-b border-[#2d2d2d] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-purple-400 text-[16px]">forum</span>
            <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">Mentor</span>
          </div>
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

      <div className="mentor-modern__messages flex-1 overflow-y-auto p-2 flex flex-col gap-2 min-h-0">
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
                className={`text-[11px] leading-relaxed px-2.5 py-2 rounded-lg font-sans ${
                  enriched.sender === 'user'
                    ? 'whitespace-pre-wrap mentor-modern__bubble mentor-modern__bubble--user max-w-[90%]'
                    : 'mentor-modern__bubble mentor-modern__bubble--assistant max-w-[95%]'
                }`}
              >
                {isStreaming && !displayText.trim() ? (
                  <MentorThinking
                    text={showPresenceLines && presenceLine ? presenceLine : 'Le mentor prépare une réponse...'}
                  />
                ) : enriched.sender === 'assistant' ? (
                  <MentorMarkdown text={displayText} />
                ) : (
                  displayText
                )}
              </div>
              {enriched.sender === 'assistant' && !isStreaming && msg.source && (
                <SourceBadge source={msg.source} />
              )}
              {enriched.sender === 'assistant' && (
                <MentorMessageExtras
                  choices={displayChoices}
                  actions={displayActions}
                  interactive={isLastAssistant && !loading && !isStreaming}
                  surface="light"
                  onChoice={handleChoice}
                  onQuest={onQuestAction ?? onAcceptQuest}
                />
              )}
            </div>
          );
        })}
        {showStreamingPulse && (
          <div className="mentor-thinking-row">
            <MentorThinking text={showPresenceLines && presenceLine ? presenceLine : 'Réponse en cours...'} />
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

      <form onSubmit={handleSubmit} className="mentor-modern__form voice-mentor-form p-2 flex gap-1 flex-shrink-0 min-w-0">
        <textarea
          ref={composerRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleComposerKeyDown}
          disabled={loading}
          rows={1}
          placeholder="Votre question..."
          className="mentor-modern__input min-w-0 flex-1 text-[11px] rounded-xl px-3 py-2 focus:outline-none"
        />
        <button
          type={loading ? 'button' : 'submit'}
          onClick={loading ? abortCurrentAnswer : undefined}
          disabled={!loading && !input.trim()}
          className="ui-skeuo-btn ui-skeuo-btn--sm px-3 flex-shrink-0"
          title={loading ? 'Interrompre la réponse' : 'Envoyer'}
          aria-label={loading ? 'Interrompre la réponse' : 'Envoyer'}
        >
          <span className="material-symbols-outlined text-[16px]">{loading ? 'stop' : 'send'}</span>
        </button>
      </form>

      {/* Pied : bac à sable, quêtes, quick-actions et écoute active. Plafonné et
          scrollable pour qu'aucun contrôle ne soit coupé quand la hauteur manque
          (le chat reste en flex-1 et le composer ci-dessus reste épinglé). */}
      <div className="mentor-modern__footer flex flex-col flex-shrink-0 min-h-0 max-h-[50%] overflow-y-auto">
      {comprehensionQuest && (
        <div className="mentor-modern__quest mx-2 mb-2 px-2.5 py-2">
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

      {helpSignal && (
        <div className="mentor-help-card mx-2 mb-2">
          <div className="mentor-help-card__head">
            <span className="material-symbols-outlined text-[15px]">support_agent</span>
            <div className="min-w-0">
              <p className="mentor-help-card__title">Pas sûr de quoi faire ? Voici des pistes</p>
              <p className="mentor-help-card__heard">« {helpSignal.transcript} »</p>
            </div>
            <button
              type="button"
              onClick={() => setHelpSignal(null)}
              aria-label="Fermer"
              className="mentor-help-card__close"
            >
              <span className="material-symbols-outlined text-[15px]">close</span>
            </button>
          </div>
          <div className="mentor-help-card__list">
            {buildHelpProposals(helpSignal).map((proposal) => (
              <button
                key={proposal.label}
                type="button"
                disabled={loading}
                onClick={() => runHelpProposal(proposal)}
                className="mentor-help-card__item"
              >
                <span className="mentor-help-card__item-label">{proposal.label}</span>
                <small className="mentor-help-card__item-hint">{proposal.hint}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="voice-mentor-control mx-2 mb-2">
        <div className="voice-mentor-control__top">
          <div className="voice-mentor-control__label">
            <span className="material-symbols-outlined text-[15px]">hearing</span>
            <span>Écoute active</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={passiveListening}
            disabled={!voiceSupported || (loading && !passiveListening)}
            onClick={togglePassiveListening}
            className="voice-mentor-switch"
          >
            <span className="voice-mentor-switch__text">
              {passiveListening ? 'On' : 'Off'}
            </span>
            <span className="voice-mentor-switch__thumb" />
          </button>
        </div>
        <p className="voice-mentor-control__help">
          {voiceSupported
            ? passiveListening
              ? 'Le mentor écoute. Dès que vous dites que vous bloquez ou ne savez pas quoi faire, il vous montre des pistes à essayer.'
              : 'Activez pour que le mentor reagisse quand il vous entend bloquer, sans lancer une vraie conversation vocale.'
            : "L'écoute active n'est pas disponible dans ce navigateur."}
        </p>

        <div className="voice-mentor-control__top" style={{ marginTop: 10 }}>
          <div className="voice-mentor-control__label">
            <span className="material-symbols-outlined text-[15px]">volume_up</span>
            <span>Lecture vocale</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={spokenReplies}
            onClick={toggleSpokenReplies}
            className="voice-mentor-switch"
          >
            <span className="voice-mentor-switch__text">
              {spokenReplies ? 'On' : 'Off'}
            </span>
            <span className="voice-mentor-switch__thumb" />
          </button>
        </div>
        <p className="voice-mentor-control__help">
          {spokenReplies
            ? 'Le mentor lit ses réponses à voix haute (voix Gemini naturelle, repli navigateur si indisponible).'
            : 'Activez pour entendre les réponses du mentor lues à voix haute.'}
        </p>

        {showVoiceStatus && voiceStatusText && (
          <p className="voice-mentor-control__status">
            {voiceStatusText}
          </p>
        )}
      </div>
      </div>

      <form onSubmit={handleSubmit} className="hidden" aria-hidden="true">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="Votre question…"
          className="mentor-modern__input min-w-0 flex-1 text-[11px] rounded-xl px-3 py-2 focus:outline-none"
        />
        <button
          type={loading ? 'button' : 'submit'}
          onClick={loading ? abortCurrentAnswer : undefined}
          disabled={!loading && !input.trim()}
          className="ui-skeuo-btn ui-skeuo-btn--sm px-3 flex-shrink-0"
          title={loading ? 'Interrompre la réponse' : 'Envoyer'}
          aria-label={loading ? 'Interrompre la réponse' : 'Envoyer'}
        >
          <span className="material-symbols-outlined text-[16px]">{loading ? 'stop' : 'send'}</span>
        </button>
      </form>
    </section>
  );
}
