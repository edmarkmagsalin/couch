import { contact, Document, type Section } from './Document';

const sections: Section[] = [
  [
    'Using Couch',
    'By using Couch you agree to these terms. If you don’t agree, don’t use it.',
  ],
  [
    'Your content',
    'You are responsible for what you send and play. Only watch content you have the right to access, and follow the rules of the streaming site.',
  ],
  [
    'Not allowed',
    'Harassment, unlawful content, disrupting the service or getting into rooms you weren’t invited to.',
  ],
  [
    'Affiliation',
    'Couch is not affiliated with or endorsed by any video or streaming service.',
  ],
  [
    'No warranty',
    'Couch is provided as is. It may be interrupted, change or stop at any time. Rooms and chat history are temporary and may be deleted.',
  ],
  [
    'Liability',
    'To the extent the law allows, the developer is not liable for losses from using Couch.',
  ],
  contact,
];

export function Terms() {
  return <Document title="Terms of use" sections={sections} />;
}
