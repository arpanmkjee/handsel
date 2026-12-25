import Anthropic from '@anthropic-ai/sdk';
import type { Bindings, CloudflareAi } from '../env';
import { isLocal } from '../lib/settings';
import type { Prompt } from './prompt';

/** The only thing that Handsel needs from an AI: text that arrives piece by piece. */
export interface AiService {
  /** The page names it before the freelancer sends a text to it. */
  name: string;
  write(prompt: Prompt): AsyncIterable<string>;
}

export class AiError extends Error {}

const DEFAULT_MODEL = 'claude-opus-5-6';
/** It has a daily free amount, and it can read a long call. */
const CLOUDFLARE_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const MAX_TOKENS = 32_000;

const claude = (key: string, model: string): AiService => ({
  name: 'Claude (Anthropic)',
  async *write({ system, user }) {
    const client = new Anthropic({ apiKey: key, maxRetries: 1 });
    const stream = client.beta.messages.stream({
      model,
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: 'user', content: user }],
      // Older and smaller models refuse these two, so another model gets its own defaults.
      ...(model === DEFAULT_MODEL
        ? {
            output_config: { effort: 'medium' as const },
            // Another Claude model answers when the first one refuses a harmless text.
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default' as const,
          }
        : {}),
    });
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield event.delta.text;
      }
    }
    const { stop_reason: reason } = await stream.finalMessage();
    if (reason !== 'end_turn') throw new AiError(`The AI stopped early: ${reason}.`);
  },
});

/** The text in one event of a service that works like OpenAI, or of Cloudflare. */
function readEvent(line: string): string {
  if (!line.startsWith('data:')) return '';
  const data = line.slice(5).trim();
  if (!data || data === '[DONE]') return '';
  const { choices, error, response } = JSON.parse(data);
  if (error) throw new AiError(`The AI service sent an error: ${error.message ?? 'unknown'}`);
  // Some models of Cloudflare send only this.
  if (typeof response === 'string') return response;
  const [choice] = choices ?? [];
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new AiError(`The AI stopped early: ${choice.finish_reason}.`);
  }
  return choice?.delta?.content ?? '';
}

export async function* linesOf(pieces: AsyncIterable<string>): AsyncIterable<string> {
  let rest = '';
  for await (const piece of pieces) {
    rest += piece;
    const lines = rest.split('\n');
    rest = lines.pop() ?? '';
    yield* lines;
  }
  if (rest) yield rest;
}

async function* piecesIn(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  for await (const line of linesOf(body.pipeThrough(new TextDecoderStream()))) {
    const piece = readEvent(line.trim());
    if (piece) yield piece;
  }
}

const messagesOf = ({ system, user }: Prompt) => [
  { role: 'system', content: system },
  { role: 'user', content: user },
];

const compatible = (address: string, key: string, model: string): AiService => ({
  name: new URL(address).host,
  async *write(prompt) {
    const response = await fetch(`${address.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: true,
        messages: messagesOf(prompt),
      }),
    });
    if (!response.ok || !response.body) {
      throw new AiError(`The AI service answered with status ${response.status}.`);
    }
    yield* piecesIn(response.body);
  },
});

const cloudflare = (ai: CloudflareAi, model: string): AiService => ({
  name: 'Cloudflare Workers AI',
  async *write(prompt) {
    const body = await ai.run(model, {
      messages: messagesOf(prompt),
      stream: true,
      max_completion_tokens: MAX_TOKENS,
    });
    if (!(body instanceof ReadableStream)) throw new AiError('Cloudflare sent no stream.');
    yield* piecesIn(body);
  },
});

/** A key must not travel without encryption. */
function isSafeAddress(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const { protocol, hostname } = new URL(address);
  return protocol === 'https:' || (protocol === 'http:' && isLocal(hostname));
}

/** Null without a key and without the AI of Cloudflare. Everything else then works as before. */
export function aiOf({ AI, AI_KEY, AI_ADDRESS, AI_MODEL }: Bindings): AiService | null {
  if (!AI_KEY) return AI ? cloudflare(AI, AI_MODEL || CLOUDFLARE_MODEL) : null;
  if (!AI_ADDRESS) return claude(AI_KEY, AI_MODEL || DEFAULT_MODEL);
  if (!AI_MODEL || !isSafeAddress(AI_ADDRESS)) {
    console.error('AI_ADDRESS must start with https:// and needs AI_MODEL. The AI help is off.');
    return null;
  }
  return compatible(AI_ADDRESS, AI_KEY, AI_MODEL);
}
