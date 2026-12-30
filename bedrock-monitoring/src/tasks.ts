// src/tasks.ts
// Every AI task of the library gets its own max_tokens limit.
export type TaskName = 'genre' | 'blurb' | 'recommendation';

export interface TaskConfig {
  maxTokens: number;
  system: string;
}

export const TASKS: Record<TaskName, TaskConfig> = {
  genre: {
    maxTokens: 64,
    system: 'Assign the book to exactly one genre. Reply with the genre only.',
  },
  blurb: {
    maxTokens: 600,
    system: 'Write a blurb with at most 120 words.',
  },
  recommendation: {
    maxTokens: 400,
    system: 'Recommend three similar books and justify each recommendation in one sentence.',
  },
};

export function isTaskName(value: unknown): value is TaskName {
  return typeof value === 'string' && value in TASKS;
}
