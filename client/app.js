// Client-side JavaScript for Creatix AI
const socket = io();
let currentUser = null;
let token = localStorage.getItem('token');
try {
    const storedUser = localStorage.getItem('user');
    currentUser = storedUser ? JSON.parse(storedUser) : null;
} catch (error) {
    currentUser = null;
}
let isDarkMode = localStorage.getItem('darkMode') === 'true';
let mediaRecorder = null;
let audioChunks = [];
let recordedAudioBlob = null;
let beatContext = null;
let beatBuffers = null;
let beatSources = [];
let beatPlaying = false;
const beatTrackState = { kick: true, snare: true, hat: true };

const on = (id, event, handler) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(event, handler);
};

document.addEventListener('DOMContentLoaded', () => {
    applyDarkMode();
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const appSection = document.getElementById('appSection');

    if (appSection) {
        if (!token) {
            window.location.href = '/index.html';
            return;
        }
        loadApp();
    }

    if (loginForm || registerForm) {
        if (token) {
            window.location.href = '/app.html';
            return;
        }
    }

    // Auth forms
    if (loginForm) {
        on('loginForm', 'submit', handleLogin);
        on('forgotPasswordLink', 'click', showForgotPassword);
        on('forgotPasswordForm', 'submit', handleForgotPassword);
        on('resetPasswordForm', 'submit', handleResetPassword);
    }

    if (registerForm) {
        on('registerForm', 'submit', handleRegister);
    }

    on('logoutBtn', 'click', handleLogout);
    on('findFriendsBtn', 'click', findFriends);
    on('sendMessageBtn', 'click', sendMessage);
    on('videoForm', 'submit', uploadVideo);
    on('audioForm', 'submit', uploadAudio);
    on('startRecordingBtn', 'click', startRecording);
    on('stopRecordingBtn', 'click', stopRecording);
    on('darkModeToggle', 'click', toggleDarkMode);
    on('profileForm', 'submit', updateProfile);

    if (appSection) {
        loadMusic();
        loadVideos();
        loadAudioDevices();
        loadAudioPosts();
        initAIStudio();
        initNotifications();
    }

    const urlParams = new URLSearchParams(window.location.search);
    const resetToken = urlParams.get('token');
    if (resetToken) {
        showResetPassword(resetToken);
    }
});

function showAuth() {
    document.getElementById('authSection')?.classList.remove('d-none');
    document.getElementById('appSection')?.classList.add('d-none');
    const mainNav = document.getElementById('mainNav');
    if (mainNav) mainNav.style.display = 'none';
    document.getElementById('searchResults')?.classList.add('d-none');
    document.getElementById('profileSection')?.classList.add('d-none');
}

function loadApp() {
    document.getElementById('authSection')?.classList.add('d-none');
    document.getElementById('appSection')?.classList.remove('d-none');
    const mainNav = document.getElementById('mainNav');
    if (mainNav) mainNav.style.display = 'block';
    document.getElementById('searchResults')?.classList.add('d-none');
    document.getElementById('profileSection')?.classList.add('d-none');
    const userNameEl = document.getElementById('userName');
    if (userNameEl) userNameEl.textContent = currentUser?.name || '';
    const userInfoEl = document.getElementById('userInfo');
    if (userInfoEl) userInfoEl.classList.remove('d-none');
    if (currentUser && currentUser.id) {
        socket.emit('join', currentUser.id);
    }
    loadMessages();
    showDashboard();
}

function showDashboard() {
    hideAllSections();
    document.getElementById('appSection').classList.remove('d-none');
    // Load dashboard stats
    loadDashboardStats();
}

function showFriends() {
    hideAllSections();
    document.getElementById('appSection').classList.remove('d-none');
    // Focus on friends section
}

function showChat() {
    hideAllSections();
    document.getElementById('appSection').classList.remove('d-none');
    // Focus on chat section
}

function showVideos() {
    hideAllSections();
    document.getElementById('appSection').classList.remove('d-none');
    // Focus on videos section
}

function showProfile() {
    hideAllSections();
    document.getElementById('profileSection').classList.remove('d-none');
    loadProfile();
}

function hideAllSections() {
    document.getElementById('authSection')?.classList.add('d-none');
    document.getElementById('appSection')?.classList.add('d-none');
    document.getElementById('searchResults')?.classList.add('d-none');
    document.getElementById('profileSection')?.classList.add('d-none');
}

async function handleRegister(e) {
    e.preventDefault();
    const btn = document.getElementById('registerBtn');
    const spinner = btn.querySelector('.spinner-border');
    spinner.classList.remove('d-none');
    btn.disabled = true;

    const name = document.getElementById('regName').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    try {
        if (navigator.geolocation) {
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject);
            });
            const { latitude, longitude } = position.coords;
            const res = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, latitude, longitude })
            });
            const data = await res.json();
            showToast(data.message, res.ok ? 'success' : 'error');
            if (res.ok) {
                document.getElementById('registerForm').reset();
                setTimeout(() => {
                    window.location.href = '/index.html';
                }, 800);
            }
        } else {
            showToast('Geolocation not supported', 'error');
        }
    } catch (error) {
        showToast('Registration failed', 'error');
    } finally {
        spinner.classList.add('d-none');
        btn.disabled = false;
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    const spinner = btn.querySelector('.spinner-border');
    spinner.classList.remove('d-none');
    btn.disabled = true;

    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (res.ok) {
            token = data.token;
            currentUser = data.user;
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(currentUser));
            showToast('Login successful', 'success');
            setTimeout(() => {
                window.location.href = '/app.html';
            }, 600);
        } else {
            showToast(data.message, 'error');
        }
    } catch (error) {
        showToast('Login failed', 'error');
    } finally {
        spinner.classList.add('d-none');
        btn.disabled = false;
    }
}

function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    token = null;
    currentUser = null;
    showToast('Logged out', 'info');
    window.location.href = '/index.html';
}

function showForgotPassword(e) {
    e.preventDefault();
    document.getElementById('forgotPasswordSection').classList.remove('d-none');
}

async function handleForgotPassword(e) {
    e.preventDefault();
    const btn = document.getElementById('forgotBtn');
    const spinner = btn.querySelector('.spinner-border');
    spinner.classList.remove('d-none');
    btn.disabled = true;

    const email = document.getElementById('forgotEmail').value;
    try {
        const res = await fetch('/api/forgot-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await res.json();
        showToast(data.message, res.ok ? 'success' : 'error');
    } catch (error) {
        showToast('Failed to send reset email', 'error');
    } finally {
        spinner.classList.add('d-none');
        btn.disabled = false;
    }
}

function showResetPassword(token) {
    document.getElementById('resetPasswordSection').classList.remove('d-none');
    document.getElementById('resetPasswordForm').dataset.token = token;
}

async function handleResetPassword(e) {
    e.preventDefault();
    const btn = document.getElementById('resetBtn');
    const spinner = btn.querySelector('.spinner-border');
    spinner.classList.remove('d-none');
    btn.disabled = true;

    const newPassword = document.getElementById('newPassword').value;
    const token = e.target.dataset.token;
    try {
        const res = await fetch('/api/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, newPassword })
        });
        const data = await res.json();
        showToast(data.message, res.ok ? 'success' : 'error');
        if (res.ok) {
            document.getElementById('resetPasswordSection').classList.add('d-none');
        }
    } catch (error) {
        showToast('Password reset failed', 'error');
    } finally {
        spinner.classList.add('d-none');
        btn.disabled = false;
    }
}

async function findFriends() {
    const btn = document.getElementById('findFriendsBtn');
    const spinner = btn.querySelector('.spinner-border');
    spinner.classList.remove('d-none');
    btn.disabled = true;

    try {
        if (navigator.geolocation) {
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject);
            });
            const { latitude, longitude } = position.coords;
            const res = await fetch(`/api/nearby?latitude=${latitude}&longitude=${longitude}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const users = await res.json();
            const list = document.getElementById('friendsList');
            list.innerHTML = users.map(u => `
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <span>${u.name}</span>
                    <button class="btn btn-sm btn-primary" onclick="sendFriendRequest('${u._id}')">Add Friend</button>
                </div>
            `).join('');
            showToast(`Found ${users.length} nearby users`, 'info');
        }
    } catch (error) {
        showToast('Failed to find friends', 'error');
    } finally {
        spinner.classList.add('d-none');
        btn.disabled = false;
    }
}

async function sendFriendRequest(friendId) {
    try {
        const res = await fetch('/api/friend-request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ friendId })
        });
        const data = await res.json();
        showToast(data.message, res.ok ? 'success' : 'error');
        if (res.ok) {
            addTrendingActivity('Friend request sent.');
            addNotification('Friend request is on the way.', 'info');
        }
    } catch (error) {
        showToast('Failed to send friend request', 'error');
    }
}

function sendMessage() {
    const content = document.getElementById('chatInput').value;
    const receiver = document.getElementById('chatRecipient').value;
    if (content && receiver) {
        socket.emit('sendMessage', { sender: currentUser.id, receiver, content });
        document.getElementById('chatInput').value = '';
        addTrendingActivity('Sent a new chat message.');
        addNotification('Message sent.', 'info');
    }
}

socket.on('receiveMessage', (message) => {
    const messagesDiv = document.getElementById('chatMessages');
    messagesDiv.innerHTML += `<p><strong>${message.sender.name}:</strong> ${message.content}</p>`;
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
});

async function loadMessages() {
    try {
        const res = await fetch('/api/messages', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const messages = await res.json();
        const messagesDiv = document.getElementById('chatMessages');
        messagesDiv.innerHTML = messages.map(m => `<p><strong>${m.sender.name}:</strong> ${m.content}</p>`).join('');
    } catch (error) {
        showToast('Failed to load messages', 'error');
    }
}

async function loadMusic() {
    try {
        const res = await fetch('/api/music', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const music = await res.json();
        const select = document.getElementById('musicSelect');
        select.innerHTML = '<option value="">Select Music (Optional)</option>' + music.map(m => `<option value="${m._id}">${m.title} by ${m.artist}</option>`).join('');
    } catch (error) {
        showToast('Failed to load music', 'error');
    }
}

async function uploadVideo(e) {
    e.preventDefault();
    const btn = document.getElementById('uploadBtn');
    const spinner = btn.querySelector('.spinner-border');
    spinner.classList.remove('d-none');
    btn.disabled = true;

    const formData = new FormData();
    formData.append('title', document.getElementById('videoTitle').value);
    formData.append('video', document.getElementById('videoFile').files[0]);
    formData.append('musicId', document.getElementById('musicSelect').value);

    try {
        const res = await fetch('/api/upload-video', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });
        const data = await res.json();
        showToast(data.message, res.ok ? 'success' : 'error');
        if (res.ok) {
            addTrendingActivity(`Uploaded video: ${document.getElementById('videoTitle').value}`);
            addNotification('Video uploaded successfully.', 'success');
            loadVideos();
        }
    } catch (error) {
        showToast('Video upload failed', 'error');
    } finally {
        spinner.classList.add('d-none');
        btn.disabled = false;
    }
}

async function loadVideos() {
    try {
        const res = await fetch('/api/videos', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const videos = await res.json();
        const list = document.getElementById('videosList');
        list.innerHTML = videos.map(v => `
            <div class="video-card card p-2 mb-3">
                <h6>${v.title}</h6>
                <video controls>
                    <source src="/${v.url}" type="video/mp4">
                </video>
                <p>Music: ${v.music ? v.music.title : 'None'}</p>
                <div class="d-flex justify-content-between align-items-center">
                    <button class="btn btn-sm btn-outline-primary" onclick="likeVideo('${v._id}')">
                        👍 ${v.likes ? v.likes.length : 0}
                    </button>
                    <button class="btn btn-sm btn-outline-secondary" onclick="showComments('${v._id}')">
                        💬 ${v.comments ? v.comments.length : 0}
                    </button>
                </div>
                <div id="comments-${v._id}" class="mt-2 d-none">
                    <div id="commentList-${v._id}"></div>
                    <div class="input-group mt-2">
                        <input type="text" class="form-control" placeholder="Add comment" id="commentInput-${v._id}">
                        <button class="btn btn-primary" onclick="addComment('${v._id}')">Post</button>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        showToast('Failed to load videos', 'error');
    }
}

async function loadAudioDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        updateAudioStatus('Microphone access not available', 'error');
        return;
    }

    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter(device => device.kind === 'audioinput');
        const select = document.getElementById('audioInputSelect');
        if (!select) return;
        select.innerHTML = audioInputs.map(device => `<option value="${device.deviceId}">${device.label || 'Microphone'}</option>`).join('');
        if (audioInputs.length === 0) {
            updateAudioStatus('No microphone found', 'error');
        }
    } catch (error) {
        updateAudioStatus('Unable to list microphones', 'error');
    }
}

function updateAudioStatus(message, type = 'info') {
    const status = document.getElementById('audioStatus');
    if (!status) return;
    status.textContent = message;
    status.className = `mt-2 text-${type === 'success' ? 'success' : type === 'error' ? 'danger' : 'secondary'}`;
}

async function startRecording() {
    const select = document.getElementById('audioInputSelect');
    const deviceId = select?.value;
    const constraints = { audio: deviceId ? { deviceId: { exact: deviceId } } : true };

    try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        mediaRecorder.ondataavailable = event => {
            if (event.data.size > 0) audioChunks.push(event.data);
        };
        mediaRecorder.onstop = () => {
            recordedAudioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const audioUrl = URL.createObjectURL(recordedAudioBlob);
            const audioEl = document.getElementById('recordedAudio');
            if (audioEl) {
                audioEl.src = audioUrl;
                audioEl.classList.remove('d-none');
            }
            updateAudioStatus('Recording saved locally. Upload to generate AI song.', 'success');
        };
        mediaRecorder.start();
        document.getElementById('startRecordingBtn')?.setAttribute('disabled', 'true');
        document.getElementById('stopRecordingBtn')?.removeAttribute('disabled');
        updateAudioStatus('Recording... speak clearly into your microphone.', 'info');
    } catch (error) {
        updateAudioStatus('Unable to access microphone. Check permissions.', 'error');
    }
}

function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
        document.getElementById('stopRecordingBtn')?.setAttribute('disabled', 'true');
        document.getElementById('startRecordingBtn')?.removeAttribute('disabled');
    }
}

async function uploadAudio(e) {
    e.preventDefault();
    const audioTitle = document.getElementById('audioTitle')?.value;
    if (!audioTitle || !recordedAudioBlob) {
        showToast('Please record audio and enter a title before uploading.', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('title', audioTitle);
    formData.append('audio', recordedAudioBlob, 'voice.webm');

    try {
        const res = await fetch('/api/upload-audio', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });
        const data = await res.json();
        showToast(data.message, res.ok ? 'success' : 'error');
        if (res.ok) {
            addTrendingActivity(`AI song generated: ${audioTitle}`);
            addNotification('AI song created and uploaded.', 'success');
            document.getElementById('audioForm')?.reset();
            recordedAudioBlob = null;
            document.getElementById('recordedAudio')?.classList.add('d-none');
            loadAudioPosts();
        }
    } catch (error) {
        showToast('Audio upload failed', 'error');
    }
}

async function loadAudioPosts() {
    try {
        const res = await fetch('/api/audios', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const audioPosts = await res.json();
        renderAudioPosts(audioPosts);
    } catch (error) {
        showToast('Failed to load AI audio posts', 'error');
    }
}

function renderAudioPosts(posts) {
    const container = document.getElementById('audioPostsList');
    if (!container) return;
    if (!posts || posts.length === 0) {
        container.innerHTML = '<p>No AI songs yet. Record and create one!</p>';
        return;
    }

    container.innerHTML = posts.map(post => {
        const audioPath = `/${post.mixedUrl.replace(/\\/g, '/').replace(/^\//, '')}`;
        return `
        <div class="card mb-3">
            <div class="card-body">
                <h5 class="card-title">${post.title}</h5>
                <p class="card-text">By ${post.user?.name || 'Unknown'}</p>
                <audio controls class="w-100">
                    <source src="${audioPath}" type="audio/webm">
                    Your browser does not support audio playback.
                </audio>
            </div>
        </div>
    `;
    }).join('');
}

async function likeVideo(videoId) {
    try {
        const res = await fetch('/api/like-video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ videoId })
        });
        const data = await res.json();
        if (res.ok) {
            loadVideos(); // Refresh to show updated likes
        } else {
            showToast(data.message, 'error');
        }
    } catch (error) {
        showToast('Failed to like video', 'error');
    }
}

async function showComments(videoId) {
    const commentsDiv = document.getElementById(`comments-${videoId}`);
    commentsDiv.classList.toggle('d-none');
    if (!commentsDiv.classList.contains('d-none')) {
        try {
            const res = await fetch('/api/videos', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const videos = await res.json();
            const video = videos.find(v => v._id === videoId);
            const commentList = document.getElementById(`commentList-${videoId}`);
            commentList.innerHTML = video.comments.map(c => `<p><strong>${c.user.name}:</strong> ${c.text}</p>`).join('');
        } catch (error) {
            showToast('Failed to load comments', 'error');
        }
    }
}

async function addComment(videoId) {
    const input = document.getElementById(`commentInput-${videoId}`);
    const text = input.value;
    if (text) {
        try {
            const res = await fetch('/api/comment-video', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ videoId, text })
            });
            if (res.ok) {
                input.value = '';
                showComments(videoId); // Refresh comments
            } else {
                const data = await res.json();
                showToast(data.message, 'error');
            }
        } catch (error) {
            showToast('Failed to add comment', 'error');
        }
    }
}

async function handleSearch(e) {
    e.preventDefault();
    const query = document.getElementById('searchInput').value;
    if (query) {
        try {
            const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            const resultsDiv = document.getElementById('searchContent');
            resultsDiv.innerHTML = `
                <h4>Users</h4>
                <ul class="list-group mb-3">${data.users.map(u => `<li class="list-group-item">${u.name} (${u.email})</li>`).join('')}</ul>
                <h4>Videos</h4>
                <ul class="list-group mb-3">${data.videos.map(v => `<li class="list-group-item">${v.title} by ${v.user.name}</li>`).join('')}</ul>
                <h4>Music</h4>
                <ul class="list-group">${data.music.map(m => `<li class="list-group-item">${m.title} by ${m.artist}</li>`).join('')}</ul>
            `;
            document.getElementById('searchResults').classList.remove('d-none');
            hideAllSections();
            document.getElementById('searchResults').classList.remove('d-none');
        } catch (error) {
            showToast('Search failed', 'error');
        }
    }
}

function toggleDarkMode() {
    isDarkMode = !isDarkMode;
    localStorage.setItem('darkMode', isDarkMode);
    applyDarkMode();
}

function applyDarkMode() {
    if (isDarkMode) {
        document.body.classList.add('dark-mode');
        document.getElementById('darkModeToggle').textContent = '☀️';
    } else {
        document.body.classList.remove('dark-mode');
        document.getElementById('darkModeToggle').textContent = '🌙';
    }
}

async function loadDashboardStats() {
    try {
        const [videosRes, friendsRes] = await Promise.all([
            fetch('/api/videos', { headers: { 'Authorization': `Bearer ${token}` } }),
            fetch('/api/nearby?latitude=0&longitude=0', { headers: { 'Authorization': `Bearer ${token}` } })
        ]);
        const videos = await videosRes.json();
        const friends = await friendsRes.json();
        // Display stats in dashboard
        const statsDiv = document.createElement('div');
        statsDiv.innerHTML = `
            <div class="row text-center mb-4">
                <div class="col-md-4">
                    <div class="card p-3">
                        <h4>${videos.length}</h4>
                        <p>Videos</p>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card p-3">
                        <h4>${friends.length}</h4>
                        <p>Nearby Friends</p>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card p-3">
                        <h4>0</h4>
                        <p>Messages</p>
                    </div>
                </div>
            </div>
        `;
        document.getElementById('appSection').prepend(statsDiv);
    } catch (error) {
        showToast('Failed to load stats', 'error');
    }
}

async function loadProfile() {
    try {
        // Assume profile data is in currentUser, or fetch if needed
        document.getElementById('profileName').value = currentUser.name;
        document.getElementById('profileEmail').value = currentUser.email;
    } catch (error) {
        showToast('Failed to load profile', 'error');
    }
}

async function updateProfile(e) {
    e.preventDefault();
    const btn = document.getElementById('updateProfileBtn');
    const spinner = btn.querySelector('.spinner-border');
    spinner.classList.remove('d-none');
    btn.disabled = true;

    const name = document.getElementById('profileName').value;
    const email = document.getElementById('profileEmail').value;

    try {
        const res = await fetch('/api/profile', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ name, email })
        });
        const data = await res.json();
        showToast(data.message, res.ok ? 'success' : 'error');
        if (res.ok) {
            currentUser = data.user;
            document.getElementById('userName').textContent = currentUser.name;
        }
    } catch (error) {
        showToast('Profile update failed', 'error');
    } finally {
        spinner.classList.add('d-none');
        btn.disabled = false;
    }
}

function initAIStudio() {
    const generateBtn = document.getElementById('generateBeatBtn');
    const playBtn = document.getElementById('playBeatBtn');
    if (generateBtn) generateBtn.addEventListener('click', generateBeatPreview);
    if (playBtn) playBtn.addEventListener('click', toggleBeatPlay);

    ['kick', 'snare', 'hat'].forEach(track => {
        const toggle = document.getElementById(`${track}Toggle`);
        if (toggle) {
            toggle.addEventListener('change', () => {
                beatTrackState[track] = toggle.checked;
            });
        }
    });
}

const notifications = [];
const trendingActivities = [];

function initNotifications() {
    const toggle = document.getElementById('notificationsToggle');
    const closeBtn = document.getElementById('closeNotifications');
    if (toggle) toggle.addEventListener('click', toggleNotificationsPanel);
    if (closeBtn) closeBtn.addEventListener('click', () => {
        document.getElementById('notificationsPanel')?.classList.add('d-none');
    });
    addTrendingActivity('Welcome to Creatix AI — your activity feed is live.');
    addNotification('Your dashboard is ready.', 'info');
}

function addNotification(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    notifications.unshift({ message, type, timestamp });
    if (notifications.length > 6) notifications.pop();
    renderNotifications();
}

function addTrendingActivity(message) {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    trendingActivities.unshift({ message, timestamp });
    if (trendingActivities.length > 8) trendingActivities.pop();
    renderTrendingFeed();
}

function toggleNotificationsPanel() {
    const panel = document.getElementById('notificationsPanel');
    if (!panel) return;
    panel.classList.toggle('d-none');
    renderNotifications();
}

function renderNotifications() {
    const panel = document.getElementById('notificationsPanel');
    const list = document.getElementById('notificationsList');
    const toggle = document.getElementById('notificationsToggle');
    if (!list || !toggle) return;
    list.innerHTML = notifications.length
        ? notifications.map(n => `<div class="list-group-item"><strong>${n.type.toUpperCase()}</strong><div>${n.message}</div><small class="text-muted">${n.timestamp}</small></div>`).join('')
        : '<div class="list-group-item text-muted">No notifications yet.</div>';
    toggle.textContent = `${notifications.length}`;
    if (panel && !panel.classList.contains('d-none')) {
        panel.classList.remove('d-none');
    }
}

function renderTrendingFeed() {
    const feed = document.getElementById('trendingFeed');
    const count = document.getElementById('trendingCount');
    if (!feed || !count) return;
    feed.innerHTML = trendingActivities.length
        ? trendingActivities.map(item => `<div class="list-group-item trending-item"><span>${item.message}</span><small class="text-muted">${item.timestamp}</small></div>`).join('')
        : '<div class="list-group-item text-muted">No trending activity yet.</div>';
    count.textContent = `${trendingActivities.length}`;
}

function getBeatPattern(prompt) {
    const lower = prompt.toLowerCase();
    const patterns = {
        trap: {
            kick: [1,0,0,0,1,0,0,1,0,0,0,0,1,0,1,0],
            snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
            hat: [1,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1]
        },
        pop: {
            kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
            snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
            hat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
        },
        cinematic: {
            kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
            snare: [0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0],
            hat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]
        },
        default: {
            kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
            snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
            hat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
        }
    };
    if (lower.includes('trap')) return patterns.trap;
    if (lower.includes('cinematic') || lower.includes('epic')) return patterns.cinematic;
    if (lower.includes('pop') || lower.includes('dance')) return patterns.pop;
    return patterns.default;
}

function ensureBeatContext() {
    if (!beatContext) {
        beatContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return beatContext;
}

function createPercussionTrack(pattern, type, duration = 4) {
    const context = ensureBeatContext();
    const sampleRate = context.sampleRate;
    const totalSamples = Math.floor(duration * sampleRate);
    const buffer = context.createBuffer(1, totalSamples, sampleRate);
    const data = buffer.getChannelData(0);

    pattern.forEach((hit, index) => {
        if (!hit) return;
        const startSample = Math.floor((index / pattern.length) * totalSamples);
        const hitLength = Math.min(totalSamples - startSample, Math.floor(sampleRate * (type === 'hat' ? 0.04 : type === 'kick' ? 0.18 : 0.12)));
        for (let i = 0; i < hitLength; i++) {
            const t = i / hitLength;
            const envelope = Math.pow(1 - t, 2);
            let sample = 0;
            if (type === 'kick') {
                const freq = 60 + 120 * t;
                sample = Math.sin(2 * Math.PI * freq * t) * envelope * 0.9;
            } else if (type === 'snare') {
                sample = (Math.random() * 2 - 1) * envelope * 0.45;
            } else {
                sample = (Math.random() * 2 - 1) * envelope * 0.22;
            }
            data[startSample + i] += sample;
        }
    });
    return buffer;
}

function drawWaveform(canvasId, buffer, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !buffer) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width = canvas.clientWidth;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#01040d';
    ctx.fillRect(0, 0, width, height);
    const data = buffer.getChannelData(0);
    const step = Math.ceil(data.length / width);
    ctx.fillStyle = color;
    for (let x = 0; x < width; x++) {
        let min = 1.0;
        let max = -1.0;
        const start = x * step;
        for (let i = 0; i < step && start + i < data.length; i++) {
            const value = data[start + i];
            if (value < min) min = value;
            if (value > max) max = value;
        }
        const y1 = (1 + min) * 0.5 * height;
        const y2 = (1 + max) * 0.5 * height;
        ctx.fillRect(x, y1, 1, Math.max(1, y2 - y1));
    }
}

function updateAIStudioStatus(message, type = 'secondary') {
    const status = document.getElementById('aiStudioStatus');
    if (!status) return;
    status.textContent = message;
    status.className = `mt-2 text-${type}`;
}

function generateBeatPreview(e) {
    if (e) e.preventDefault();
    const prompt = document.getElementById('beatPrompt')?.value || '';
    const pattern = getBeatPattern(prompt);
    beatBuffers = {
        kick: createPercussionTrack(pattern.kick, 'kick'),
        snare: createPercussionTrack(pattern.snare, 'snare'),
        hat: createPercussionTrack(pattern.hat, 'hat')
    };
    drawWaveform('kickWaveform', beatBuffers.kick, '#ff6b6b');
    drawWaveform('snareWaveform', beatBuffers.snare, '#6bc1ff');
    drawWaveform('hatWaveform', beatBuffers.hat, '#fff17e');
    document.getElementById('playBeatBtn').disabled = false;
    updateAIStudioStatus('Beat preview generated. Toggle tracks and press Play.', 'success');
}

function toggleBeatPlay() {
    if (beatPlaying) {
        stopBeatPreview();
        return;
    }
    playBeatPreview();
}

function playBeatPreview() {
    if (!beatBuffers) {
        showToast('Generate a beat first.', 'error');
        return;
    }
    stopBeatPreview();
    ensureBeatContext();
    const destination = beatContext.destination;
    Object.entries(beatBuffers).forEach(([track, buffer]) => {
        if (!beatTrackState[track]) return;
        const source = beatContext.createBufferSource();
        source.buffer = buffer;
        source.connect(destination);
        source.start();
        beatSources.push(source);
    });
    beatPlaying = true;
    const playBtn = document.getElementById('playBeatBtn');
    if (playBtn) playBtn.textContent = 'Stop Preview';
    const durationMs = (beatBuffers.kick ? beatBuffers.kick.duration : 4) * 1000;
    setTimeout(() => {
        if (beatPlaying) stopBeatPreview();
    }, durationMs + 100);
}

function stopBeatPreview() {
    beatSources.forEach(source => {
        try {
            source.stop();
        } catch (error) {
            // ignore if already stopped
        }
    });
    beatSources = [];
    beatPlaying = false;
    const playBtn = document.getElementById('playBeatBtn');
    if (playBtn) playBtn.textContent = 'Play Preview';
}

function showToast(message, type = 'info') {
    Toastify({
        text: message,
        duration: 3000,
        gravity: 'top',
        position: 'right',
        backgroundColor: type === 'success' ? 'green' : type === 'error' ? 'red' : 'blue'
    }).showToast();
}