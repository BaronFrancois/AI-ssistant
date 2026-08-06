// Shared Gemini handler logic — single source of truth for both the local
// Express dev server (server.ts) and the Vercel serverless functions (api/*).
// `res` is typed loosely so Express.Response and Vercel's VercelResponse both fit.
import { GoogleGenAI } from '@google/genai';
import {
  buildLineMentorFallback,
  extractStudentReply,
  isLineMentorRequest,
  parseLineIndexFromConcept,
} from '../../src/lib/lineMentorFallback.js';
import { appendLlmLog } from '../../llmLog.js';

type AnyRes = any;

type LiveProvider = 'gemini' | 'openrouter';

export type MentorSource = LiveProvider | 'offline' | 'fallback';

function getConfiguredProvider(): LiveProvider {
  return process.env.LLM_PROVIDER?.toLowerCase() === 'openrouter' ? 'openrouter' : 'gemini';
}

// Tell the client whether a response came from the live LLM or a local script
// (offline = no key, fallback = LLM call failed). Sent as a header so it works
// for both JSON and streaming responses. Must run before the body is written.
function setSource(res: AnyRes, src: MentorSource) {
  try {
    if (!res.headersSent) res.setHeader('X-Mentor-Source', src);
  } catch {
    /* header already sent — ignore */
  }
}

// Initialize Gemini Client safely with lazy check
let aiClient: GoogleGenAI | null = null;
export function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient) {
    // .trim() : une clé copiée via fichier/Secret Manager traîne parfois un
    // saut de ligne final — il rendrait la clé invalide silencieusement.
    const raw = getConfiguredProvider() === 'gemini' ? process.env.LLM_API_KEY || process.env.GEMINI_API_KEY : process.env.GEMINI_API_KEY;
    const key = raw?.trim();
    if (key && key !== 'MY_GEMINI_API_KEY') {
      aiClient = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
  }
  return aiClient;
}

function getOpenRouterKey(): string | null {
  const key = process.env.LLM_API_KEY || process.env.OPENROUTER_API_KEY;
  return key?.trim() ? key.trim() : null;
}

export function getLiveProvider(): LiveProvider | null {
  if (getConfiguredProvider() === 'openrouter') return getOpenRouterKey() ? 'openrouter' : null;
  return getGeminiClient() ? 'gemini' : null;
}

export function getLiveModel(provider: LiveProvider): string {
  return provider === 'openrouter'
    ? process.env.LLM_MODEL || process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash-lite'
    : process.env.LLM_MODEL || process.env.GEMINI_MODEL || 'gemini-3.5-flash';
}

function getOpenRouterBaseUrl(): string {
  return process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';
}

function toOpenRouterMessages(contents: string, config?: any) {
  const systemInstruction = config?.systemInstruction;
  return [
    ...(systemInstruction ? [{ role: 'system', content: String(systemInstruction) }] : []),
    { role: 'user', content: contents },
  ];
}

async function callOpenRouterText(params: { model: string; contents: string; config?: any }): Promise<string> {
  const key = getOpenRouterKey();
  if (!key) throw new Error('OPENROUTER_API_KEY/LLM_API_KEY is missing');

  const response = await fetch(`${getOpenRouterBaseUrl()}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(process.env.OPENROUTER_SITE_URL ? { 'HTTP-Referer': process.env.OPENROUTER_SITE_URL } : {}),
      ...(process.env.OPENROUTER_APP_TITLE ? { 'X-Title': process.env.OPENROUTER_APP_TITLE } : {}),
    },
    body: JSON.stringify({
      model: params.model,
      messages: toOpenRouterMessages(params.contents, params.config),
      temperature: params.config?.temperature,
      ...(params.config?.responseMimeType === 'application/json' ? { response_format: { type: 'json_object' } } : {}),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter ${response.status}: ${errorText.slice(0, 500)}`);
  }

  const data = await response.json() as any;
  return String(data?.choices?.[0]?.message?.content ?? '');
}

async function pipeOpenRouterStream(
  res: AnyRes,
  params: { model: string; contents: string; config?: any },
  onComplete?: (fullText: string) => void
) {
  const key = getOpenRouterKey();
  if (!key) throw new Error('OPENROUTER_API_KEY/LLM_API_KEY is missing');

  const response = await fetch(`${getOpenRouterBaseUrl()}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(process.env.OPENROUTER_SITE_URL ? { 'HTTP-Referer': process.env.OPENROUTER_SITE_URL } : {}),
      ...(process.env.OPENROUTER_APP_TITLE ? { 'X-Title': process.env.OPENROUTER_APP_TITLE } : {}),
    },
    body: JSON.stringify({
      model: params.model,
      messages: toOpenRouterMessages(params.contents, params.config),
      temperature: params.config?.temperature,
      stream: true,
    }),
  });

  if (!response.ok || !response.body) {
    const errorText = await response.text();
    throw new Error(`OpenRouter ${response.status}: ${errorText.slice(0, 500)}`);
  }

  // En-têtes de flux posés seulement une fois le flux amont réellement ouvert :
  // un échec AVANT ce point laisse la réponse vierge, et le repli JSON du
  // handler reste possible sans en-têtes contradictoires.
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Transfer-Encoding', 'chunked');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  try {
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const chunk = JSON.parse(payload);
        const delta = chunk?.choices?.[0]?.delta?.content;
        if (delta) {
          full += delta;
          res.write(delta);
        }
      } catch {
        // Ignore malformed keepalive chunks.
      }
    }
  }
  } catch (err) {
    // Erreur en plein flux (réseau, upstream coupé) : on termine proprement la
    // réponse — jamais de connexion pendante — puis on laisse le handler logger.
    try { if (!res.writableEnded) res.end(); } catch { /* connexion déjà fermée */ }
    throw err;
  }

  res.end();
  onComplete?.(full);
}

export async function generateLiveText(
  provider: LiveProvider,
  params: { model: string; contents: string; config?: any }
): Promise<string> {
  if (provider === 'openrouter') return callOpenRouterText(params);
  const ai = getGeminiClient();
  if (!ai) throw new Error('Gemini API key is missing');
  const response = await ai.models.generateContent(params);
  return response.text || '';
}

async function pipeLiveStream(
  res: AnyRes,
  provider: LiveProvider,
  params: { model: string; contents: string; config?: any },
  onComplete?: (fullText: string) => void
) {
  if (provider === 'openrouter') {
    await pipeOpenRouterStream(res, params, onComplete);
    return;
  }
  const ai = getGeminiClient();
  if (!ai) throw new Error('Gemini API key is missing');
  await pipeGenerateContentStream(res, ai, params, onComplete);
}

// ── Langue du mentor ────────────────────────────────────────────────────────
// L'interface est trilingue : le mentor doit suivre. La langue vient du client
// (state.lang du pont v3) ; en son absence on reste en français, langue
// d'origine du produit.
export type MentorLang = 'fr' | 'en' | 'es';

export function resolveLang(value: unknown): MentorLang {
  const v = String(value || '').trim().toLowerCase().slice(0, 2);
  return v === 'en' || v === 'es' ? v : 'fr';
}

/** Nom de la langue, écrit dans cette langue — c'est ce que les modèles
 *  suivent le plus fidèlement. */
const LANG_NAME: Record<MentorLang, string> = {
  fr: 'français',
  en: 'English',
  es: 'español',
};

/** Directive de langue à insérer dans un prompt système. Formulée dans la
 *  langue cible : une consigne « réponds en anglais » écrite en français est
 *  nettement moins bien respectée qu'une consigne écrite en anglais. */
export function langRule(lang: MentorLang): string {
  switch (lang) {
    case 'en':
      return 'Reply in English. Always answer in English, whatever language the student writes in.';
    case 'es':
      return 'Responde en español. Contesta siempre en español, sea cual sea el idioma en que escriba el estudiante.';
    case 'fr':
    default:
      return "Reponds en francais. Reponds toujours en francais, quelle que soit la langue dans laquelle l'eleve ecrit.";
  }
}

/** Même directive, pour les prompts qui produisent du JSON : on cible les
 *  champs de texte, pas les clés. */
export function langRuleForJson(lang: MentorLang): string {
  return `Write every text field in ${LANG_NAME[lang]} (${lang}). Keys stay in English.`;
}

// Didactic prompt helper based on levels (1 = minimal hints, 5 = full dialogue)
export function getInstructionForLevel(level: number, lang: MentorLang = 'fr'): string {
  switch (level) {
    case 1:
      return "Only provide small, single-sentence cryptic clues. Do NOT give raw code snippet answers under any path. Ask questions to make them reason.";
    case 2:
      return "Provide a helpful analogy and outline the general approach. Explain what lines mean, but DO NOT provide full copy-paste code solutions.";
    case 3:
    default:
      return `Act as an extremely supportive, patient 1-to-1 computer science professor for absolute beginners. Explain line-by-line in simple ${LANG_NAME[lang]}, use visual analogies like a video game tutorial, show small clean code examples when helpful, and encourage the student.`;
  }
}

export function buildOfflineExplainText(
  code: string,
  error: string,
  targetLevel: number,
  concept: string,
  reason: 'no-key' | 'call-failed' = 'no-key'
): string {
  const levelLabel =
    targetLevel === 1 ? 'indices courts' : targetLevel === 2 ? 'analogies guidées' : 'explications détaillées';

  // La clé peut exister mais l'appel échouer (quota 429, réseau…) : ne pas dire
  // à l'élève d'ajouter une clé qui est déjà là.
  const notice =
    reason === 'call-failed'
      ? `*(Réponse de secours locale — l'appel au modèle a échoué : quota, réseau ou facturation. Réessayez plus tard.)*`
      : `*(Mode hors-ligne — ajoutez \`LLM_API_KEY\` dans \`.env\` pour des réponses dynamiques.)*`;

  if (error) {
    const kind = error.match(/([\w.]+(?:Error|Exception|Warning))/)?.[1] ?? '';
    let advice: string;
    let quests: string;
    if (kind === 'NameError') {
      const name = error.match(/name '([^']+)'/)?.[1];
      advice = `Python ne connaît pas le nom ${name ? `\`${name}\`` : 'utilisé'} : vérifiez l'orthographe (majuscules comprises) et que la fonction ou variable est bien définie plus haut dans le fichier.`;
      quests = `- Comparer les noms | Comparez le nom appelé avec celui défini par \`def\` ou par une affectation.
- Corriger puis Run | Corrigez l'orthographe puis cliquez Run Script.`;
    } else if (kind === 'SyntaxError' || kind === 'IndentationError') {
      advice = `La structure du code est invalide à la ligne indiquée : vérifiez les deux-points \`:\`, les parenthèses et guillemets fermés, et l'indentation (4 espaces).`;
      quests = `- Relire la ligne | Ouvrez la ligne indiquée et vérifiez ponctuation et indentation.
- Corriger puis Run | Corrigez puis cliquez Run Script.`;
    } else if (kind === 'TypeError') {
      advice = `Une opération mélange des types incompatibles (par exemple texte + nombre). Convertissez avec \`str(...)\` ou \`int(...)\` selon le besoin.`;
      quests = `- Repérer les types | Identifiez les valeurs concernées et leur type (texte ? nombre ?).
- Convertir puis Run | Ajoutez la conversion adaptée puis cliquez Run Script.`;
    } else if (kind === 'FileNotFoundError') {
      advice = `Vérifiez le chemin du fichier ou son existence dans le projet. En Python, entourez l'ouverture de fichier d'un \`try … except FileNotFoundError\` pour éviter l'arrêt brutal du script.`;
      quests = `- Relire l'erreur | Lisez la dernière ligne du terminal et repérez le nom de fichier incriminé.
- Sécuriser l'accès | Ajoutez un bloc try/except autour de l'ouverture de fichier.`;
    } else {
      advice = `Lisez la dernière ligne du traceback : elle nomme l'erreur et indique la ligne fautive. Remontez ensuite à cette ligne dans l'éditeur.`;
      quests = `- Relire l'erreur | Repérez le type d'erreur et le numéro de ligne dans le terminal.
- Corriger puis Run | Modifiez la ligne fautive puis cliquez Run Script.`;
    }
    return `Le terminal signale : \`${error}\`.

${advice}

${notice}

---
QUÊTES:
${quests}`;
  }

  const hasFn = /def\s+\w+/.test(code || '');
  const hasCall = /\w+\([^)]*\)/.test(code || '');

  let body: string;
  if (!code?.trim()) {
    body = `Commencez par décrire ce que le script doit faire — une fonction, une boucle, ou un simple \`print\`.`;
  } else if (hasFn && hasCall) {
    body = `Votre fichier combine définition et appel : parcourez le flux (double-clic sur l'appel) pour voir l'ordre d'exécution. Niveau d'aide : ${levelLabel}.`;
  } else if (hasFn) {
    body = `Une fonction est déclarée mais pas encore appelée — le script ne fera rien tant qu'elle n'est pas invoquée en bas du fichier.`;
  } else {
    body = `Le script s'exécute ligne par ligne. Utilisez **Run Script** pour observer la sortie terminal.`;
  }

  return `${body}

${notice}

---
QUÊTES:
- Exécuter le script | Cliquez sur Run Script et observez le terminal.
- Explorer une ligne | Double-cliquez sur un appel de fonction pour voir le flux.`;
}

async function pipeGenerateContentStream(
  res: AnyRes,
  ai: GoogleGenAI,
  params: { model: string; contents: string; config?: object },
  onComplete?: (fullText: string) => void
) {
  // L'appel amont d'abord : s'il échoue (429 facturation, clé, modèle retiré),
  // la réponse est encore vierge et le handler peut renvoyer son repli JSON.
  const stream = await ai.models.generateContentStream(params);

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Transfer-Encoding', 'chunked');

  let full = '';
  try {
    for await (const chunk of stream) {
      if (chunk.text) {
        full += chunk.text;
        res.write(chunk.text);
      }
    }
  } catch (err) {
    // Erreur en plein flux : réponse terminée proprement, pas de connexion
    // pendante ; le handler amont loggue l'erreur.
    try { if (!res.writableEnded) res.end(); } catch { /* déjà fermée */ }
    throw err;
  }
  res.end();
  onComplete?.(full);
}

export function parseGeminiJson<T>(text: string): T | null {
  try {
    const clean = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(clean) as T;
  } catch {
    return null;
  }
}

function offlineScanFallback(code: string) {
  const lines = code.split('\n');
  const lineSummaries: Record<string, string> = {};
  lines.forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    if (t.startsWith('def ')) lineSummaries[String(i)] = 'Déclare une fonction réutilisable.';
    else if (t.startsWith('"""') || t.startsWith("'''")) lineSummaries[String(i)] = 'Documentation du module ou de la fonction.';
    else if (t.includes('f"') || t.includes("f'")) lineSummaries[String(i)] = 'Construit un texte en injectant des variables (f-string).';
    else if (t.startsWith('print(')) lineSummaries[String(i)] = 'Affiche un message dans le terminal.';
    else if (t.startsWith('return ')) lineSummaries[String(i)] = 'Renvoie une valeur à l\'appelant de la fonction.';
    else if (t.includes('(') && !t.startsWith('def')) lineSummaries[String(i)] = 'Appelle une fonction avec des arguments.';
    else if (t.includes('=')) lineSummaries[String(i)] = 'Stocke une valeur dans une variable.';
    else lineSummaries[String(i)] = 'Instruction Python exécutée dans l\'ordre.';
  });
  return { segments: [], lineSummaries };
}

function offlineFlowFallback(code: string, lineIndex: number) {
  const lines = code.split('\n');
  const line = lines[lineIndex]?.trim() ?? '';
  const defLine = lines.findIndex((l) => l.trim().startsWith('def dire_bonjour'));
  const msgLine = lines.findIndex((l) => l.includes('message = f'));
  const printLine = lines.findIndex((l) => l.trim().startsWith('print('));
  const returnLine = lines.findIndex((l) => l.trim().startsWith('return '));

  if (!line.includes('dire_bonjour') && defLine < 0) {
    return {
      steps: [{ line: lineIndex, title: 'Exécution', explanation: 'Cette ligne s\'exécute dans l\'ordre du script, de haut en bas.' }],
      global_flow: 'Le programme lit chaque ligne successivement.',
    };
  }

  return {
    global_flow: 'Appel → entrée dans la fonction → construction du message → affichage → retour de la valeur.',
    steps: [
      { line: lineIndex, token: 'dire_bonjour', title: '1 · Appel', explanation: 'Python appelle dire_bonjour avec l\'argument passé entre parenthèses.' },
      ...(defLine >= 0 ? [{ line: defLine, token: 'nom', title: '2 · Paramètre', explanation: 'La valeur reçue est stockée dans le paramètre nom.' }] : []),
      ...(msgLine >= 0 ? [{ line: msgLine, token: 'message', title: '3 · f-string', explanation: 'La f-string assemble la phrase en remplaçant {nom} par sa valeur.' }] : []),
      ...(printLine >= 0 ? [{ line: printLine, token: 'print', title: '4 · Affichage', explanation: 'print envoie message vers le terminal.' }] : []),
      ...(returnLine >= 0 ? [{ line: returnLine, token: 'return', title: '5 · Retour', explanation: 'return renvoie message : utile pour réutiliser le résultat ailleurs dans le code.' }] : []),
    ],
  };
}

// ── Endpoint handlers (framework-agnostic: body in, res out) ────────────────

export async function handleExplain(body: any, res: AnyRes) {
  const { code, error, level, userQuestion, concept, stream, conversationTurn } = body || {};
  const targetLevel = Number(level) || 3;
  const wantStream = stream === true;
  const turn = Number(conversationTurn) || 0;
  const lang = resolveLang(body?.lang);

  try {
    const provider = getLiveProvider();

    if (!provider) {
      setSource(res, 'offline');
      const localResponse = buildOfflineExplainText(code, error, targetLevel, concept);
      appendLlmLog({
        endpoint: 'explain',
        source: 'offline',
        userQuestion: userQuestion,
        concept,
        level: targetLevel,
        output: localResponse,
      });
      if (wantStream) {
        res.setHeader('Content-Type', 'application/json');
        res.json({ text: localResponse });
        return;
      }
      res.json({ text: localResponse });
      return;
    }

    const levelDoc = getInstructionForLevel(targetLevel, lang);
    // La salutation doit être dans la langue de l'élève : un « Bonjour » figé
    // ouvrait les réponses anglaises et espagnoles en français.
    const greeting = lang === 'en' ? 'Hello.' : lang === 'es' ? 'Hola.' : 'Bonjour.';
    const greetingRule =
      turn <= 1
        ? `Premier échange : tu peux commencer par « ${greeting} » (une seule phrase courte, dans la langue de réponse), puis enchaîne directement sur le fond.`
        : 'Échange suivant : INTERDIT de saluer (pas de Bonjour, Salut, félicitations génériques). Va droit au contenu.';

    const questionText = String(userQuestion || '');
    const isPassiveDiagnostic = /Mode ecoute passive|Mode écoute passive/i.test(questionText);
    const isVoiceMode = /Mode vocal/i.test(questionText);
    const explainTemperature = isPassiveDiagnostic ? 0.25 : isVoiceMode ? 0.35 : 0.45;

    const systemPrompt = `Tu es "AIssistant", mentor Python pedagogique pour adultes debutants.
Niveau d'aide : "${levelDoc}"

REGLES DE STYLE (obligatoires) :
- ${greetingRule}
- Interdit : formules de courtoisie longues, enthousiasme generique, felicitation non demandee.
- Pas de paragraphe de courtoisie : reponses concises, utiles, actionnables.
- N'ecris pas de code complet a copier-coller sauf fragment d'une ligne si niveau 3.
- ${langRule(lang)} Markdown lisible.
- Si l'eleve rale, panique ou formule mal sa demande, extrait le blocage technique utile et ignore le bruit. Ne moralise pas.
- Si la demande est ambigue ou complexe, commence par une hypothese courte ("Je pense que tu demandes...") puis reponds. Si l'hypothese est trop incertaine, pose UNE question de clarification.
- Priorite absolue : repondre a la question posee, meme si des boutons ou options seraient disponibles.
- ANCRAGE SUR LE CODE DE L'ELEVE : si son fichier contient deja des lignes pertinentes pour sa question, appuie ton explication dessus en les citant (« regarde ta ligne 5 : print(message) ») plutot que d'inventer un exemple generique. Son code est ton meilleur support pedagogique.
- Quand une suite pratique est pertinente, termine par UNE action d'interface concrete: selectionner une ligne, ouvrir le flux, lancer un mini-exercice, modifier une valeur, executer le script ou essayer dans le bac a sable. Ne propose pas une liste longue de chemins.
- En mode ecoute passive, ne cherche pas a faire conversation : diagnostique seulement le signal utile, puis propose une seule prochaine action.

SURLIGNAGE (facultatif) : quand ta reponse s'appuie sur des lignes precises du code de l'eleve, termine ta reponse par UNE ligne exacte au format :
LIGNES: 5-6
(numeros 1-indexes du fichier de l'eleve ; formats acceptes : "5", "5-6", "5,8" ; une seule occurrence, en toute derniere ligne ; rien si aucune ligne precise n'est concernee). L'interface surlignera ces lignes dans l'editeur — l'eleve ne voit pas le marqueur.

CHOIX INTERACTIFS (facultatif, seulement si cela aide vraiment) :
Ne propose PAS de choix interactifs par defaut. Ils doivent prolonger la question de l'eleve, pas la remplacer.
Maximum 2 choix, sauf demande explicite de plan ou d'exercices.
Utilise EXACTEMENT ce format (une option par ligne) :
1. **Titre court (L'option "Nom")** : description en une phrase.
2. **Autre titre** : autre description.
Ne mets pas les options en prose seule - format liste obligatoire si tu en proposes.

QUETES (optionnel, 0 a 3 actions) :
Si tu proposes des micro-actions concretes dans l'editeur, termine UNIQUEMENT par ce bloc :
---
QUETES:
- libelle court | instruction affichee dans "Etape en cours"`;

    const userPrompt = `
Context details:
- Current active Python code:
\`\`\`python
${code || '# No code'}
\`\`\`

- Active errors (if any): ${error || 'None'}
- Concept category focus: ${concept || 'General Syntax'}
- User asked: ${userQuestion || 'Explain this script didactically to me.'}

Provide your feedback:`;

    const params = {
      model: getLiveModel(provider),
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: explainTemperature,
      },
    };

    setSource(res, provider);
    if (wantStream) {
      await pipeLiveStream(res, provider, params, (full) => {
        appendLlmLog({
          endpoint: 'explain',
          source: provider,
          userQuestion,
          concept,
          level: targetLevel,
          output: full,
        });
      });
      return;
    }

    const responseText = await generateLiveText(provider, params);
    appendLlmLog({
      endpoint: 'explain',
      source: provider,
      userQuestion,
      concept,
      level: targetLevel,
      output: responseText,
    });
    res.json({ text: responseText });
  } catch (err: any) {
    console.error('[llm/explain]', err?.message || err);
    setSource(res, 'fallback');
    const lineIdx = parseLineIndexFromConcept(String(concept || ''));
    const localResponse =
      lineIdx != null && isLineMentorRequest(String(userQuestion || ''), String(concept || ''))
        ? buildLineMentorFallback(String(code || ''), lineIdx, extractStudentReply(String(userQuestion || '')))
        : buildOfflineExplainText(code, error, targetLevel, concept, 'call-failed');

    if (wantStream && !res.headersSent) {
      res.setHeader('Content-Type', 'application/json');
      res.json({ text: localResponse });
      appendLlmLog({
        endpoint: 'explain',
        source: 'fallback',
        userQuestion,
        concept,
        level: targetLevel,
        output: localResponse,
        error: err?.message,
      });
      return;
    }
    if (!res.headersSent) {
      appendLlmLog({
        endpoint: 'explain',
        source: 'fallback',
        userQuestion,
        concept,
        level: targetLevel,
        output: localResponse,
        error: err?.message,
      });
      res.json({ text: localResponse });
    }
  }
}

export async function handleCoach(body: any, res: AnyRes) {
  const {
    mode,
    level,
    code,
    missionTitle,
    missionInstruction,
    challengeType,
    userIntent,
    flowContext,
    hintIndex,
    stream,
  } = body || {};
  const targetLevel = Number(level) || 3;
  const wantStream = stream === true;
  const coachMode = mode === 'reveal' ? 'reveal' : mode === 'hint' ? 'hint' : 'evaluate';
  const stepHint = Number(hintIndex) || 0;
  const lang = resolveLang(body?.lang);

  try {
    const provider = getLiveProvider();

    if (!provider) {
      setSource(res, 'offline');
      const offlineText = `[Mode hors-ligne]\n\nMission : ${missionTitle}\n${missionInstruction}\n\nFlux :\n${flowContext || '—'}`;
      appendLlmLog({
        endpoint: 'coach',
        source: 'offline',
        userQuestion: userIntent,
        concept: missionTitle,
        level: targetLevel,
        mode: coachMode,
        output: offlineText,
      });
      if (wantStream) {
        res.setHeader('Content-Type', 'application/json');
        res.json({ text: offlineText });
        return;
      }
      res.json({ text: offlineText });
      return;
    }

    const levelDoc = getInstructionForLevel(targetLevel, lang);

    const modeInstructions: Record<string, string> = {
      evaluate: `L'élève vient de dire ce qu'il pense devoir faire. Évalue sa réponse (correcte, partielle ou à orienter) SANS donner la solution complète.
${langRule(lang)} Markdown concis. Valorise ce qui est juste. Relie votre feedback à UNE étape du flux d'exécution fourni (cite le numéro ou le titre de l'étape).
Terminez par une question ou une micro-action concrète dans l'éditeur.`,
      hint: `Donnez l'indice numéro ${stepHint + 1} en vous appuyant sur le flux d'exécution. Expliquez uniquement l'étape courante du flux, sans révéler toute la solution.
Ton : ${levelDoc}. Pas de copier-coller de code complet sauf un fragment d'une ligne maximum si niveau 3.`,
      reveal: `L'élève dit ne pas avoir compris. Donnez la réponse complète avec explications pédagogiques claires, étape par étape.
Utilisez le flux d'exécution pour structurer votre explication. Montrez exactement quoi faire dans l'éditeur.
Niveau d'aide ${targetLevel}/3 : ${levelDoc}`,
    };

    const systemPrompt = `Tu es le mentor AIssistant. Tu guides un eleve Python via un parcours structure.
Mission : "${missionTitle}" - ${missionInstruction}
Type de defi : ${challengeType || 'explore'}
Regle : ne modifie jamais le code toi-meme ; parle dans le panneau d'aide uniquement.

STYLE : commence directement par le fond. Pas de formules d'accueil repetitives. Si l'eleve formule mal sa demande, garde le blocage technique utile et ignore le bruit.

LANGUE : ${langRule(lang)}`;

    const userPrompt = `Code actuel :
\`\`\`python
${code || '# vide'}
\`\`\`

Flux d'exécution disponible :
${flowContext || 'Non disponible'}

Ce que l'élève pense devoir faire :
« ${userIntent || '—'} »

Mode : ${coachMode}
${modeInstructions[coachMode]}`;

    const params = {
      model: getLiveModel(provider),
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: coachMode === 'reveal' ? 0.35 : 0.45,
      },
    };

    setSource(res, provider);
    if (wantStream) {
      await pipeLiveStream(res, provider, params, (full) => {
        appendLlmLog({
          endpoint: 'coach',
          source: provider,
          userQuestion: userIntent,
          concept: missionTitle,
          level: targetLevel,
          mode: coachMode,
          output: full,
        });
      });
      return;
    }

    const responseText = await generateLiveText(provider, params);
    appendLlmLog({
      endpoint: 'coach',
      source: provider,
      userQuestion: userIntent,
      concept: missionTitle,
      level: targetLevel,
      mode: coachMode,
      output: responseText,
    });

    res.json({ text: responseText });
  } catch (err: any) {
    const errMsg = err?.message || 'Coach request failed';
    setSource(res, 'fallback');
    if (wantStream && !res.headersSent) {
      res.status(500).end(errMsg);
    } else if (!res.headersSent) {
      res.status(500).json({ error: errMsg });
    }
    appendLlmLog({
      endpoint: 'coach',
      source: 'fallback',
      userQuestion: userIntent,
      concept: missionTitle,
      level: targetLevel,
      mode: coachMode,
      output: '',
      error: errMsg,
    });
  }
}

export async function handleAnalyze(body: any, res: AnyRes) {
  const { code, level, mode, lineIndex, selection, selectionStartLine, selectionEndLine } = body || {};
  const targetLevel = Number(level) || 3;
  const analyzeMode = mode === 'flow' ? 'flow' : 'scan';
  const lang = resolveLang(body?.lang);
  const fallbackLineIndex =
    selection != null && selectionStartLine != null
      ? Number(selectionStartLine) || 0
      : Number(lineIndex) || 0;

  try {
    const provider = getLiveProvider();

    if (!provider) {
      setSource(res, 'offline');
      if (analyzeMode === 'scan') {
        res.json({ result: offlineScanFallback(code || '') });
      } else {
        res.json({ result: offlineFlowFallback(code || '', fallbackLineIndex) });
      }
      return;
    }

    const levelDoc = getInstructionForLevel(targetLevel, lang);

    let userQuestion = '';
    let selectionContextForPrompt = '';
    if (analyzeMode === 'scan') {
      userQuestion = `Analyse TOUT ce script Python pour un débutant absolu.
Réponds UNIQUEMENT en JSON valide, SANS markdown, avec ce format exact:
{
  "segments": [{"lineStart": 0, "lineEnd": 2, "label": "fonction", "summary": "..."}],
  "lineSummaries": {"0": "phrase courte sur ce que fait la ligne 0", "1": "..."}
}
Règles:
- lineStart/lineEnd et clés de lineSummaries = numéros de ligne 0-indexés
- lineSummaries: une entrée pour CHAQUE ligne non vide et non commentaire (#)
- summary : 1 phrase max par ligne, formulation simple
- ${langRuleForJson(lang)}`;
    } else {
      const codeLines = String(code || '').split('\n');
      const startLine = Number(selectionStartLine) || 0;
      const endLine = Number(selectionEndLine) || startLine;
      const selectedLineBlock = selection
        ? codeLines
            .slice(Math.max(0, startLine - 2), Math.min(codeLines.length, endLine + 3))
            .map((line, idx) => `${Math.max(0, startLine - 2) + idx}: ${line}`)
            .join('\n')
        : '';
      const target = selection
        ? `la sélection « ${selection} » (lignes ${startLine + 1}-${endLine + 1})`
        : `la ligne ${Number(lineIndex) + 1}`;
      const localContextNote = selectedLineBlock
        ? `\nContexte local autour de la cible :\n\`\`\`python\n${selectedLineBlock}\n\`\`\`\n`
        : '';
      selectionContextForPrompt = selection
        ? `${localContextNote}
Regles de selection:
- La selection peut etre un seul mot : ne l'analyse jamais seule.
- Deduire son role depuis le fichier complet, la ligne cible, la fonction, les appels et les imports.
- Si le meme identifiant apparait plusieurs fois, utiliser les lignes de selection comme ancre.
`
        : '';
      userQuestion = `Trace le flux d'exécution pas-à-pas, en formulation simple, pour ${target} dans le fichier complet.
Réponds UNIQUEMENT en JSON valide, SANS markdown:
{
  "steps": [
    {"line": 0, "token": "extrait exact", "title": "1 · Titre court", "explanation": "..."}
  ],
  "global_flow": "résumé en 1 phrase"
}
Règles:
- line = numéro 0-indexé dans le fichier COMPLET (pas seulement la sélection)
- Pour un appel de fonction, enchaîne: appel → définition → paramètres → corps → print → return
- Explique POURQUOI return est utile si présent
- 3 à 8 étapes maximum
- ${langRuleForJson(lang)}`;
    }

    const systemPrompt = `You are AIssistant, a Python tutor. Output ONLY valid JSON. ${langRuleForJson(lang)} Level: ${levelDoc}`;

    const responseText = await generateLiveText(provider, {
      model: getLiveModel(provider),
      contents: `\`\`\`python\n${code || '# empty'}\n\`\`\`\n${selectionContextForPrompt}\n${userQuestion}`,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    });

    setSource(res, provider);
    const parsed = parseGeminiJson<Record<string, unknown>>(responseText);
    if (parsed) {
      res.json({ result: parsed });
    } else if (analyzeMode === 'scan') {
      res.json({ result: offlineScanFallback(code || '') });
    } else {
      res.json({ result: offlineFlowFallback(code || '', fallbackLineIndex) });
    }
  } catch (err: any) {
    setSource(res, 'fallback');
    if (analyzeMode === 'scan') {
      res.json({ result: offlineScanFallback(code || ''), error: err.message || 'Analysis failed' });
    } else {
      res.json({ result: offlineFlowFallback(code || '', fallbackLineIndex), error: err.message || 'Analysis failed' });
    }
  }
}

// ─── Text-to-speech (Gemini TTS) ───────────────────────────────────────────
// Voix naturelle pour la reponse du mentor. Toujours Gemini (concours Google).
// En cas d'echec (pas de cle, credits epuises, modele indispo), on renvoie une
// erreur non-200 pour que le client retombe sur la synthese vocale du navigateur.

function getTtsModel(): string {
  return process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
}

function getTtsVoice(): string {
  return process.env.GEMINI_TTS_VOICE || 'Kore';
}

/** Emballe du PCM 16-bit signe (mono) dans un conteneur WAV jouable au navigateur. */
function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  const channels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // format PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function parseSampleRate(mime: string | undefined): number {
  const m = mime?.match(/rate=(\d+)/);
  return m ? Number(m[1]) : 24000;
}

export async function handleTts(body: any, res: AnyRes) {
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) {
    res.status(400).json({ error: 'Texte manquant' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    // Pas de cle Gemini exploitable -> le client basculera sur Web Speech.
    res.status(503).json({ error: 'Gemini TTS indisponible (cle absente)' });
    return;
  }

  try {
    const response = await ai.models.generateContent({
      model: getTtsModel(),
      contents: [{ role: 'user', parts: [{ text: text.slice(0, 900) }] }],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: getTtsVoice() } } },
      } as any,
    });

    const part = response.candidates?.[0]?.content?.parts?.[0];
    const data = part?.inlineData?.data;
    if (!data) {
      res.status(502).json({ error: 'Aucun audio renvoye par Gemini' });
      return;
    }

    const pcm = Buffer.from(data, 'base64');
    const wav = pcmToWav(pcm, parseSampleRate(part?.inlineData?.mimeType));
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'no-store');
    res.send(wav);
  } catch (err: any) {
    // 429 credits epuises, modele indispo, etc. -> fallback cote client.
    res.status(502).json({ error: err?.message || 'Echec TTS' });
  }
}
