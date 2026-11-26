const { openDatabase } = require('../server/database');
const { hashPassword } = require('../server/security');
const catalog = require('../js/data/catalog');
const { ask, askNewPassword, databasePath, validEmail } = require('./prompts');

async function main() {
  const db = openDatabase(databasePath(), catalog.initialProducts);
  try {
    const email = (await ask('Administrator email to reset: ')).toLowerCase();
    if (!validEmail(email)) {
      throw new Error('Enter a valid administrator email address.');
    }

    const admin = db.prepare('SELECT id FROM admins WHERE email = ?').get(email);
    if (!admin) {
      throw new Error('No administrator exists with that email. No password was changed.');
    }

    const password = await askNewPassword();
    const passwordHash = await hashPassword(password);
    db.transaction(() => {
      db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(passwordHash, admin.id);
      db.prepare('DELETE FROM sessions WHERE admin_id = ?').run(admin.id);
    })();

    console.log(`Administrator password reset for ${email}. Please sign in again.`);
  } finally {
    db.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
