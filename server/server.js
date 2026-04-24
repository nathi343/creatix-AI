const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { createServer } = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/creatix-ai';
const clientDir = path.join(__dirname, '../client');

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}
const server = createServer(app);
const io = new Server(server);

// Connect to MongoDB
mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(async () => {
    console.log('MongoDB connected');
    // Seed sample music
    const Music = require('./models/Music');
    const musicCount = await Music.countDocuments();
    if (musicCount === 0) {
        await Music.insertMany([
            { title: 'Sample Track 1', artist: 'Artist 1', url: 'sample1.mp3', genre: 'Pop' },
            { title: 'Sample Track 2', artist: 'Artist 2', url: 'sample2.mp3', genre: 'Rock' },
            { title: 'Sample Track 3', artist: 'Artist 3', url: 'sample3.mp3', genre: 'Jazz' }
        ]);
        console.log('Sample music seeded');
    }
})
  .catch(err => console.error('MongoDB connection error:', err));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(clientDir));
app.use('/uploads', express.static(uploadsDir));

// Routes
const apiRoutes = require('./routes/api');
app.use('/api', apiRoutes);
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Socket.io for chat
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join', (userId) => {
        socket.join(userId);
    });

    socket.on('sendMessage', async (data) => {
        const { sender, receiver, content } = data;
        const message = new (require('./models/Message'))({ sender, receiver, content });
        await message.save();
        io.to(receiver).emit('receiveMessage', message);
        io.to(sender).emit('receiveMessage', message);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(clientDir, 'index.html'));
});

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
