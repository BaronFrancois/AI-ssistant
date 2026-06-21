import LearningMentor, { MentorExternalRequest } from './LearningMentor';
import { DidacticLevel } from '../types';
import { ComprehensionQuest } from '../hooks/useLearnerProfile';

interface RightSidebarProps {
  didacticLevel: DidacticLevel;
  activeCode: string;
  activeFile: string;
  activeError: string | null;
  currentMission: { step: { title: string; instruction: string } } | null;
  learnerContext?: string;
  comprehensionQuest?: ComprehensionQuest | null;
  onAcceptComprehensionQuest?: () => void;
  onDismissComprehensionQuest?: () => void;
  onAcceptQuest?: (label: string, task: string) => void;
  onQuestAction?: (label: string, task: string) => void;
  errorHelpTrigger?: number;
  onLlmLogged?: () => void;
  externalRequest?: MentorExternalRequest | null;
}

export default function RightSidebar({
  didacticLevel,
  activeCode,
  activeFile,
  activeError,
  currentMission,
  learnerContext,
  comprehensionQuest,
  onAcceptComprehensionQuest,
  onDismissComprehensionQuest,
  onAcceptQuest,
  onQuestAction,
  errorHelpTrigger = 0,
  onLlmLogged,
  externalRequest,
}: RightSidebarProps) {
  return (
    <aside className="mentor-rail w-full h-full border-l flex flex-col overflow-hidden select-none">
      <div className="mentor-rail__header px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="mentor-rail__icon material-symbols-outlined text-[18px]">forum</span>
          <div className="min-w-0">
            <h2 className="mentor-rail__title text-xs font-bold uppercase tracking-wider font-sans">
              Mentor
            </h2>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 p-3">
        <LearningMentor
          activeCode={activeCode}
          activeFile={activeFile}
          activeError={activeError}
          didacticLevel={didacticLevel}
          missionHint={currentMission?.step.instruction}
          missionTitle={currentMission?.step.title}
          learnerContext={learnerContext}
          comprehensionQuest={comprehensionQuest}
          onAcceptComprehensionQuest={onAcceptComprehensionQuest}
          onDismissComprehensionQuest={onDismissComprehensionQuest}
          onAcceptQuest={onAcceptQuest}
          onQuestAction={onQuestAction}
          errorHelpTrigger={errorHelpTrigger}
          onLlmLogged={onLlmLogged}
          externalRequest={externalRequest}
          className="h-full max-h-none min-h-0"
          showHeader={false}
        />
      </div>
    </aside>
  );
}
