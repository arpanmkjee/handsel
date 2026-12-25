/** The part of Cloudflare's AI that Handsel uses. */
export interface CloudflareAi {
  run(model: string, input: object): Promise<unknown>;
}

export interface Bindings {
  DB: D1Database;
  /** The freelancer signs in with this key. */
  ACCESS_KEY: string;
  AUTH_SECRET: string;
  /** The name that customers see. */
  FREELANCER_NAME: string;
  /** IANA name, such as "Europe/Berlin". It decides when a new day starts. */
  TIME_ZONE: string;
  /** Optional. With these three, the freelancer gets an email about each comment and agreement. */
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  FREELANCER_EMAIL?: string;
  /** Optional. A key for the Claude API, or for the service at AI_ADDRESS. */
  AI_KEY?: string;
  /** Optional. The address of a service that works like OpenAI, such as "https://api.example.com/v1". */
  AI_ADDRESS?: string;
  /** Optional. The AI of Cloudflare, which needs no key. AI_KEY goes first. */
  AI?: CloudflareAi;
  /** Optional for Claude and Cloudflare, and necessary with AI_ADDRESS. */
  AI_MODEL?: string;
}

export interface AppEnv {
  Bindings: Bindings;
}
