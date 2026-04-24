// API Controller
const User = require('../models/User');
const Message = require('../models/Message');
const Music = require('../models/Music');
const Video = require('../models/Video');
const AudioPost = require('../models/AudioPost');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const normalizePath = (filePath) => filePath.split(path.sep).join('/');
const appUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// Email transporter (configure with real SMTP for production)
const transporter = nodemailer.createTransport({
    service: 'gmail', // or your email service
    auth: {
        user: process.env.EMAIL_USER || 'your-email@gmail.com',
        pass: process.env.EMAIL_PASS || 'your-password'
    }
});

exports.getWelcomeMessage = (req, res) => {
    res.json({ message: 'Welcome to Creatix AI API' });
};

exports.register = async (req, res) => {
    try {
        const { name, email, password, latitude, longitude } = req.body;
        const user = new User({ name, email, password, location: { coordinates: [longitude, latitude] } });
        await user.save();
        res.status(201).json({ message: 'User registered successfully' });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'your-secret-key');
        res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: 'User not found' });

        const resetToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = resetToken;
        user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
        await user.save();

        const resetUrl = `${appUrl}/reset-password/${resetToken}`;
        const mailOptions = {
            from: process.env.EMAIL_USER || 'your-email@gmail.com',
            to: email,
            subject: 'Password Reset',
            text: `Click this link to reset your password: ${resetUrl}`
        };

        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                console.error(error);
                res.status(500).json({ message: 'Error sending email' });
            } else {
                res.json({ message: 'Password reset email sent' });
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.resetPassword = async (req, res) => {
    try {
        const { token, newPassword } = req.body;
        const user = await User.findOne({
            resetPasswordToken: token,
            resetPasswordExpires: { $gt: Date.now() }
        });
        if (!user) return res.status(400).json({ message: 'Invalid or expired token' });

        user.password = newPassword;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        res.json({ message: 'Password reset successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getNearbyFriends = async (req, res) => {
    try {
        const { longitude, latitude } = req.query;
        const users = await User.findNearbyUsers(parseFloat(longitude), parseFloat(latitude));
        const suggested = users.filter(u => !req.user.friends.includes(u._id) && u._id.toString() !== req.user.id);
        res.json(suggested.slice(0, 10));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.sendFriendRequest = async (req, res) => {
    try {
        const { friendId } = req.body;
        const user = await User.findById(req.user.id);
        const friend = await User.findById(friendId);
        if (!friend || user.friendRequests.includes(friendId)) {
            return res.status(400).json({ message: 'Invalid request' });
        }
        friend.friendRequests.push(user._id);
        await friend.save();
        res.json({ message: 'Friend request sent' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.acceptFriendRequest = async (req, res) => {
    try {
        const { friendId } = req.body;
        const user = await User.findById(req.user.id);
        const friend = await User.findById(friendId);
        if (!user.friendRequests.includes(friendId)) {
            return res.status(400).json({ message: 'No friend request' });
        }
        user.friendRequests = user.friendRequests.filter(id => id.toString() !== friendId);
        user.friends.push(friendId);
        friend.friends.push(user._id);
        await user.save();
        await friend.save();
        res.json({ message: 'Friend added' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getMessages = async (req, res) => {
    try {
        const messages = await Message.find({
            $or: [{ sender: req.user.id }, { receiver: req.user.id }]
        }).populate('sender receiver', 'name').sort('timestamp');
        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getMusic = async (req, res) => {
    try {
        const music = await Music.find();
        res.json(music);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const generateAIBeat = (originalPath) => {
    const ext = path.extname(originalPath) || '.webm';
    const mixedFilename = `ai-mix-${Date.now()}${ext}`;
    const absoluteMixedPath = path.join(uploadsDir, mixedFilename);
    fs.copyFileSync(originalPath, absoluteMixedPath);
    return normalizePath(path.join('uploads', mixedFilename));
};

exports.uploadVideo = [upload.single('video'), async (req, res) => {
    try {
        const { title, musicId } = req.body;
        const videoUrl = normalizePath(path.relative(path.join(__dirname, '..'), req.file.path));
        const video = new Video({ title, user: req.user.id, url: videoUrl, music: musicId });
        await video.save();
        res.status(201).json({ message: 'Video uploaded', video });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}];

exports.uploadAudio = [upload.single('audio'), async (req, res) => {
    try {
        const { title } = req.body;
        if (!req.file) {
            return res.status(400).json({ message: 'No audio file uploaded' });
        }

        const originalUrl = normalizePath(path.relative(path.join(__dirname, '..'), req.file.path));
        const mixedPath = generateAIBeat(req.file.path);
        const audioPost = new AudioPost({
            title,
            user: req.user.id,
            originalUrl,
            mixedUrl: mixedPath
        });
        await audioPost.save();
        res.status(201).json({ message: 'Audio uploaded and AI song created', audio: audioPost });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}];

exports.getAudioPosts = async (req, res) => {
    try {
        const audioPosts = await AudioPost.find().populate('user', 'name').sort({ createdAt: -1 });
        res.json(audioPosts);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getVideos = async (req, res) => {
    try {
        const videos = await Video.find().populate('user', 'name').populate('music', 'title artist').populate('comments.user', 'name');
        res.json(videos);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.likeVideo = async (req, res) => {
    try {
        const { videoId } = req.body;
        const video = await Video.findById(videoId);
        if (!video) return res.status(404).json({ message: 'Video not found' });

        const userIndex = video.likes.indexOf(req.user.id);
        if (userIndex > -1) {
            video.likes.splice(userIndex, 1);
        } else {
            video.likes.push(req.user.id);
        }
        await video.save();
        res.json({ likes: video.likes.length, liked: userIndex === -1 });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.commentOnVideo = async (req, res) => {
    try {
        const { videoId, text } = req.body;
        const video = await Video.findById(videoId);
        if (!video) return res.status(404).json({ message: 'Video not found' });

        video.comments.push({ user: req.user.id, text });
        await video.save();
        await video.populate('comments.user', 'name');
        res.json(video.comments);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.search = async (req, res) => {
    try {
        const { q } = req.query;
        const users = await User.find({ name: new RegExp(q, 'i') }).select('name email');
        const videos = await Video.find({ title: new RegExp(q, 'i') }).populate('user', 'name');
        const music = await Music.find({ $or: [{ title: new RegExp(q, 'i') }, { artist: new RegExp(q, 'i') }] });
        res.json({ users, videos, music });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateProfile = async (req, res) => {
    try {
        const { name, email } = req.body;
        const user = await User.findById(req.user.id);
        user.name = name;
        user.email = email;
        await user.save();
        res.json({ message: 'Profile updated', user: { id: user._id, name: user.name, email: user.email } });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
