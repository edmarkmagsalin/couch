import { contact, Document, type Section } from './Document';

const sections: Section[] = [
  [
    'What Couch handles',
    'An anonymous account ID, your username, room code, chat messages, emoji reactions, replies, seen marks, typing and online status, playback status and position, and the video title. A video’s source address is not saved. You don’t give an email address or password.',
  ],
  [
    'What the extension reads',
    'When you click the Couch icon on a page, the extension finds the video there, controls its playback and volume, and reads its position and title (which may be the page title). Your browsing history is not collected.',
  ],
  [
    'Why',
    'Only to run rooms, sync playback and chat, and keep them secure.',
  ],
  [
    'Who sees it',
    'People in your room see your username, messages, emoji reactions, seen marks, typing and online status, video title and position. Anyone with the room code can join, so share it carefully. An invite link is the video page’s address with the room code added, so that site can see the code when the link is opened.',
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
    'Your sign-in session, username, room code, theme, panel layout and cleared-chat times are saved in browser or extension storage. Clearing it, or removing the extension, removes them. Clearing the chat only hides it on your device.',
  ],
  [
    'What we don’t do',
    'Your data is not sold, used for advertising or credit decisions, or shared for anything unrelated to running Couch. The extension’s use of information follows the Chrome Web Store User Data Policy, including its Limited Use requirements.',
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
