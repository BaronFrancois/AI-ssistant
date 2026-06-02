# Journal LLM

Ce dossier enregistre les **réponses brutes** du mentor (Gemini ou fallback local).

| Fichier | Contenu |
|---------|---------|
| `llm-exchanges.jsonl` | Historique structuré (une ligne JSON par échange) |
| `llm-latest.md` | Dernières réponses en markdown — **à citer dans Cursor** pour déboguer ou discuter |

Activé par défaut. Désactiver : `LLM_LOG=0` dans `.env`.

Les fichiers peuvent contenir votre code Python — ne pas committer (voir `.gitignore`).
