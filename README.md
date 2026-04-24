# Creatix AI

A social media and video editing platform with AI features.

## Setup

1. Ensure MongoDB is running locally on port 27017.

2. Navigate to the server directory:
   ```
   cd creatix-ai/server
   ```

3. Install dependencies:
   ```
   npm install
   ```

4. Start the server:
   ```
   npm start
   ```

The server will run on http://localhost:3000.

## Environment Variables

Create `server/.env` from `server/.env.example` and set:

- `PORT`
- `MONGODB_URI`
- `APP_URL`
- `JWT_SECRET`
- `EMAIL_USER`
- `EMAIL_PASS`

For local development, the default MongoDB connection is `mongodb://localhost:27017/creatix-ai`.

## Deploy on Render

This repo includes a [render.yaml](render.yaml) blueprint for deployment.

1. Push the repo to GitHub.
2. Create a MongoDB Atlas database and copy the connection string.
3. In Render, create a new Blueprint service from this repo.
4. Set these environment variables in Render:
   - `APP_URL` = your Render app URL
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `JWT_SECRET` = a long random secret
   - `EMAIL_USER` and `EMAIL_PASS` if you want password reset emails to work
5. Deploy the service.

After deploy, the app will be served from the same web service and the API will be available under `/api`.

## Features

- User registration and login with JWT authentication
- Find nearby friends using geolocation
- Send and accept friend requests
- Real-time chat with Socket.io
- Access and select music for video editing
- Upload videos with music integration

## Usage

Open `http://localhost:3000` in a browser. Register or login, then explore friends, chat, and video creation features.
