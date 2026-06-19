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
  onApplySandbox?: (snippet: string) => void;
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
  onApplySandbox,
  errorHelpTrigger = 0,
  onLlmLogged,
  externalRequest,
}: RightSidebarProps) {
  return (
    <aside className="w-full h-full bg-[#17181c] border-l border-[#2d2d2d] flex flex-col overflow-hidden select-none">
      <div className="bg-[#131415] border-b border-[#2d2d2d] px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-[#7ec8ff]">forum</span>
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-gray-100 uppercase tracking-wider font-sans">
              Mentor
            </h2>
            <p className="text-[10px] text-gray-500 truncate font-sans">
              {currentMission?.step.title ?? activeFile}
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center rounded-full border border-[#2d2d2d] bg-[#1e2025] px-2 py-1 text-[9px] font-semibold text-gray-400"
          title="Niveau d'accompagnement actif"
        >
          Niv. {didacticLevel}
        </span>
      </div>

      <div className="flex-1 min-h-0 p-3 bg-[#17181c]">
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
          onApplySandbox={onApplySandbox}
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
