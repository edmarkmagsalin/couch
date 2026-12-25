import { buttonVariants, Card, cn } from '@couch/ui';
import { Download, KeyRound, MessageCircle, Play, RefreshCw, Smartphone } from 'lucide-react';
import { RELEASES_URL } from '../links';

const features = [
  { Icon: RefreshCw, title: 'Synced playback', text: 'Play, pause and seek stay aligned for everyone.' },
  { Icon: MessageCircle, title: 'Room chat', text: 'Reply, see who is typing and who has seen it.' },
  { Icon: KeyRound, title: 'Invite with a code', text: 'Create a room and share the code or link.' },
];

export function Home() {
  return (
    <>
      <Card className="flex flex-col gap-2">
        <h1 className="text-2xl leading-tight font-bold">Watch together, even when you’re apart.</h1>
        <p className="text-muted-foreground">Sync video playback and chat with friends in a shared room.</p>
        <div className="flex gap-2">
          <a className={cn(buttonVariants(), 'flex-1')} href={RELEASES_URL}>
            <Download aria-hidden="true" />Download
          </a>
          {/* Secret for now: remove `hidden` to make the remote public. */}
          <a className={cn(buttonVariants({ variant: 'glass' }), 'hidden flex-1')} href="/remote">
            <Smartphone aria-hidden="true" />Open remote
          </a>
        </div>
        <a className={buttonVariants({ variant: 'glass' })} href="/player">
          <Play aria-hidden="true" />Open player
        </a>
      </Card>
      {features.map(({ Icon, title, text }) => (
        <Card key={title} className="flex items-center gap-3">
          <Icon aria-hidden="true" className="size-6 shrink-0" />
          <div>
            <h2 className="font-semibold">{title}</h2>
            <p className="text-sm text-muted-foreground">{text}</p>
          </div>
        </Card>
      ))}
    </>
  );
}
