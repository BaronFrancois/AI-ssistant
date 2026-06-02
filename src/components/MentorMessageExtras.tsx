import React from 'react';
import { MentorChoice, MentorQuestAction } from '../lib/mentorActions';

interface MentorMessageExtrasProps {
  choices?: MentorChoice[];
  actions?: MentorQuestAction[];
  interactive?: boolean;
  surface?: 'dark' | 'light';
  onChoice?: (choice: MentorChoice) => void;
  onQuest?: (label: string, task: string) => void;
}

export default function MentorMessageExtras({
  choices = [],
  actions = [],
  interactive = true,
  surface = 'dark',
  onChoice,
  onQuest,
}: MentorMessageExtrasProps) {
  if (choices.length === 0 && actions.length === 0) return null;

  const surfaceClass = surface === 'light' ? 'ui-surface--light' : 'ui-surface--dark';

  return (
    <div className={`${surfaceClass} flex flex-col gap-2 pl-0.5 w-full max-w-[100%]`}>
      {choices.length > 0 && (
        <div className="ui-skeuo-choices">
          {choices.map((choice) => {
            const tierClass =
              choice.tier === 'essential'
                ? 'ui-skeuo-choice--essential'
                : choice.tier === 'stretch'
                  ? 'ui-skeuo-choice--stretch'
                  : choice.tier === 'bonus'
                    ? 'ui-skeuo-choice--bonus'
                    : '';
            const tierBadge =
              choice.tier === 'essential'
                ? 'Essentiel'
                : choice.tier === 'stretch'
                  ? 'Approfondir'
                  : choice.tier === 'bonus'
                    ? 'Bonus'
                    : null;
            return (
              <button
                key={choice.label}
                type="button"
                disabled={!interactive || !onChoice}
                onClick={() => onChoice?.(choice)}
                className={`ui-skeuo-choice ${tierClass}`.trim()}
              >
                {tierBadge && (
                  <span className="ui-skeuo-choice__tier">{tierBadge}</span>
                )}
                <span className="ui-skeuo-choice__label">{choice.label}</span>
                <span className="ui-skeuo-choice__desc">{choice.description}</span>
              </button>
            );
          })}
        </div>
      )}
      {actions.length > 0 && (
        <div className="ui-skeuo-actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              disabled={!interactive || !onQuest}
              onClick={() => onQuest?.(action.label, action.task)}
              className="ui-skeuo-btn ui-skeuo-btn--sm"
              title={action.task}
            >
              ➤ {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
