import { contact, Document, type Section } from './Document';

const sections: Section[] = [
  [
    'What Couch handles',
    'An anonymous account ID, your username, room code, chat messages, replies and seen marks, playback status and position, and the video title. A video’s source address is not saved.',
  ],
  [
    'Why',
    'Only to run rooms, sync playback and chat, and keep them secure.',
  ],
  [
    'Who sees it',
    'People in your room see your username, messages, seen marks, video title and position. Anyone with the room code can join, so share it carefully.',
  ],
  [
    'Service providers',
    'Supabase stores and delivers room data. Vercel hosts the website. Both may process technical data such as your IP address.',
  ],
  [
    'How long it is kept',
    'A room keeps its newest 50 messages. A room and its content are deleted after about 24 hours without activity. Anonymous account IDs and provider logs may be kept longer.',
  ],
  [
    'On your device',
    'Your sign-in session, username, room code and theme are saved in browser or extension storage. Clearing it removes them.',
  ],
  [
    'Security',
    'Data is sent over encrypted connections. Chat is not end-to-end encrypted.',
  ],
  contact,
];

export function Privacy() {
  return <Document title="Privacy policy" sections={sections} />;
}
