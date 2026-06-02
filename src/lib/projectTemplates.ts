export interface ProjectTemplate {
  id: string;
  title: string;
  description: string;
  icon: string;
  files: Record<string, string>;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'hello-python',
    title: 'Premiers pas Python',
    description: 'Fonctions, f-strings et affichage — idéal pour débuter.',
    icon: 'waving_hand',
    files: {
      'main.py': `# Premier script Python
def dire_bonjour(nom):
    """Affiche un message de salutation."""
    message = f"Bonjour, {nom} ! Bienvenue dans l'espace de travail AIssistant."
    print(message)
    return message

dire_bonjour("Développeur")
`,
    },
  },
  {
    id: 'guess-number',
    title: 'Jeu du nombre mystère',
    description: 'Boucles, conditions et input utilisateur.',
    icon: 'casino',
    files: {
      'main.py': `# Jeu : devinez le nombre
import random

secret = random.randint(1, 10)
# TODO : demander un nombre à l'utilisateur et comparer avec secret
`,
    },
  },
  {
    id: 'todo-cli',
    title: 'Liste de tâches (CLI)',
    description: 'Listes Python et persistance simple en fichier.',
    icon: 'checklist',
    files: {
      'main.py': `# Mini todo en ligne de commande
taches = []

# TODO : ajouter une boucle pour afficher le menu et gérer les tâches
`,
      'README.md': '# Todo CLI\n\nProjet pour apprendre les listes et les fichiers.',
    },
  },
  {
    id: 'csv-explorer',
    title: 'Explorer un CSV',
    description: 'Lire des données et calculer des statistiques.',
    icon: 'table_chart',
    files: {
      'main.py': `# Analyse de données
# TODO : lire dataset.csv et afficher le nombre de lignes

`,
      'dataset.csv': 'nom,age,ville\nAlice,28,Paris\nBob,34,Lyon\n',
    },
  },
];

export async function readImportedFolder(fileList: FileList): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  const allowed = /\.(py|txt|md|csv|json|yaml|yml)$/i;

  const readers = Array.from(fileList)
    .filter((f) => allowed.test(f.name))
    .map(
      (file) =>
        new Promise<void>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
            const name = rel.includes('/') ? rel.split('/').pop()! : rel;
            if (!files[name]) {
              files[name] = String(reader.result ?? '');
            }
            resolve();
          };
          reader.onerror = () => resolve();
          reader.readAsText(file);
        })
    );

  await Promise.all(readers);
  return files;
}
