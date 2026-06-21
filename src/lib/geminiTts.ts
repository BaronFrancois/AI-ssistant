// Récupère une voix naturelle (Gemini TTS) pour la réponse du mentor.
// Renvoie une URL d'objet audio à jouer, ou null en cas d'échec (clé absente,
// crédits épuisés, modèle indispo...) — l'appelant retombe alors sur la
// synthèse vocale du navigateur.
export async function fetchMentorSpeechUrl(
  text: string,
  signal?: AbortSignal
): Promise<string | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    const res = await fetch('/api/gemini/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: trimmed }),
      signal,
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.size) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}
