# Robo Pet

A ragdoll robot with moods: it dances, flips, naps, peeks, sulks and talks in cat and dog noises. Tap it, poke it too much, drag it or throw it.

- `web/pet.js`: brain (moods, reactions, animations, voice)
- `web/robot.js`: artwork and faces
- `web/ragdoll.js`: physics
- `web/sounds.js`: add your own clips (put the files in `web/sounds/`)

## Sound
It stays quiet when the phone is on silent or vibrate, and does not chatter over music or video. Mute it from the notification, the app, or the web page.
Most viral meme tracks belong to someone, so only add clips you are allowed to share, such as CC0 sounds from Freesound.

## Web app (Vercel)
Import the repository, Framework **Other**, Root Directory **web**, deploy, then in Chrome use **Add to Home screen**.

## Android (8.0 or newer)
Push to GitHub, wait for **Actions > Build APK**, download `claude-pet.apk` from **Releases**. Uninstall any older version first. Open it, tap **Summon pet**, allow **Display over other apps**, then tap **Summon pet** again.
If the permission is greyed out: App info > three-dot menu > **Allow restricted settings**. If the pet disappears, set battery use to **Unrestricted**.
