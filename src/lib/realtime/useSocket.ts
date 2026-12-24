'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket } from './socketClient';

const roomRefCounts = new Map<string, number>();

export function useSocketRooms(
  rooms: Array<string | null | undefined | false>,
  listeners: Record<string, (payload: any) => void> = {}
) {
  const [connected, setConnected] = useState(false);
  const listenersRef = useRef(listeners);
  listenersRef.current = listeners;

  const validRooms = Array.from(
    new Set(rooms.filter((r): r is string => typeof r === 'string' && r.trim().length > 0).map((r) => r.trim()))
  );
  const roomsKey = validRooms.join('|');
  const eventNamesKey = Object.keys(listeners).sort().join('|');

  useEffect(() => {
    if (typeof window === 'undefined' || validRooms.length === 0) {
      setConnected(false);
      return;
    }
    const socket = getSocket();
    setConnected(socket.connected);

    const newlyJoined: string[] = [];
    for (const room of validRooms) {
      const prevCount = roomRefCounts.get(room) || 0;
      roomRefCounts.set(room, prevCount + 1);
      if (prevCount === 0) {
        newlyJoined.push(room);
      }
    }

    const handleConnect = () => {
      setConnected(true);
      const activeRooms = Array.from(roomRefCounts.keys());
      if (activeRooms.length > 0) {
        socket.emit('join_rooms', activeRooms);
      }
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    if (socket.connected && newlyJoined.length > 0) {
      socket.emit('join_rooms', newlyJoined);
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      const toLeave: string[] = [];
      for (const room of validRooms) {
        const currentCount = roomRefCounts.get(room) || 0;
        if (currentCount <= 1) {
          roomRefCounts.delete(room);
          toLeave.push(room);
        } else {
          roomRefCounts.set(room, currentCount - 1);
        }
      }
      if (toLeave.length > 0) {
        socket.emit('leave_rooms', toLeave);
      }
    };
  }, [roomsKey]);

  useEffect(() => {
    if (typeof window === 'undefined' || validRooms.length === 0) return;
    const socket = getSocket();
    const names = eventNamesKey ? eventNamesKey.split('|') : [];
    const boundHandlers: Array<[string, (payload: any) => void]> = [];

    for (const eventName of names) {
      const handler = (payload: any) => {
        const fn = listenersRef.current[eventName];
        if (typeof fn === 'function') {
          fn(payload);
        }
      };
      socket.on(eventName, handler);
      boundHandlers.push([eventName, handler]);
    }

    return () => {
      for (const [eventName, handler] of boundHandlers) {
        socket.off(eventName, handler);
      }
    };
  }, [eventNamesKey, roomsKey]);

  const emitTyping = useCallback(
    (room: string, payload: { senderName?: string; senderType?: string; isTyping: boolean }) => {
      if (typeof window === 'undefined' || !room) return;
      const socket = getSocket();
      if (socket.connected) {
        socket.emit('typing', { room, ...payload });
      }
    },
    []
  );

  return { connected, emitTyping };
}
