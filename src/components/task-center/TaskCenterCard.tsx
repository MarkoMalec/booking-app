"use client";

import { AlertTriangle, Check, LoaderCircle, RotateCw, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { TrackedTask, TaskStatus } from "./TaskCenterProvider";

/**
 * The corner stack. Successes fade themselves out; failures stay until the
 * staff member retries or dismisses them, because an unnoticed failure is the
 * whole problem this exists to solve.
 */
export function TaskCenterCard({
  tasks,
  onRetry,
  onDismiss,
}: {
  tasks: TrackedTask[];
  onRetry: (id: string) => void;
  onDismiss: (id: string) => void;
}) {
  if (tasks.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      /* Above the scheduler's fixed editing layer (2147483000) and the dialogs
         that open on top of it, so a running task is never hidden. */
      className="pointer-events-none fixed bottom-[calc(1rem+var(--island-space,0px))] right-4 z-2147483002 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
    >
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onRetry={() => onRetry(task.id)}
          onDismiss={() => onDismiss(task.id)}
        />
      ))}
    </div>
  );
}

function TaskRow({
  task,
  onRetry,
  onDismiss,
}: {
  task: TrackedTask;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const failed = task.status === "FAILED";
  return (
    <div
      className={`pointer-events-auto overflow-hidden rounded-xl border bg-background shadow-lg ${
        failed ? "border-destructive/40" : ""
      }`}
    >
      <div className="flex items-start gap-3 p-3">
        <StatusIcon status={task.status} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{task.title}</p>
          <p
            className={`mt-0.5 line-clamp-2 text-xs ${
              failed ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {failed ? (task.error ?? "Radnja nije uspjela.") : task.detail}
          </p>
        </div>
        {task.status !== "RUNNING" && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Zatvori"
            className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {task.status === "RUNNING" && (
        <div className="h-0.5 w-full overflow-hidden bg-muted">
          <div className="h-full w-1/3 animate-task-progress rounded-full bg-primary" />
        </div>
      )}

      {failed && task.canRetry && (
        <div className="flex justify-end border-t bg-muted/40 px-3 py-2">
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RotateCw className="size-3.5" />
            Pokušaj ponovno
          </Button>
        </div>
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: TaskStatus }) {
  if (status === "RUNNING") {
    return (
      <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin text-primary" />
    );
  }
  if (status === "SUCCESS") {
    return <Check className="mt-0.5 size-4 shrink-0 text-primary" />;
  }
  return <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />;
}
