// Script jetable : vérifie que la clé Gemini a accès au modèle TTS et renvoie de l'audio.
// Lancer : npx tsx scripts/tts-smoke.ts
import dotenv from 'dotenv';
import { writeFileSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const key = process.env.GEMINI_API_KEY;
if (!key || key === 'MY_GEMINI_API_KEY') {
  console.error('Pas de GEMINI_API_KEY exploitable dans .env');
  process.exit(1);
}

const model = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const voice = process.env.GEMINI_TTS_VOICE || 'Kore';

function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function main() {
  const ai = new GoogleGenAI({ apiKey: key });
  const res = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: "Dis chaleureusement : Bienvenue, on commence ensemble." }] }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
    },
  });

  const part = res.candidates?.[0]?.content?.parts?.[0];
  const data = part?.inlineData?.data;
  const mime = part?.inlineData?.mimeType;
  if (!data) {
    console.error('Aucune donnée audio renvoyée. Réponse brute:', JSON.stringify(res).slice(0, 600));
    process.exit(2);
  }
  const pcm = Buffer.from(data, 'base64');
  const wav = pcmToWav(pcm);
  writeFileSync('artifacts/tts-smoke.wav', wav);
  console.log('OK — modèle:', model, '| voix:', voice, '| mime:', mime, '| octets PCM:', pcm.length, '| WAV écrit: artifacts/tts-smoke.wav');
}

main().catch((err) => {
  console.error('ECHEC TTS:', err?.message || err);
  process.exit(3);
});
