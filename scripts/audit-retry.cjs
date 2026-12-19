// Only retry audit issues created by the same identity as the workflow's PAT.
const marker = '<!-- site-audit:retry -->';
const cooldown = 24 * 60 * 60 * 1000;

module.exports = async function retryAudit(github, repo, issue, now = Date.now()) {
  const {data: actor} = await github.rest.users.getAuthenticated();
  if (issue.user.id !== actor.id || issue.locked || issue.pull_request) return;
  const params = {...repo, issue_number: issue.number};
  const comments = await github.paginate(github.rest.issues.listComments, {...params, per_page: 100});
  const requests = comments.filter(c => c.user.id === actor.id && c.body?.includes('@claude'));
  if (requests.filter(c => c.body.includes(marker)).length >= 2) return;
  const last = requests.at(-1)?.created_at ?? issue.created_at;
  if (!(now - Date.parse(last) >= cooldown)) return;

  const pulls = await github.paginate(github.rest.pulls.list, {...repo, state: 'open', per_page: 100});
  if (pulls.some(pr => pr.head.repo?.full_name === repo.owner + '/' + repo.repo &&
      pr.head.ref.startsWith('claude/issue-' + issue.number + '-'))) return;

  await github.rest.issues.createComment({...params, body: [
    '@claude The latest audit still fails. Use the updated issue and audit files to retry the fix and tests. Follow the assigned branch instructions in the issue.',
    marker,
  ].join('\n\n')});
};
