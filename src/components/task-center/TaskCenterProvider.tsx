"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { TaskCenterCard } from "./TaskCenterCard";

/**
 * Background work the staff member should be able to watch finish.
 *
 * Nothing here knows about e-mail: `track` takes any promise-returning
 * function, shows it in the corner while it runs and reports how it ended.
 * Uploads, imports and bulk edits can use the same call.
 */

export type TaskStatus = "RUNNING" | "SUCCESS" | "FAILED";

export type TrackedTask = {
  id: string;
  title: string;
  detail?: string;
  status: TaskStatus;
  error?: string;
  canRetry: boolean;
};

type TrackOptions = {
  title: string;
  /** Second line — who or what the task is about. */
  detail?: string;
  /** Offers a "Ponovi" button when the task fails. */
  retryable?: boolean;
};

type TaskCenterApi = {
  /**
   * Resolves with `undefined` when the work failed. The card has already told
   * the staff member, so callers never need to catch or toast themselves.
   */
  track: <T>(
    work: () => Promise<T>,
    options: TrackOptions,
  ) => Promise<T | undefined>;
};

const SUCCESS_VISIBLE_MS = 4000;
const MAX_VISIBLE = 4;

const TaskCenterContext = createContext<TaskCenterApi | null>(null);

let taskCounter = 0;

/** Keeps every unfinished and failed task; only settled successes are shed. */
function withinLimit(tasks: TrackedTask[]) {
  if (tasks.length <= MAX_VISIBLE) return tasks;
  const oldestSuccess = tasks.findIndex((task) => task.status === "SUCCESS");
  if (oldestSuccess === -1) return tasks;
  return tasks.filter((_, index) => index !== oldestSuccess);
}

export function TaskCenterProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [tasks, setTasks] = useState<TrackedTask[]>([]);
  const work = useRef(new Map<string, () => Promise<unknown>>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const patch = useCallback((id: string, changes: Partial<TrackedTask>) => {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, ...changes } : task)),
    );
  }, []);

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    work.current.delete(id);
    setTasks((current) => current.filter((task) => task.id !== id));
  }, []);

  const run = useCallback(
    async (id: string) => {
      const job = work.current.get(id);
      if (!job) return undefined;
      patch(id, { status: "RUNNING", error: undefined });
      try {
        const value = await job();
        patch(id, { status: "SUCCESS" });
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), SUCCESS_VISIBLE_MS),
        );
        return value;
      } catch (error) {
        patch(id, {
          status: "FAILED",
          error:
            error instanceof Error ? error.message : "Radnja nije uspjela.",
        });
        return undefined;
      }
    },
    [dismiss, patch],
  );

  const api = useMemo<TaskCenterApi>(
    () => ({
      track: <T,>(job: () => Promise<T>, options: TrackOptions) => {
        const id = `task-${++taskCounter}`;
        work.current.set(id, job);
        setTasks((current) =>
          withinLimit([
            ...current,
            {
              id,
              title: options.title,
              detail: options.detail,
              status: "RUNNING",
              canRetry: options.retryable ?? false,
            },
          ]),
        );
        return run(id) as Promise<T | undefined>;
      },
    }),
    [run],
  );

  return (
    <TaskCenterContext.Provider value={api}>
      {children}
      <TaskCenterCard tasks={tasks} onRetry={run} onDismiss={dismiss} />
    </TaskCenterContext.Provider>
  );
}

export function useTaskCenter(): TaskCenterApi {
  const api = useContext(TaskCenterContext);
  if (!api) {
    throw new Error("useTaskCenter requires <TaskCenterProvider>.");
  }
  return api;
}
