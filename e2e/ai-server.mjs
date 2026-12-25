// A pretend AI service for the browser tests. It works like OpenAI, and it
// always gives the same answer to the call in "draft.spec.ts".
import { createServer } from 'node:http';

const DRAFT = [
  {
    section: 1,
    type: 'text',
    text: 'Nobody can buy your plants on a phone.',
    quote: 'nobody can buy anything on the phone',
  },
  {
    section: 2,
    type: 'item',
    title: 'Shop for phones',
    details: 'Your customers choose a plant and pay with a card.',
    quote: 'a shop where people can pay with a card',
  },
  {
    section: 2,
    type: 'item',
    title: 'Newsletter',
    details: 'You write to all customers on March 14.',
    quote: 'they also want a newsletter for everyone',
  },
];
const IMPROVED = {
  shorter: [{ text: 'Buy on a phone.' }],
  split: [
    { title: 'Plant pages', text: 'Your customers choose a plant.' },
    { title: 'Payment', text: 'They pay with a card.' },
  ],
};

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

createServer(async (request, response) => {
  if (request.method !== 'POST') return response.end('ready');
  let body = '';
  for await (const piece of request) body += piece;
  const { messages } = JSON.parse(body);
  const user = messages.at(-1).content;
  if (user.includes('AI IS BROKEN')) {
    response.writeHead(500);
    return response.end();
  }
  const lines = user.includes('<sections>')
    ? DRAFT
    : user.includes('two items')
      ? IMPROVED.split
      : IMPROVED.shorter;
  response.writeHead(200, { 'Content-Type': 'text/event-stream' });
  for (const line of lines) {
    const content = `${JSON.stringify(line)}\n`;
    response.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
    await wait(250);
  }
  response.end('data: [DONE]\n\n');
}).listen(Number(process.env.PORT), 'localhost');
