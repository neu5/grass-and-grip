import { spawn, type ChildProcess } from 'node:child_process';
import { connect } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');
const PORT = 47890;

const upgrade = (path: string) =>
  `GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`;

/** Header of one masked text frame claiming `bytes` of payload. */
function bigFrame(bytes: number): Buffer {
  const head = Buffer.alloc(14);
  head[0] = 0x81;
  head[1] = 0x80 | 127;
  head.writeBigUInt64BE(BigInt(bytes), 2);
  return head;
}

/** Send raw bytes and wait for the server to hang up. */
async function sendRaw(path: string, frame?: Buffer): Promise<boolean> {
  const socket = connect(PORT, '127.0.0.1');
  socket.on('error', () => {});
  const closed = new Promise<boolean>((done) => socket.on('close', () => done(true)));
  let open: () => void;
  const answered = new Promise<void>((done) => (open = done));
  socket.on('data', () => open());
  socket.write(upgrade(path));
  if (frame) {
    await answered;
    socket.write(frame);
  }
  const result = await Promise.race([closed, sleep(3000).then(() => false)]);
  socket.destroy();
  return result;
}

describe('server against broken clients', () => {
  let server: ChildProcess;
  beforeAll(async () => {
    server = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], {
      cwd: ROOT,
      env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT) },
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    await new Promise<void>((done, fail) => {
      server.stdout!.on('data', (d) => String(d).includes('server on') && done());
      server.on('exit', () => fail(new Error('The server did not start')));
    });
  }, 30_000);
  afterAll(() => {
    server?.kill();
  });

  it.each([
    ['a URL that is not one', '//', undefined],
    ['an unknown socket path', '/nope', undefined],
    ['a frame with reserved bits set', '/ws?room=a', Buffer.from([0xff, 0xff, 0xff, 0xff])],
    ['an unmasked frame', '/ws?room=a', Buffer.from([0x81, 0x02, 0x7b, 0x7d])],
    ['a huge message', '/ws?room=a', bigFrame(50_000_000)],
  ])('hangs up on %s and keeps running', async (_name, path, frame) => {
    expect(await sendRaw(path, frame)).toBe(true);
    expect(server.exitCode).toBeNull();
    const health = await fetch(`http://127.0.0.1:${PORT}/healthz`);
    expect(await health.text()).toBe('ok');
  });
});
