export interface WorkspaceFile {
  name: string;
  content: string;
  icon?: string;
  isFolder?: boolean;
}

export interface MasteryConcept {
  id: string;
  name: string;
  mastered: boolean;
  category:
    | 'Syntax'
    | 'Loops'
    | 'Functions'
    | 'Pandas'
    | 'Variables'
    | 'Lists'
    | 'Exceptions'
    | 'Objects'
    | 'Modules'
    | 'Typing'
    | 'Tests'
    | 'Quality'
    | 'Web'
    | 'Async'
    | 'Databases'
    | 'Deployment';
}

export interface Lesson {
  id: string;
  title: string;
  category: string;
  description: string;
  initialCode: string;
  targetOutput?: string;
  verificationFn?: (code: string, output: string, variables: Record<string, any>) => { success: boolean; error?: string };
  hint: string;
}

export interface TerminalOutput {
  type: 'command' | 'stdout' | 'stderr' | 'assistant';
  text: string;
  id: string;
  suggestion?: {
    title: string;
    description: string;
    actionLabel: string;
    actionType: string;
    actionPayload?: string;
  };
}

export type DidacticLevel = 1 | 2 | 3;

export interface CodeSegment {
  lineStart: number;
  lineEnd: number;
  label: string;
  summary: string;
}

export interface FlowStep {
  line: number;
  token?: string;
  title: string;
  explanation: string;
  /** Référence stable vers la base didactique (ex. python.fstring.interpolation) */
  conceptId?: string;
}

export interface CodeScanResult {
  segments: CodeSegment[];
  lineSummaries: Record<string, string>;
}

export interface FlowTraceResult {
  steps: FlowStep[];
  global_flow?: string;
}
