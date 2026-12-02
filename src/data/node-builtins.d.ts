/**
 * Minimal ambient type declarations for the Node.js 22+ built-in modules used by
 * server-only adapters (`src/data/submissions-store.ts`), avoiding an extra `@types/node`
 * dependency.
 */
declare module 'node:crypto' {
  export interface Hash {
    update(data: string | Uint8Array): this;
    digest(encoding: 'hex' | 'base64' | 'base64url'): string;
  }
  export function createHash(algorithm: string): Hash;
  export function randomUUID(): string;
  export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean;
}

declare module 'node:fs/promises' {
  export function mkdir(path: string, options?: { recursive?: boolean }): Promise<string | undefined>;
  export function readFile(path: string, encoding: 'utf8' | 'utf-8'): Promise<string>;
  export function writeFile(path: string, data: string, encoding: 'utf8' | 'utf-8'): Promise<void>;
}

declare module 'node:path' {
  export function dirname(p: string): string;
  export function resolve(...paths: string[]): string;
  const pathDefault: {
    dirname: typeof dirname;
    resolve: typeof resolve;
  };
  export default pathDefault;
}

declare module 'node:process' {
  export function cwd(): string;
}
