const path = require('node:path');
const readline = require('node:readline');

function ask(prompt) {
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => terminal.question(prompt, answer => {
    terminal.close();
    resolve(answer.trim());
  }));
}

function askPassword(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Run this command in an interactive terminal so password input remains hidden.');
  }

  return new Promise((resolve, reject) => {
    const output = process.stdout;
    let answer = '';
    output.write('(Password input is hidden; nothing will appear while typing.)\n');
    output.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    const finish = (error) => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener('data', onData);
      output.write('\n');
      if (error) reject(error);
      else resolve(answer);
    };
    const onData = chunk => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') return finish(new Error('Setup cancelled.'));
        if (character === '\r' || character === '\n') return finish();
        if (character === '\u007f' || character === '\b') {
          answer = answer.slice(0, -1);
        } else if (character >= ' ') {
          answer += character;
        }
      }
    };
    process.stdin.on('data', onData);
  });
}

async function askNewPassword() {
  const password = await askPassword('Administrator password (12+ characters): ');
  if (password.length < 12 || password.length > 128) {
    throw new Error('The administrator password must contain 12 to 128 characters.');
  }

  const confirmation = await askPassword('Confirm administrator password: ');
  if (password !== confirmation) {
    throw new Error('Passwords do not match. No password was changed.');
  }

  return password;
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function databasePath() {
  return process.env.AJIKE_DATABASE || path.join(__dirname, '..', 'data', 'ajike.sqlite');
}

module.exports = { ask, askNewPassword, databasePath, validEmail };
