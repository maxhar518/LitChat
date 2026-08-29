const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3000;

app.use(cors({ origin: '*' }));
app.use(express.json());

const users = new Map();

app.get('/', (req, res) => {
  res.json({ message: 'LitChat server is running' });
});

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  console.log(`New connection: ${socket.id}`);

  socket.on('joined', ({ user }) => {
    const username = String(user || 'Anonymous').trim() || 'Anonymous';
    users.set(socket.id, username);

    console.log(`${username} has joined`);

    socket.emit('welcome', {
      user: 'Admin',
      message: `Welcome to the LitChat, ${username}!`,
      users: Array.from(users.values())
    });

    socket.broadcast.emit('userJoined', {
      user: 'Admin',
      message: `${username} joined the chat`
    });

    io.emit('onlineUsers', Array.from(users.values()));
  });

  socket.on('message', ({ message, id }) => {
    const text = String(message || '').trim();
    if (!text) return;

    const senderName = users.get(socket.id) || 'Anonymous';

    io.emit('sendMessage', {
      user: senderName,
      message: text,
      id: socket.id,
      targetId: id || null,
      timestamp: new Date().toISOString()
    });
  });

  socket.on('typing', ({ isTyping }) => {
    socket.broadcast.emit('typing', {
      user: users.get(socket.id) || 'Anonymous',
      isTyping: Boolean(isTyping)
    });
  });

  socket.on('disconnect', () => {
    const username = users.get(socket.id);

    if (username) {
      socket.broadcast.emit('leave', {
        user: 'Admin',
        message: `${username} has left the chat`
      });

      users.delete(socket.id);
      io.emit('onlineUsers', Array.from(users.values()));
    }

    console.log(`User left: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});