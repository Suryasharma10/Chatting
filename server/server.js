import { createServer } from 'http';
import { Server } from 'socket.io';
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import Message from './models/Message.js';
import User from './models/User.js';

dotenv.config();
connectDB();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const connectedUsers = new Map();
const app = express();

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/upload', uploadRoutes);

app.get('/', (_req, res) => {
  res.json({ message: 'Chat API is running successfully.' });
});

const PORT = Number(process.env.PORT || 5000);
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
  },
});

const updateUserPresence = async (userId, isOnline) => {
  if (!userId) return;

  try {
    await User.findByIdAndUpdate(userId, {
      isOnline,
      lastSeen: new Date(),
    });

    io.emit('userStatus', {
      userId,
      isOnline,
      lastSeen: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Presence update error:', error.message);
  }
};

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('registerUser', async (userId) => {
    if (!userId) return;

    connectedUsers.set(String(userId), socket.id);
    await updateUserPresence(userId, true);
    console.log('User registered:', userId, 'socket:', socket.id);
  });

  socket.on('typing', ({ senderId, receiverId }) => {
    const receiverSocketId = connectedUsers.get(String(receiverId));

    if (receiverSocketId) {
      io.to(receiverSocketId).emit('typing', { senderId });
    }
  });

  socket.on('stopTyping', ({ senderId, receiverId }) => {
    const receiverSocketId = connectedUsers.get(String(receiverId));

    if (receiverSocketId) {
      io.to(receiverSocketId).emit('stopTyping', { senderId });
    }
  });

  socket.on('sendMessage', async (data) => {
    const { senderId, receiverId, text, type = 'text', mediaUrl = '', fileName = '', mimeType = '' } = data || {};

    if (!senderId || !receiverId) return;

    const cleanedText = typeof text === 'string' ? text.trim() : '';

    if (!cleanedText && type === 'text') {
      return;
    }

    try {
      const savedMessage = await Message.create({
        senderId,
        receiverId,
        text: cleanedText,
        type,
        mediaUrl,
        fileName,
        mimeType,
      });

      const payload = savedMessage.toObject();
      const senderSocketId = connectedUsers.get(String(senderId));
      const receiverSocketId = connectedUsers.get(String(receiverId));

      if (senderSocketId) {
        io.to(senderSocketId).emit('receiveMessage', payload);
      }

      if (receiverSocketId && receiverSocketId !== senderSocketId) {
        io.to(receiverSocketId).emit('receiveMessage', payload);
      }
    } catch (error) {
      console.log('Socket message error:', error.message);
    }
  });

  socket.on('disconnect', async () => {
    let disconnectedUserId = null;

    for (const [userId, socketId] of connectedUsers.entries()) {
      if (socketId === socket.id) {
        disconnectedUserId = userId;
        connectedUsers.delete(userId);
        break;
      }
    }

    if (disconnectedUserId) {
      await updateUserPresence(disconnectedUserId, false);
    }

    console.log('User disconnected');
  });
});

httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});