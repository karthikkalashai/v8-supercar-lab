export type MissionDifficulty = 'Beginner' | 'Intermediate' | 'Advanced' | 'Master';

export interface MissionStep {
  partId: string;
  action: 'remove' | 'install';
  hint: string;
}

export interface MissionSpec {
  id: string;
  title: string;
  subtitle: string;
  difficulty: MissionDifficulty;
  steps: MissionStep[];
}

export interface MissionProgress {
  missionId: string;
  currentStepIndex: number;
  startedAtMs: number;
  completedAtMs: number | null;
  mistakes: number;
}
