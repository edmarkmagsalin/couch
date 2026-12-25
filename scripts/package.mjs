import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

// Vite puts these into the build, so a package without them would not work.
const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_WEB_URL'];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(`Set ${missing.join(', ')} in the root .env or the environment`);
}
// Catches a local network address left over from development.
if (!process.env.VITE_WEB_URL.startsWith('https://')) {
  throw new Error('VITE_WEB_URL must be the live https:// address');
}

const archiveName = 'couch-chrome-extension.zip';
const archivePath = resolve(process.env.COUCH_PACKAGE_OUTPUT ?? join(tmpdir(), archiveName));
const packageDestination = process.env.COUCH_PACKAGE_DESTINATION;

execFileSync('pnpm', ['--filter', '@couch/extension', 'build'], { stdio: 'inherit' });

mkdirSync(dirname(archivePath), { recursive: true });
rmSync(archivePath, { force: true });
execFileSync('zip', ['-r', archivePath, '.', '-x', '*.DS_Store'], {
  cwd: 'apps/extension/dist',
  stdio: 'inherit',
});

if (packageDestination) {
  mkdirSync(packageDestination, { recursive: true });
  const destinationPath = join(packageDestination, archiveName);
  copyFileSync(archivePath, destinationPath);
  console.log(`Copied package to ${destinationPath}`);
}

console.log(`Created package at ${archivePath}`);
