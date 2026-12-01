// Sets a new password for the admin account (ADMIN_EMAIL in server/.env).
// Run from the project folder:   npm run set-admin-password
// The password is typed privately in the terminal: it isn't shown on screen,
// saved in any file, or sent anywhere except (hashed) to the database.
import 'dotenv/config';
import readline from 'node:readline';
import bcrypt from 'bcryptjs';
import { createClient } from '@libsql/client';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
if (!email) {
  console.error('ADMIN_EMAIL is not set in server/.env');
  process.exit(1);
}

const url = process.env.TURSO_DATABASE_URL || `file:${path.join(__dirname, '..', 'data', 'zevon.db')}`;
const db = process.env.TURSO_AUTH_TOKEN
  ? createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
  : createClient({ url });

// One prompt session for both questions. Typed characters are never echoed
// (only the questions themselves are written), and lines are queued so it
// also works when input is piped in.
const PROMPTS = new Set();
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
rl._writeToOutput = (text) => {
  if (PROMPTS.has(text) || text === '\r\n' || text === '\n') rl.output.write(text);
  // show a * for each character typed so it's clear the keys are landing
  else if (text.length === 1 && text >= ' ') rl.output.write('*');
};
const lines = [];
const waiters = [];
rl.on('line', (line) => (waiters.length ? waiters.shift()(line) : lines.push(line)));
const askHidden = (question) => {
  PROMPTS.add(question);
  rl.output.write(question);
  return new Promise((resolve) => {
    const done = (answer) => {
      rl.output.write('\n');
      resolve(answer);
    };
    if (lines.length) done(lines.shift());
    else waiters.push(done);
  });
};
const finish = (code) => {
  rl.close();
  process.exit(code);
};

const { rows } = await db.execute({ sql: 'SELECT id, role FROM users WHERE email = ?', args: [email] });
if (!rows.length) {
  console.error(`No account found for ${email}. Sign up on the site with that email first.`);
  finish(1);
}

console.log(`\nSetting a new password for the admin account: ${email}`);
console.log(`Database: ${url.startsWith('file:') ? 'local file' : 'live (Turso)'}\n`);

console.log('Type your new password and press Enter. Each key shows as *.');
const password = await askHidden('New password (at least 8 characters): ');
if (password.length < 8) {
  console.error('Password must be at least 8 characters. Nothing was changed.');
  finish(1);
}
const confirm = await askHidden('Type it again: ');
if (password !== confirm) {
  console.error("Those passwords don't match. Nothing was changed.");
  finish(1);
}

const hash = await bcrypt.hash(password, 12);
await db.execute({ sql: 'UPDATE users SET password_hash = ?, role = ? WHERE id = ?', args: [hash, 'admin', rows[0].id] });
console.log(`\n✓ Password updated. Sign in at /login with ${email} and your new password.\n`);
finish(0);
