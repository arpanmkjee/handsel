export interface Bindings {
  DB: D1Database;
  /** The freelancer signs in with this key. */
  ACCESS_KEY: string;
  AUTH_SECRET: string;
  /** The name that customers see. */
  FREELANCER_NAME: string;
  /** IANA name, such as "Europe/Berlin". It decides when a new day starts. */
  TIME_ZONE: string;
}

export interface AppEnv {
  Bindings: Bindings;
}
