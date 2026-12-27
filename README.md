# Claude Pet

- `web/`: installable web app (the pet lives inside the app's own screen).
- `android/`: small native app that floats the same pet **over other apps**.

## 1. Put it on GitHub
Push the whole folder to a new repository. Use git or GitHub Desktop so the hidden `.github` folder is included.

## 2. Web app on Vercel
1. Import the repository in Vercel.
2. Framework preset: **Other**. Root Directory: **web**. Deploy.
3. Open the URL in Chrome on your phone, then menu > **Add to Home screen** > **Install**.

## 3. Floating pet on Android (8.0 or newer)
1. Wait for **Actions > Build APK** to turn green.
2. On your phone, open the repository's **Releases** and download `claude-pet.apk`.
3. Install it (allow installs from your browser when asked).
4. Open it, tap **Summon pet**, allow **Display over other apps**, go back and tap **Summon pet** again.
5. To remove the pet, use **Dismiss** in its notification or in the app.

Optional: put `https://github.com/YOU/REPO/releases/latest/download/claude-pet.apk` in `APK_URL` (web/app.js) to show a download button. This works without signing in only if the repository is public.

## If something goes wrong
- **Permission switch greyed out:** App info > three-dot menu > **Allow restricted settings**.
- **Pet disappears after a while** (common on Xiaomi, Oppo, vivo): set the app's battery use to **Unrestricted**.
- **Update won't install:** uninstall the old app first. Each build here is signed with a new debug key.

## Before sharing with other people
Add a permanent release signing key, and choose your own name ("Claude" is Anthropic's trademark).
