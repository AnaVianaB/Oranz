require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
app.use(cors());
app.get('/', (req, res) => res.send('Watch Party API online'));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  socket.on('room:join', ({ roomId, user }) => {
    socket.join(roomId);
    socket.to(roomId).emit('chat:message', {
      system: true,
      text: `${user} entrou na sala`,
    });
  });

  socket.on('chat:message', ({ roomId, user, text }) => {
    io.to(roomId).emit('chat:message', { user, text, at: Date.now() });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));