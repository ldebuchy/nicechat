# Nicechat

A lightweight, Discord-inspired chat application built with **Node.js**, **Express** and **MongoDB**. Users create workspaces, organise conversations into channels, invite people with a shareable link and chat in near real time.

Built solo in one week (June 2024) as a full-stack project covering REST API design, JWT authentication, data modelling and continuous deployment to a VPS.

<!-- Add a screenshot of the channels page here, for example:
![Nicechat screenshot](docs/screenshot.png)
-->

## Features

- **Accounts**: sign up, then log in with a username or an email. Passwords are hashed with bcrypt and sessions are stateless, using JSON Web Tokens valid for 24 hours. Input is validated server-side (username of at least 3 characters using lowercase letters, digits, dots and underscores; password of at least 8 characters).
- **Workspaces**: each new workspace gets a random icon colour and three default channels (`information`, `general`, `hors-sujet`). Members can leave a workspace and the owner can delete it.
- **Channels**: the owner can add and delete channels. Names are normalised into URL-friendly slugs, and deleting a channel also removes its messages.
- **Invitations**: every workspace has a unique 8-character code. Anyone who opens the `/invite/<code>` link joins the workspace in one click.
- **Messaging**: the client checks the date of the latest message every second and only reloads the conversation when something new arrives. Consecutive messages from the same author are grouped together.
- **Members panel**: lists the workspace members, with a crown for the owner and the current user shown first.
- **Single-page navigation**: switching workspace or channel uses the History API, so there is no full page reload and the browser back and forward buttons keep working.
- **Administration**: an admin account (defined through an environment variable) can list and delete users, and delete any workspace or channel.
- **Continuous deployment**: every push to `main` is automatically deployed to a VPS with GitHub Actions.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Backend | Node.js, Express 4 |
| Database | MongoDB, Mongoose 8 |
| Authentication | JSON Web Tokens (jsonwebtoken), bcrypt |
| Frontend | HTML, CSS, vanilla JavaScript |
| CI/CD | GitHub Actions, rsync over SSH, PM2 |

## Architecture

The project follows an MVC-style structure:

```
nicechat/
├── app.js                  # Entry point: DB connection, middlewares, routers, 404 page
├── routes/                 # index (pages), auth, api
├── controllers/            # Page rendering, authentication and API logic
│   └── api_controller/     # Users, workspaces/channels, messages
├── middleware/auth.js      # JWT verification for every /api route
├── models/                 # Mongoose schemas: User, Workspace, Message
├── views/                  # HTML pages (home, channels, auth, invite, admin, 404)
├── public/                 # Static assets: CSS, client-side JS, images
└── .github/workflows/      # Deployment pipeline
```

The server serves static HTML pages, then the browser talks to the REST API with a Bearer token stored in `localStorage`. A small guard script redirects to the login page when the token is missing or expired, and sends the user back to the page they requested once logged in.

**Data model**

- `User`: username, email, hashed password, list of workspaces.
- `Workspace`: name, icon colour, invitation code, owner, members, and channels stored as embedded subdocuments.
- `Message`: content, author, workspace, channel, timestamps, and an optional `parent_id` reserved for replies.

## Getting started

**Prerequisites**: Node.js 20 to 24 and a MongoDB instance (local, Docker or MongoDB Atlas).

> Node.js 25+ is not supported yet: `jsonwebtoken` depends on `buffer-equal-constant-time`, which uses `SlowBuffer`, an API removed from recent Node.js versions.

To run MongoDB locally with Docker:

```bash
docker run -d --name nicechat-mongo -p 27017:27017 -v nicechat-mongo-data:/data/db mongo:7
```

```bash
git clone https://github.com/ldebuchy/nicechat.git
cd nicechat
npm install
```

Copy `.env.example` to `.env` at the root of the project and fill it in:

```env
DB_CONNECTION_URI=mongodb://localhost:27017/nicechat
SRV_PORT=3000
TOKEN_SECRET_KEY=replace-with-a-long-random-string
ADMIN_ID=<MongoDB _id of the admin user>
```

Then start the server:

```bash
npm start      # or `npm run dev` to restart automatically on file changes
```

The application is available at http://localhost:3000.

## Deployment

Every push to `main` triggers the workflow in `.github/workflows/deploy.yml`, which:

1. checks out the code and sets up Node.js 20,
2. syncs the files to the VPS with rsync over SSH (the server's `.env` is left untouched),
3. installs the dependencies on the server,
4. restarts the application with PM2.

The workflow relies on four repository secrets: `SSH_PRIVATE_KEY`, `VPS_HOST`, `VPS_USER` and `VPS_DEPLOY_PATH`.
