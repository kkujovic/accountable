// Stands in for OpenRouter in the end-to-end tests, one for each worker. It answers that worker's backend
// with the replies a test queues, in order, and keeps what it was sent. Node runs it as it is, so it can
// only use TypeScript that comes out by removing the types.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

/** One answer for the next request, with OpenRouter's status and body. */
export type StandInReply = { status?: number; body: unknown };

let queued: StandInReply[] = [];
let sent: unknown[] = [];

// With nothing queued the panel says so, rather than the test waiting for a reply that never comes.
const UNQUEUED: StandInReply = { body: { choices: [{ message: { content: "The test queued no reply." } }] } };

async function bodyOf(request: IncomingMessage) {
  let text = "";
  for await (const chunk of request.setEncoding("utf8")) text += chunk;
  return text ? JSON.parse(text) : null;
}

function answer(response: ServerResponse, { status = 200, body }: StandInReply) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const route = `${request.method} ${request.url}`;
  if (route === "POST /chat/completions") {
    sent.push(await bodyOf(request));
    answer(response, queued.shift() ?? UNQUEUED);
  } else if (route === "POST /queue") {
    queued.push(...(await bodyOf(request)));
    answer(response, { body: {} });
  } else if (route === "GET /sent") {
    answer(response, { body: sent });
  } else if (route === "POST /reset") {
    queued = [];
    sent = [];
    answer(response, { body: {} });
  } else if (route === "GET /") {
    answer(response, { body: {} });
  } else {
    answer(response, { status: 404, body: {} });
  }
}

createServer((request, response) => void handle(request, response)).listen(Number(process.argv[2]), "127.0.0.1");
