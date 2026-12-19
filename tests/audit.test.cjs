const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const {join} = require('node:path');
const retry = require('../scripts/audit-retry.cjs');

const dir = fs.mkdtempSync(join(require('node:os').tmpdir(), 'audit-'));
test.after(() => fs.rmSync(dir, {recursive: true, force: true}));
const workflow = name => JSON.parse(execFileSync('ruby', ['--disable-gems', '-ryaml', '-rjson', '-e',
  'puts JSON.generate(YAML.load_file(ARGV.first)["jobs"])', '.github/workflows/' + name + '.yml']));
const gate = workflow('claude-auto-pr')['ensure-pr'];
const step = name => gate.steps.find(s => s.name === name).run;

for (const [name, states, behind, expected] of [
  ['no reviews', [], 0, 'Squash-merged'],
  ['current change request', ['CHANGES_REQUESTED'], 0, 'Held for changes requested by alice'],
  ['approval resumes', ['CHANGES_REQUESTED', 'APPROVED'], 0, 'Squash-merged'],
  ['base moved', [], 1, 'Updating from main'],
]) {
  test('merge decision and summary: ' + name, () => {
    const env = {...process.env, RUNNER_TEMP: dir, GITHUB_ENV: join(dir, 'env'),
      GITHUB_STEP_SUMMARY: join(dir, 'summary'), PR_URL: 'test', PR_NUMBER: '42',
      REPO: 'org/site', PUSH_SHA: 'abcd', BEHIND: String(behind),
      REVIEWS: states.map((state,id) => JSON.stringify({user:'alice', id, state, commit_id:'abcd'})).join('\n')};
    const mock = `
      gh() {
        case "$*" in
          *reviews*) echo "$REVIEWS" ;;
          *compare*) echo "$BEHIND" ;;
          "pr merge"*|"pr update-branch"*) echo "$*" ;;
          *) exit 2 ;;
        esac
      }
    `;
    const log = execFileSync('bash', ['-ec', mock + step('Merge PR')], {env, encoding:'utf8'});
    assert.equal(log.includes('pr merge'), expected === 'Squash-merged');
    assert.equal(log.includes('pr update-branch'), behind === 1);
    env.MERGE_REASON = fs.readFileSync(env.GITHUB_ENV,'utf8').trim().split('MERGE_REASON=').at(-1);
    execFileSync('bash', ['-ec', step('Summarize merge decision')], {env});
    assert.ok(fs.readFileSync(env.GITHUB_STEP_SUMMARY,'utf8').includes(expected));
  });
}

test('audit retries respect cooldown, actor, cap and open PRs', async () => {
  const day = 86400000;
  const user = {id: 7};
  const issue = {user, number: 42, created_at: new Date(0).toISOString()};
  const comments = [], pulls = [];
  const github = {paginate: async list => list, rest: {
    users: {getAuthenticated: async () => ({data:user})},
    pulls: {list: pulls},
    issues: {listComments: comments, createComment: async ({body}) => {
      assert.match(body, /^@claude /);
      comments.push({body, user, created_at: new Date(now).toISOString()});
    }},
  }};
  let now;
  async function check(time, count) {
    now = time;
    await retry(github, {owner:'org',repo:'site'}, issue, now);
    assert.equal(comments.length, count);
  }
  await check(day - 1, 0);
  issue.user = {id:8};
  await check(day, 0);
  issue.user = user;
  pulls.push({head:{repo:{full_name:'org/site'},ref:'claude/issue-42-date'}});
  await check(day, 0);
  pulls.pop();
  await check(day, 1);
  await check(2*day - 1, 1);
  await check(2*day, 2);
  await check(5*day, 2);
});

test('real LHCI assertions produce median scores and reject missing or partial data', () => {
  const results = join(dir,'.lighthouseci');
  fs.mkdirSync(results);
  const url = 'https://provenance-emu.com/';
  [0.68,0.69,0.98].forEach((score,i) => {
    const report = {requestedUrl:url, finalUrl:url, finalDisplayedUrl:url, lighthouseVersion:'11.7.0',
      audits:{}, categories:{performance:{score}, accessibility:{score:1}, seo:{score:1}, 'best-practices':{score:0.9}}};
    fs.writeFileSync(join(results,'lhr-' + i + '.json'), JSON.stringify(report));
  });
  execFileSync('lhci', ['assert', '--config=' + join(process.cwd(), '.lighthouserc.yml')], {cwd:dir});
  const file = join(results,'assertion-results.json');
  const read = () => execFileSync('python3',['scripts/lighthouse-scores.py',file], {encoding:'utf8',stdio:'pipe'});
  assert.equal(read(), 'performance=69\naccessibility=100\nbest_practices=90\nseo=100\n');
  const records = JSON.parse(fs.readFileSync(file));
  records[0].values.pop();
  fs.writeFileSync(file, JSON.stringify(records));
  assert.throws(read, /three valid/);
  fs.writeFileSync(file, '[]');
  assert.throws(read, /homepage assertion/);
  fs.unlinkSync(file);
  assert.throws(read, /assertions incomplete/);
});

test('missing measurements preserve issues, a failing audit retries, recovery closes', async () => {
  const script = workflow('site-audit')['update-status'].steps
    .find(s => s.name === 'Open or close issues per audit check').with.script;
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const run = new AsyncFunction('github','context','process','require',script);
  const calls = [];
  const user = {id:1};
  const existing = {number:42, user, created_at:'2025-01-01T00:00:00Z',
    title:'[Fix] Lighthouse performance score below threshold'};
  const github = {paginate: async list => list, rest:{
    users:{getAuthenticated: async () => ({data:user})}, pulls:{list:[]},
    issues:{listForRepo:[existing], listComments:[], createLabel:async () => {},
      update:async x => calls.push(x.state || 'refresh'),
      createComment:async x => calls.push(x.body.startsWith('@claude') ? 'retry' : 'comment')},
  }};
  const context = {repo:{owner:'org', repo:'site'}, serverUrl:'https://github.com',runId:1};
  const env = {GITHUB_WORKSPACE:process.cwd(), LH_SUMMARY_DIR:dir};
  await run(github,context,{env},require);
  assert.deepEqual(calls, []);
  env.PERF = '69';
  await run(github,context,{env},require);
  assert.deepEqual(calls, ['refresh','retry']);
  env.PERF = '70';
  await run(github,context,{env},require);
  assert.deepEqual(calls.slice(2), ['comment','closed']);
});

test('missing scores preserve the latest fetched report while other status fields refresh', () => {
  const commit = workflow('site-audit')['update-status'].steps.find(s => s.name === 'Commit status update');
  const root = fs.mkdtempSync(join(dir, 'status-'));
  fs.mkdirSync(join(root, 'data'));
  const file = join(root, 'data/status.json');
  const save = value => fs.writeFileSync(file, JSON.stringify(value));
  const latest = {performance:91, report_url:'latest'};
  fs.writeFileSync(join(root,'latest.json'), JSON.stringify({lighthouse:latest}));
  for (const PERF of ['', '0', '72']) {
    const generated = {performance:Number(PERF)};
    save({lighthouse:generated, html_check:{passed:true}});
    const script = commit.run.replaceAll('/tmp/status_generated.json', 'generated.json');
    execFileSync('bash', ['-ec', `
      git() { if [[ "$1" == reset ]]; then cp latest.json data/status.json; fi; }
      ${script}`], {cwd:root, env:{...process.env, PERF}});
    assert.deepEqual(JSON.parse(fs.readFileSync(file)), {
      lighthouse:PERF ? generated : latest, html_check:{passed:true},
    });
  }
});
