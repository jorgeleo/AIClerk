export type StepType = 'plan' | 'code-gen' | 'test-run' | 'review' | 'refactor';
export type StepStatus = 'pending' | 'in-progress' | 'done' | 'failed';

export interface PlanStep {
  index: number;
  type: StepType;
  description: string;
  status: StepStatus;
  modelHint?: 'planner-heavy' | 'coder-light' | 'inline-fast';
  artifactPath?: string | null;
  resultSummary?: string;
  startTime?: string | null;
  endTime?: string | null;
}

export interface Plan {
  id: string;
  createdAt: string;
  status: 'planning' | 'executing' | 'completed' | 'failed';
  taskDescription: string;
  currentStepIndex: number;
  steps: PlanStep[];
  getPendingStep(): PlanStep | undefined;
  toJSON(): Record<string, unknown>;
}

/** Create a new plan with defaults. */
export function createPlan(id: string, description: string): Plan {
  return makePlan(id, 'planning', description);
}

/** Restore a plan from its JSON serialization (round-trip). */
export function createPlanFromJson(json: string): Plan {
  const data = JSON.parse(json);
  return makePlan(
    data.id,
    data.status as Plan['status'],
    data.taskDescription,
    data.currentStepIndex ?? -1,
    data.steps,
  );
}

/** Internal constructor shared by factory and deserialization. */
function makePlan(
  id: string,
  status: Plan['status'],
  taskDescription: string,
  currentStepIndex = -1,
  steps: PlanStep[] = [],
): Plan {
  return {
    id,
    createdAt: new Date().toISOString(),
    status,
    taskDescription,
    currentStepIndex,
    steps,

    /** Return first pending step *after* currentStepIndex (J3). */
    getPendingStep() {
      const idx = this.currentStepIndex;
      return this.steps.find((s) => s.status === 'pending' && s.index > idx);
    },

    toJSON(): Record<string, unknown> {
      return {
        id: this.id,
        createdAt: this.createdAt,
        status: this.status,
        taskDescription: this.taskDescription,
        currentStepIndex: this.currentStepIndex,
        steps: this.steps,
      };
    },
  };
}
