const { openDatabase } = require('../server/database');
const { hashPassword } = require('../server/security');
const catalog = require('../js/data/catalog');
const { ask, askNewPassword, databasePath, validEmail } = require('./prompts');

async function main() {
  const db = openDatabase(databasePath(), catalog.initialProducts);
  try {
    const email = (await ask('Administrator email: ')).toLowerCase();
    if (!validEmail(email)) {
      throw new Error('Enter a valid administrator email address.');
    }
    const password = await askNewPassword();
    const passwordHash = await hashPassword(password);
    db.prepare(`
      INSERT INTO admins (email, password_hash, role, created_at)
      VALUES (?, ?, 'admin', ?)
    `).run(email, passwordHash, new Date().toISOString());
    console.log(`Administrator account created for ${email}.`);
  } finally {
    db.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
