import { io } from 'socket.io-client';

const backendUrl = (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://chatting-1-f57r.onrender.com' : 'http://localhost:5000'))
  .replace(/\/+$/, '').replace(/\/api$/, '');

const socket = io(backendUrl, {
  autoConnect: false,
  transports: ['websocket'],
});

export default socket;