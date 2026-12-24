import http from 'node:http';
import next from 'next';
import Redis from 'ioredis';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';

const dev = process.argv.includes('--dev') || (!process.argv.includes('--prod') && process.env.NODE_ENV !== 'production');
const hostname = process.env.HOST || '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname: 'localhost', port });
const handle = app.getRequestHandler();

function buildSocketRedisConfig() {
  const rawUri = (process.env.REDIS_URL || process.env.REDIS_SERVICE_URI || '').replace(/^['"]|['"]$/g, '').trim();
  const host = (process.env.REDIS_HOST || '').trim();
  const portNum = Number(process.env.REDIS_PORT || 6379);
  const username = (process.env.REDIS_USER || '').trim() || undefined;
  const password = (process.env.REDIS_PASSWORD || '').trim() || undefined;
  const rawCa = (process.env.REDIS_CA_CERT || '').trim();
  const caCert = rawCa ? rawCa.replace(/\\n/g, '\n') : '';

  const isTls =
    /^rediss:\/\//i.test(rawUri) ||
    process.env.REDIS_TLS === 'true' ||
    Boolean(caCert) ||
    (Boolean(rawUri) && /aivencloud\.com/i.test(rawUri)) ||
    (Boolean(host && host !== 'localhost' && host !== '127.0.0.1' && host !== '::1') && portNum !== 6379);

  const tlsOptions = isTls
    ? caCert
      ? { ca: caCert, rejectUnauthorized: true }
      : { rejectUnauthorized: false }
    : undefined;

  const baseOptions = {
    lazyConnect: true,
    enableReadyCheck: true,
    enableOfflineQueue: false,
    connectTimeout: isTls ? 5000 : 2500,
    maxRetriesPerRequest: 2,
    retryStrategy: (times) => Math.min(times * 250, 3000),
    ...(tlsOptions ? { tls: tlsOptions } : {}),
  };

  if (rawUri) {
    return { uri: rawUri, options: baseOptions };
  }
  if (host) {
    return {
      uri: null,
      options: {
        ...baseOptions,
        host,
        port: Number.isFinite(portNum) && portNum > 0 ? portNum : 6379,
        ...(username ? { username } : {}),
        ...(password ? { password } : {}),
      },
    };
  }
  return null;
}

app.prepare().then(async () => {
  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(server, {
    path: '/api/socketio',
    addTrailingSlash: false,
    destroyUpgrade: false,
    cors: {
      origin: true,
      credentials: true,
    },
  });

  globalThis.__socketIoServer = io;

  let pubClient = null;
  let subClient = null;

  const redisCfg = buildSocketRedisConfig();
  if (redisCfg) {
    try {
      pubClient = redisCfg.uri ? new Redis(redisCfg.uri, redisCfg.options) : new Redis(redisCfg.options);
      subClient = pubClient.duplicate();

      pubClient.on('error', (err) => {
        console.warn('[Socket.IO Redis pubClient error]:', err?.message || err);
      });
      subClient.on('error', (err) => {
        console.warn('[Socket.IO Redis subClient error]:', err?.message || err);
      });

      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      console.log('[Socket.IO] Redis adapter attached cleanly (TLS:', Boolean(redisCfg.options.tls), ')');
    } catch (err) {
      console.warn('[Socket.IO] Redis adapter unavailable; falling back to default in-memory adapter:', err?.message || err);
      await Promise.allSettled([
        pubClient ? pubClient.quit().catch(() => pubClient?.disconnect()) : Promise.resolve(),
        subClient ? subClient.quit().catch(() => subClient?.disconnect()) : Promise.resolve(),
      ]);
      pubClient = null;
      subClient = null;
    }
  } else {
    console.info('[Socket.IO] No REDIS_URL/REDIS_SERVICE_URI configured; using default in-memory adapter.');
  }

  const upgradeHandler = typeof app.getUpgradeHandler === 'function' ? app.getUpgradeHandler() : null;
  if (upgradeHandler) {
    server.on('upgrade', (req, socket, head) => {
      if (req.url && req.url.startsWith('/api/socketio')) return;
      upgradeHandler(req, socket, head);
    });
  }

  io.on('connection', (socket) => {
    socket.on('join_rooms', (rooms) => {
      if (!Array.isArray(rooms)) return;
      for (const room of rooms) {
        if (typeof room === 'string' && room.trim()) {
          socket.join(room.trim());
        }
      }
    });

    socket.on('leave_rooms', (rooms) => {
      if (!Array.isArray(rooms)) return;
      for (const room of rooms) {
        if (typeof room === 'string' && room.trim()) {
          socket.leave(room.trim());
        }
      }
    });

    socket.on('typing', (payload) => {
      if (!payload || typeof payload.room !== 'string' || !payload.room.trim()) return;
      socket.to(payload.room.trim()).emit('typing', {
        room: payload.room.trim(),
        senderName: payload.senderName || 'User',
        senderType: payload.senderType || 'user',
        isTyping: Boolean(payload.isTyping),
      });
    });
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Server] Received ${signal}; closing Socket.IO and Redis clients...`);
    try {
      await new Promise((resolve) => io.close(() => resolve()));
    } catch {}
    await Promise.allSettled([
      pubClient ? pubClient.quit().catch(() => pubClient?.disconnect()) : Promise.resolve(),
      subClient ? subClient.quit().catch(() => subClient?.disconnect()) : Promise.resolve(),
    ]);
    try {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    } catch {
      process.exit(0);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  server.listen(port, hostname, () => {
    console.log(`Ready on http://localhost:${port} (${dev ? 'dev' : 'production'}) with Socket.IO`);
    const runLifecycleTick = () => {
      fetch(`http://127.0.0.1:${port}/api/marketing/lifecycle`).catch(() => {});
    };
    setTimeout(runLifecycleTick, 15000);
    setInterval(runLifecycleTick, 15 * 60 * 1000);
  });
});
