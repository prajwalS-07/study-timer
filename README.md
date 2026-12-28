# Study timer
Counts down your Google Calendar study blocks automatically.

## 1. Get a Google client ID (once)
1. Go to https://console.cloud.google.com and create a project.
2. APIs & Services > Library > enable **Google Calendar API**.
3. Open **Google Auth Platform**: fill in the app name and your email, choose **External**.
4. Under **Audience**, add your own Gmail as a test user.
5. Under **Clients**, create a client of type **Web application**.
6. Add `http://localhost:8000` to **Authorized JavaScript origins**.
7. Paste the client ID into `config.js`. (You don't need the client secret.)

## 2. Run
    python -m http.server 8000
Open http://localhost:8000 (opening index.html directly will not work), then click Connect.

## Use
Add an event such as "study math", 3–4pm. Keep the tab open and the computer awake.
Sign-in lasts about an hour. Synced blocks still run after that; click Reconnect to pull in changes.
