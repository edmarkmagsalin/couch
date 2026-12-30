# Chrome Web Store listing

## Store listing tab

- **Name:** Couch (from the manifest, set in 18b)
- **Summary** (from the manifest): Watch videos together: play, pause and seek in sync, with chat right beside the video. No account needed.
- **Category:** Entertainment
- **Language:** English
- **Homepage URL:** https://couch.salikop.com
- **Support URL:** https://github.com/edmarkmagsalin/couch/issues

### Description

Movie night, miles apart.

Couch keeps everyone’s video in step and puts the chat right beside it.

HOW IT WORKS
1. Open a video and click the Couch icon.
2. Create a room, then send your friends the code or the invite link.
3. Press play.

FEATURES
• Play, pause and seek stay in sync
• Check where everyone is and catch up together
• Chat with replies, emoji reactions, typing and seen marks
• Clickable links in chat
• Unread count on the toolbar icon
• The icon turns red on the tab you’re syncing
• Reactions that fly over the video
• Click a time in the chat to jump there
• Dock the panel left or right, or let it float
• Stays visible in fullscreen
• System, light or dark theme
• Alt+Shift+C hides or shows the panel

GOOD TO KNOW
• No sign-up. Choose a name and join.
• Everyone needs access to the video themselves. Couch does not stream or share it.
• Some video players, such as those inside embedded frames, may not work.
• Anyone with the room code can join, so share it carefully. Chat is not end-to-end encrypted.

Video in the screenshots: Big Buck Bunny © Blender Foundation, peach.blender.org, CC BY 3.0.

### Images

Upload from `store/images`, in this order:

- **Screenshots:** `screenshot-1.png` to `screenshot-5.png` (1280×800, framed). `plain/` has the same five without a frame.
- **Small promo tile:** `promo-small-440x280.png`

## Privacy practices tab

### Single purpose

Watch a video together with friends: keep playback in sync and chat beside the video.

### Permission justifications

| Permission | Justification |
|---|---|
| activeTab | Gives access to the current page only after the user clicks the Couch icon, to show the panel and control the video there. |
| scripting | Adds the chat panel and the video sync script to the tab the user chose, and adds the sync script again after that tab loads a new page. |
| storage | Saves the sign-in session, username, room code, theme, panel layout and cleared-chat times. |
| alarms | Wakes the service worker to reconnect to the room if Chrome stopped it or the connection failed. |

### Remote code

No, I am not using remote code.

### Data usage

Tick these:

| Category | Why |
|---|---|
| Personally identifiable information | The chosen username |
| Personal communications | Room chat messages |
| User activity | Play, pause, seek, typing, seen and online status |
| Website content | The video’s title and position |

Leave unticked: health, financial, authentication, location and web history.

Tick all three certifications (no selling, no unrelated use, no creditworthiness use).

### Privacy policy URL

https://couch.salikop.com/privacy

## Test instructions tab

No account is needed.

1. Open a page with a video and click the Couch icon.
2. Enter a name and choose Create room.
3. In a second Chrome profile with Couch installed, open the same video, click the icon and join with the room code.
4. Play, pause or seek in one window. The other follows. Send a chat message from either.
