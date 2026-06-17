/** Provenance d'une réponse mentor : LLM en direct, ou script local. */
export type MentorSource = 'gemini' | 'openrouter' | 'offline' | 'fallback' | null;

/** Lit une réponse Gemini en streaming (texte incrémental) ou simule l'effet hors-ligne. */
export async function fetchGeminiStream(
  endpoint: string,
  body: Record<string, unknown>,
  onDelta: (text: string) => void,
  onMeta?: (meta: { source: MentorSource }) => void,
  options: { signal?: AbortSignal } = {}
): Promise<string> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, stream: true }),
    signal: options.signal,
  });

  const source = (res.headers.get('x-mentor-source') as MentorSource) ?? null;
  onMeta?.({ source });

  const contentType = res.headers.get('content-type') ?? '';

  if (!res.ok) {
    const err = contentType.includes('json') ? await res.json() : { error: await res.text() };
    throw new Error(err.error || 'Requête échouée');
  }

  if (contentType.includes('application/json')) {
    const data = await res.json();
    const full = String(data.text ?? data.error ?? '');
    await simulateTyping(full, onDelta, 14, options.signal);
    return full;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('Flux indisponible');
  }

  const decoder = new TextDecoder();
  let full = '';
  while (true) {
    throwIfAborted(options.signal);
    const { done, value } = await reader.read();
    if (done) break;
    full += decoder.decode(value, { stream: true });
    onDelta(full);
  }
  full += decoder.decode();
  if (full) onDelta(full);
  return full;
}

function createAbortError(): Error {
  const err = new Error('Requete interrompue');
  err.name = 'AbortError';
  return err;
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw createAbortError();
}

function simulateTyping(
  text: string,
  onDelta: (t: string) => void,
  delayMs = 14,
  signal?: AbortSignal
): Promise<void> {
  if (!text) {
    onDelta('');
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let i = 0;
    const tick = () => {
      try {
        throwIfAborted(signal);
      } catch (err) {
        reject(err);
        return;
      }
      const step = text.length > 400 ? 3 : text.length > 150 ? 2 : 1;
      i = Math.min(text.length, i + step);
      onDelta(text.slice(0, i));
      if (i >= text.length) {
        resolve();
      } else {
        setTimeout(tick, delayMs);
      }
    };
    tick();
  });
}
