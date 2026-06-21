import Markdown from 'react-markdown';

// Rendu markdown léger et sûr (pas de HTML brut) des réponses du mentor :
// gras, code inline/bloc, listes, titres, paragraphes -> lecture segmentée.
export default function MentorMarkdown({ text }: { text: string }) {
  return (
    <div className="mentor-prose">
      <Markdown
        components={{
          a: ({ node: _node, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer" />
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
