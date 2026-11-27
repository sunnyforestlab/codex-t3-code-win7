const concurrentLookup = [
  '\t\tconst [localInputExists, remoteExists] = yield* all$6([executeGit("GitVcsDriver.switchRef.localInputExists"',
  '\n\t\tconst localTrackingBranch = remoteExists && !localInputExists',
];

export function patchServerGitCheckout(runtime) {
  const [start, end] = concurrentLookup;
  const from = runtime.indexOf(start);
  const to = runtime.indexOf(end, from);
  if (from < 0 || to <= from || runtime.lastIndexOf(start) !== from) {
    throw new Error('T3 Git 分支切换入口与固定产物不匹配。');
  }

  // 保留同名本地分支的优先级，避免无关的远端引用查询超时阻断本地切换。
  const lookup = `\t\tconst localInputExists = yield* executeGit("GitVcsDriver.switchRef.localInputExists", input.cwd, [
\t\t\t"show-ref",
\t\t\t"--verify",
\t\t\t"--quiet",
\t\t\t\`refs/heads/\${input.refName}\`
\t\t], { timeoutMs: 5e3, allowNonZeroExit: true }).pipe(map$6((result) => result.exitCode === 0));
\t\tconst remoteExists = !localInputExists ? yield* executeGit("GitVcsDriver.switchRef.remoteExists", input.cwd, [
\t\t\t"show-ref",
\t\t\t"--verify",
\t\t\t"--quiet",
\t\t\t\`refs/remotes/\${input.refName}\`
\t\t], { timeoutMs: 5e3, allowNonZeroExit: true }).pipe(map$6((result) => result.exitCode === 0)) : false;`;
  return runtime.slice(0, from) + lookup + runtime.slice(to);
}
