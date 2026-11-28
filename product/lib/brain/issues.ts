// The office's tasks: GitHub's issues labelled «office», read live. Their stage is one label (THE-FLOW.md), their
// priority a label prio:1…prio:4 (none counts as 3), their deadline the milestone's date or a line «Deadline:
// YYYY-MM-DD», and «before what» GitHub's own «blocked by». The order of «can be done now» here is a simple one: the
// office's clerk keeps the full order in its pinned issue «Do now».
import { officeSettings, readJson } from "./place.ts";

export const STAGES = ["proposed", "not-ready", "ready", "needs-human", "accepted", "on-test"] as const;
export type Stage = (typeof STAGES)[number];

export type Task = {
  number: number;
  title: string;
  url: string;
  open: boolean;
  stage: Stage | null;
  stageLabels: Stage[];
  prio: number;
  deadline: string | null;
  minutes: number | null;
  assignees: string[];
  blockedBy: number;
  createdAt: string;
};

type GitHubIssue = {
  number: number;
  title: string;
  html_url: string;
  state: string;
  body?: string | null;
  labels: ({ name?: string } | string)[];
  assignees?: { login: string }[];
  milestone?: { due_on?: string | null } | null;
  created_at: string;
  pull_request?: unknown;
  issue_dependencies_summary?: { blocked_by?: number };
};

export function taskOf(issue: GitHubIssue): Task {
  const labels = issue.labels.map((l) => (typeof l === "string" ? l : (l.name ?? "")));
  const stageLabels = STAGES.filter((s) => labels.includes(s));
  const prio = Number(labels.find((l) => /^prio:[1-4]$/.test(l))?.slice(5) ?? 3);
  const body = issue.body ?? "";
  const deadline = issue.milestone?.due_on?.slice(0, 10) ?? /^Deadline:\s*(\d{4}-\d\d-\d\d)\s*$/m.exec(body)?.[1] ?? null;
  const minutes = /^Minutes:\s*(\d+)\s*$/m.exec(body)?.[1];
  return {
    number: issue.number,
    title: issue.title,
    url: issue.html_url,
    open: issue.state === "open",
    stage: stageLabels.length === 1 ? stageLabels[0] : null,
    stageLabels,
    prio,
    deadline,
    minutes: minutes ? Number(minutes) : null,
    assignees: (issue.assignees ?? []).map((a) => a.login),
    blockedBy: issue.issue_dependencies_summary?.blocked_by ?? 0,
    createdAt: issue.created_at,
  };
}

/** Ready, open, blocked by nothing: by priority, then deadline, then age. */
export function doableNow(tasks: Task[]): Task[] {
  return tasks
    .filter((t) => t.open && t.stage === "ready" && t.blockedBy === 0)
    .sort((a, b) => a.prio - b.prio || (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || a.createdAt.localeCompare(b.createdAt));
}

export const needsHuman = (tasks: Task[]): Task[] => tasks.filter((t) => t.open && t.stage === "needs-human");

export type TasksRead = { tasks: Task[]; source: string } | { tasks: null; why: string };

/** The tasks: from the file BRAIN_ISSUES_FILE when set (a snapshot, as GitHub's API gives it), else from GitHub. */
export async function readTasks(): Promise<TasksRead> {
  const file = process.env.BRAIN_ISSUES_FILE;
  if (file) {
    const issues = readJson<GitHubIssue[]>(file);
    if (!issues) return { tasks: null, why: `the file BRAIN_ISSUES_FILE names cannot be read` };
    return { tasks: issues.filter((i) => !i.pull_request).map(taskOf), source: "a saved copy of GitHub's issues (BRAIN_ISSUES_FILE)" };
  }
  if (process.env.BRAIN_OFFLINE === "1") return { tasks: null, why: "the setting BRAIN_OFFLINE is on" };
  const { repo } = officeSettings();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return { tasks: null, why: "brain/office.json names no repository" };
  try {
    const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "office-brain" };
    if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const r = await fetch(`https://api.github.com/repos/${repo}/issues?labels=office&state=all&per_page=100`, { headers, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { tasks: null, why: `GitHub answered ${r.status}` };
    const issues = (await r.json()) as GitHubIssue[];
    return { tasks: issues.filter((i) => !i.pull_request).map(taskOf), source: `GitHub, ${repo}` };
  } catch (error) {
    return { tasks: null, why: `GitHub could not be reached (${(error as Error).name})` };
  }
}
