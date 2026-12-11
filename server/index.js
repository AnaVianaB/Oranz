require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const authRoutes = require('./routes/auth');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/auth', authRoutes);
app.get('/', (req, res) => res.send('Watch Party API online'));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// só conecta quem enviar um token válido
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Não autenticado'));
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.data.user = { id: payload.id, name: payload.name };
    next();
  } catch {
    next(new Error('Token inválido'));
  }
});

// estado de cada sala em memória
const rooms = {};

function currentTime(state) {
  if (!state.playing) return state.time;
  return state.time + (Date.now() - state.updatedAt) / 1000;
}

io.on('connection', (socket) => {
  socket.on('room:join', ({ roomId }) => {
    socket.join(roomId);
    socket.data.roomId = roomId;

    if (!rooms[roomId]) {
      rooms[roomId] = {
        hostId: socket.id,
        videoId: null,
        playing: false,
        time: 0,
        updatedAt: Date.now(),
      };
    }
    const state = rooms[roomId];

    socket.emit('room:state', {
      isHost: state.hostId === socket.id,
      videoId: state.videoId,
      playing: state.playing,
      time: currentTime(state),
    });

    socket.to(roomId).emit('chat:message', {
      system: true,
      text: `${socket.data.user.name} entrou na sala`,
    });
  });

  socket.on('chat:message', ({ roomId, text }) => {
    if (!socket.rooms.has(roomId)) return;
    io.to(roomId).emit('chat:message', {
      user: socket.data.user.name,
      text,
      at: Date.now(),
    });
  });

  // só o host atualiza o player
  socket.on('player:update', ({ roomId, videoId, playing, time }) => {
    const state = rooms[roomId];
    if (!state || state.hostId !== socket.id) return;

    if (videoId !== undefined) state.videoId = videoId;
    state.playing = playing;
    state.time = time;
    state.updatedAt = Date.now();

    socket.to(roomId).emit('player:sync', {
      videoId: state.videoId,
      playing,
      time,
    });
  });

  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    const state = rooms[roomId];
    if (!state) return;

    const members = io.sockets.adapter.rooms.get(roomId);
    if (!members || members.size === 0) {
      delete rooms[roomId];
      return;
    }
    if (state.hostId === socket.id) {
      state.hostId = [...members][0];
      io.to(state.hostId).emit('room:host');
    }
  });
});

const PORT = process.env.PORT || 3000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('MongoDB conectado');
    server.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
  })
  .catch((err) => {
    console.error('Erro ao conectar no MongoDB:', err.message);
  });