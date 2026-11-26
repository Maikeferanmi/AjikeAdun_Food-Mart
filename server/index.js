const path = require('node:path');
const { createApp } = require('./app');

const port = Number(process.env.PORT) || 3000;
const localUrl = `http://localhost:${port}`;
const databasePath = process.env.AJIKE_DATABASE || path.join(__dirname, '..', 'data', 'ajike.sqlite');
const { app, db } = createApp({ databasePath });

const server = app.listen(port, () => {
  console.log('\nAjike Adun Food Mart is ready.');
  console.log(`Website: ${localUrl}`);
  console.log(`Admin login: ${localUrl}/admin/login`);
  console.log('In the VS Code terminal, hold Ctrl and click a URL, or copy it into your browser.\n');
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
