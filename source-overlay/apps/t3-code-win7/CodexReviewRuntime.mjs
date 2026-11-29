import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { open, realpath } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const git = promisify(execFile);
const maxSourceBytes = 2 * 1024 * 1024;
const draftDirectoryPrefix = '审查工作目录 / Review working directory: ';

export function reviewDraftDirectory(text) {
  const lines = text.split(/\r?\n/u).filter((line) => line.startsWith(draftDirectoryPrefix));
  if (!lines.length) return undefined;
  try {
    const directories = lines.map((line) => JSON.parse(line.slice(draftDirectoryPrefix.length)));
    const [cwd] = directories;
    return typeof cwd === 'string' && path.isAbsolute(cwd) && directories.every((directory) => directory === cwd) ? cwd : null;
  } catch {
    return null;
  }
}

export function makeReviewDraft(cwd, finding) {
  return [
    '请修复下面这一条 Codex 审查问题 / Fix this Codex review finding.',
    draftDirectoryPrefix + JSON.stringify(cwd),
    finding.location ? `${finding.location.path}:${finding.location.start}-${finding.location.end}`
      : '审查位置未确认。请先在此工作目录内定位问题。 / Verify the location within this working directory.',
    `${finding.title}\n${finding.body}`,
  ].filter(Boolean).join('\n');
}

export async function sameReviewDirectory(left, right) {
  if (!left || !right) return false;
  try {
    const [actual, expected] = await Promise.all([realpath(left), realpath(right)]);
    return path.relative(actual, expected) === '';
  } catch {
    return false;
  }
}

async function reviewGit(cwd, args) {
  const result = await git('git', ['--no-optional-locks', ...args], { cwd, windowsHide: true, timeout: 5000 });
  return result.stdout.trim();
}

export async function resolveReviewWorktree(cwd, scope, branch) {
  const workingDirectory = await realpath(cwd);
  const root = await realpath(await reviewGit(workingDirectory, ['rev-parse', '--show-toplevel']));
  if (scope === 'uncommittedChanges') return { workingDirectory, root, target: { type: scope } };
  if (scope !== 'baseBranch' || !branch || branch.length > 255 || branch.startsWith('-')) {
    throw new Error('Missing review base branch.');
  }

  // Match T3's branch resolver. Fully qualified refs cannot be shadowed by local names.
  const refs = branch.startsWith('refs/heads/') || branch.startsWith('refs/remotes/')
    ? [branch] : [`refs/remotes/${branch}`, `refs/heads/${branch}`];
  for (const ref of refs) {
    const revision = await reviewGit(root, ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]).catch(() => null);
    if (revision && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(revision)) {
      await reviewGit(root, ['merge-base', 'HEAD', revision]);
      // Pin the exact selected ref so Codex does not substitute its upstream when it resolves the base.
      return { workingDirectory, root, target: { type: scope, branch: revision } };
    }
  }
  throw new Error('Review base branch was not found in this worktree.');
}

export function parseReviewText(text) {
  if (typeof text !== 'string' || !text.trim() || text === 'Reviewer failed to output a response.') return null;
  const lines = text.split(/\r?\n/u);
  let heading = lines.findLastIndex((line, index) =>
    /^(?:Full review comments|Review comment):$/u.test(line) &&
    lines.slice(index + 1).find((line) => line.trim())?.startsWith('- '));
  if (heading < 0) heading = lines.length;
  const findings = [];
  for (const line of lines.slice(heading + 1)) {
    if (line.startsWith('- ')) {
      const index = line.lastIndexOf(' — ');
      const finding = {
        title: line.slice(2, index < 0 ? undefined : index),
        reportedLocation: index < 0 ? '' : line.slice(index + 3),
        body: '',
      };
      findings.push(finding);
    } else if (findings.length) {
      const finding = findings.at(-1);
      finding.body += `${line.startsWith('  ') ? line.slice(2) : line}\n`;
    }
  }
  return {
    summary: lines.slice(0, heading).join('\n').trim(),
    findings: findings.map((finding) => ({ ...finding, body: finding.body.trim() })),
  };
}

async function inspectReviewLocation(reported, root, workingDirectory) {
  const match = /^(.*):(\d+)-(\d+)$/u.exec(reported);
  if (!match) return null;
  const [, absoluteFile, firstLine, lastLine] = match;
  const start = Number(firstLine);
  const end = Number(lastLine);
  if (!path.isAbsolute(absoluteFile) || !Number.isSafeInteger(end) || start < 1 || end < start) return null;

  const inside = (base, file) => {
    const relative = path.relative(base, file);
    return relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
      ? relative : null;
  };
  // Check both the spelling and the resolved target. A symlink into another worktree is out of scope.
  if (!inside(root, absoluteFile)) return null;
  try {
    const file = await realpath(absoluteFile);
    const relative = inside(workingDirectory, file);
    if (!relative || !inside(root, file)) return null;
    const handle = await open(file, 'r');
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size > maxSourceBytes) return null;
      const data = Buffer.alloc(stat.size);
      const { bytesRead } = await handle.read(data, 0, data.length, 0);
      if (data.includes(0)) return null;
      const text = new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, bytesRead));
      const content = text.split(/\r\n|\n|\r/u);
      if (content.at(-1) === '') content.pop();
      if (end > content.length) return null;
      return {
        location: { path: relative.split(path.sep).join('/'), start, end },
        fileDigest: createHash('sha256').update(data.subarray(0, bytesRead)).digest('hex'),
      };
    } finally {
      await handle.close();
    }
  } catch {
    return null;
  }
}

export async function refreshReviewLocation(finding, worktree) {
  if (!finding.fileDigest) return null;
  const location = await inspectReviewLocation(finding.reportedLocation, worktree.root, worktree.workingDirectory);
  return location?.fileDigest === finding.fileDigest ? location.location : null;
}

export async function reviewFindings(result, worktree) {
  return {
    summary: result.summary,
    findings: await Promise.all(result.findings.map(async (finding) => ({
      ...finding,
      ...(await inspectReviewLocation(finding.reportedLocation, worktree.root, worktree.workingDirectory) ?? { location: null }),
    }))),
  };
}

export function recordReviewNotification(state, notification) {
  const { method, params } = notification;
  if (params?.threadId !== state.threadId) return;
  if (method === 'turn/started' && params.turn?.rootTurnId && params.turn.id) {
    state.activeTurns.set(params.turn.rootTurnId, params.turn.id);
    return;
  }
  const turnId = method === 'turn/completed' ? params.turn?.id : params.turnId;
  if (typeof turnId !== 'string' || (state.turnId && state.turnId !== turnId)) return;
  if (method === 'item/completed' && params.item?.type === 'exitedReviewMode') {
    state.outputs.set(turnId, params.item.review);
  }
  if (method === 'error' && params.willRetry === false) state.failed.add(turnId);
  if (method === 'turn/completed') state.completed.set(turnId, params.turn.status);
}

export function readReviewOutcome(state) {
  const status = state.completed.get(state.turnId);
  if (status === undefined) return null;
  if (status === 'interrupted') return { status: 'cancelled' };
  if (status !== 'completed' || state.failed.has(state.turnId)) return { status: 'failed' };
  const result = parseReviewText(state.outputs.get(state.turnId));
  return result ? { status: result.findings.length ? 'findings' : 'clean', result } : { status: 'failed' };
}
