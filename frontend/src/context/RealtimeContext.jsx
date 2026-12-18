import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const RealtimeContext = createContext({ socket: null, connected: false });

export const useRealtime = () => useContext(RealtimeContext);

export const RealtimeProvider = ({ children }) => {
  const { token } = useAuth();
  const [socketState, setSocketState] = useState({ socket: null, connected: false });

  useEffect(() => {
    const socket = io(import.meta.env.VITE_SOCKET_URL || undefined, {
      auth: token ? { token } : {},
      transports: ['polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      forceNew: true,
      timeout: 10000
    });

    const handleConnect = () => setSocketState({ socket, connected: true });
    const handleDisconnect = () => setSocketState({ socket, connected: false });
    const handleConnectError = (error) => {
      console.error('Realtime connection failed:', error.message);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    setSocketState({ socket, connected: socket.connected });

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.disconnect();
    };
  }, [token]);

  return (
    <RealtimeContext.Provider value={socketState}>
      {children}
    </RealtimeContext.Provider>
  );
};
