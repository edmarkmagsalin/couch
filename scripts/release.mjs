import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const manifestPath = 'apps/extension/public/manifest.json';
const remote = 'couch';
const mainBranch = 'main';
const coAuthor = 'Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>';

function git(args, options = {}) {
  const output = execFileSync('git', args, { encoding: 'utf8', ...options });
  return typeof output === 'string' ? output.trim() : '';
}

// `current` tags the manifest's version as it is, such as the one already sent to the store.
const bump = process.argv[2] ?? 'minor';
if (!['current', 'minor', 'major'].includes(bump)) {
  throw new Error('Use: pnpm release [current|minor|major]');
}

if (git(['branch', '--show-current']) !== mainBranch) {
  throw new Error(`Releases must be created from ${mainBranch}.`);
}

if (git(['status', '--porcelain'])) {
  throw new Error('Commit or discard all worktree changes before releasing.');
}

const remoteBranches = git(['ls-remote', '--heads', remote, `refs/heads/${mainBranch}`]);
if (!remoteBranches) {
  throw new Error(`Could not find ${remote}/${mainBranch}.`);
}

const source = readFileSync(manifestPath, 'utf8');
const manifest = JSON.parse(source);
const versionParts = manifest.version.split('.');

if (versionParts.length !== 2 || !versionParts.every((part) => /^\d+$/.test(part))) {
  throw new Error('Manifest version must use n.n format');
}

const [major, minor] = versionParts.map(Number);
const version = {
  current: manifest.version,
  minor: `${major}.${minor + 1}`,
  major: `${major + 1}.0`,
}[bump];
const tag = `v${version}`;

if (git(['tag', '--list', tag])) {
  throw new Error(`Tag ${tag} already exists locally.`);
}

if (git(['ls-remote', '--tags', remote, `refs/tags/${tag}`])) {
  throw new Error(`Tag ${tag} already exists on ${remote}.`);
}

// Replaces only the version, so the rest of the file keeps its layout.
writeFileSync(manifestPath, source.replace(/("version":\s*)"[^"]*"/, `$1"${version}"`));

try {
  const packageCheckDirectory = mkdtempSync(join(tmpdir(), 'couch-release-check-'));

  try {
    execFileSync(process.execPath, ['--env-file-if-exists=.env', 'scripts/package.mjs'], {
      env: {
        ...process.env,
        // This only checks that the code builds. GitHub builds the published zip with its own values.
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'placeholder',
        VITE_WEB_URL: 'https://example.com',
        COUCH_PACKAGE_OUTPUT: join(packageCheckDirectory, 'couch-chrome-extension.zip'),
      },
      stdio: 'inherit'
    });
  } finally {
    rmSync(packageCheckDirectory, { recursive: true, force: true });
  }
} catch (error) {
  writeFileSync(manifestPath, source);
  throw error;
}

if (bump !== 'current') {
  try {
    git(['add', manifestPath]);
    git([
      'commit',
      '-m',
      `chore: bump manifest version to ${version}\n\n${coAuthor}`
    ], { stdio: 'inherit' });
  } catch (error) {
    git(['restore', '--staged', manifestPath]);
    writeFileSync(manifestPath, source);
    throw error;
  }
}

git(['tag', '-a', tag, '-m', `Release ${tag}`]);

try {
  git(['push', remote, mainBranch, `refs/tags/${tag}`], { stdio: 'inherit' });
} catch (error) {
  throw new Error(
    `Release ${tag} was tagged locally, but pushing failed. Retry with: git push ${remote} ${mainBranch} ${tag}`,
    { cause: error }
  );
}

console.log(`Released ${tag} to ${remote}/${mainBranch}`);
