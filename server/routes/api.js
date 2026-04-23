// API Routes
const express = require('express');
const router = express.Router();
const apiController = require('../controllers/apiController');
const authMiddleware = require('../models/authMiddleware');

// Public routes
router.get('/', apiController.getWelcomeMessage);
router.post('/register', apiController.register);
router.post('/login', apiController.login);
router.post('/forgot-password', apiController.forgotPassword);
router.post('/reset-password', apiController.resetPassword);

// Protected routes
router.use(authMiddleware);
router.get('/nearby', apiController.getNearbyFriends);
router.post('/friend-request', apiController.sendFriendRequest);
router.post('/accept-friend', apiController.acceptFriendRequest);
router.get('/messages', apiController.getMessages);
router.get('/music', apiController.getMusic);
router.post('/upload-video', apiController.uploadVideo);
router.post('/upload-audio', apiController.uploadAudio);
router.get('/audios', apiController.getAudioPosts);
router.get('/videos', apiController.getVideos);
router.post('/like-video', apiController.likeVideo);
router.post('/comment-video', apiController.commentOnVideo);
router.get('/search', apiController.search);
router.put('/profile', apiController.updateProfile);

module.exports = router;