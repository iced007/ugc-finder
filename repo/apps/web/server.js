// The cPanel build copies the standalone output from apps/web/.next/standalone/apps/web/.
// Startup file for cPanel (Passenger) hosting. Netlify does not use it.
// Passenger sets PORT (sometimes a socket path, so it is passed through as is).
/* eslint-disable @typescript-eslint/no-require-imports */
const { createServer } = require("http");
const next = require("next");

const port = process.env.PORT || 3000;
const app = next({ dev: false });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`JORA ready on ${port}`);
  });
});
