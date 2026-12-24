'use client';

import { io, Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    const socketOrigin = (process.env.NEXT_PUBLIC_SOCKET_URL || '').trim() || undefined;
    const opts = {
      path: '/api/socketio',
      addTrailingSlash: false,
      transports: ['polling', 'websocket'],
      upgrade: true,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 6000,
    };
    socketInstance = socketOrigin ? io(socketOrigin, opts) : io(opts);
  }
  return socketInstance;
}
