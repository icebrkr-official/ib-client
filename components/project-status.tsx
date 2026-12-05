import { CalendarDays, Flag } from "lucide-react";
import { StatusBadge } from "./ui/primitives";
import { formatDate } from "@/lib/format";
import type { ProjectInfo } from "@/lib/types";

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-gradient-to-r from-accent-500 to-signal-green transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}

export function ProjectSummary({ project, compact }: { project: ProjectInfo; compact?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{project.name || "Engagement"}</p>
          {project.phase && <p className="text-sm text-slate-500">Current phase: {project.phase}</p>}
        </div>
        <StatusBadge status={project.status} />
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-xs text-slate-500">
          <span>Overall progress</span>
          <span className="font-semibold text-slate-700">{project.progress}%</span>
        </div>
        <ProgressBar value={project.progress} />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4 text-slate-400" /> Start: {formatDate(project.startDate)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Flag className="size-4 text-slate-400" /> Target: {formatDate(project.targetDate)}
        </span>
      </div>
      {!compact && project.summary && <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{project.summary}</p>}
    </div>
  );
}
