import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const routes = {
  "/": "./index.html",
  "/basic": "./basic-demo.html",
  "/web-app": "./web-app-demo.html",
  "/newsletter-warnings": "./newsletter-warnings.html",
  "/campaign": "./campaign.html",
};

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;

  const file = routes[pathname];

  if (!file) {
    response.writeHead(404);
    response.end("This page does not exist");
    return;
  }

  try {
    const html = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(html);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500);
    response.end("The demo file could not be loaded");
  }
});

server.on("error", (error) => {
  console.error(`The server could not start: ${error.message}`);
  process.exitCode = 1;
});

server.listen(4173, "127.0.0.1", () => {
  console.log("Demo: http://127.0.0.1:4173");
  console.log("Stop the server with Ctrl+C.");
});
