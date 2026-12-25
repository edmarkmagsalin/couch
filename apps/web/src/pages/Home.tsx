import { buttonVariants, cn } from '@couch/ui';
import { Download, Link, MessageCircle, Play, RefreshCw, Smartphone } from 'lucide-react';
import { useEffect } from 'react';
import { RELEASES_URL } from '../links';

const features = [
  { Icon: RefreshCw, title: 'Stays in sync', text: 'Play, pause and seek together. Sync up in one tap if someone falls behind.' },
  { Icon: MessageCircle, title: 'Chat as you watch', text: 'Replies, typing and seen marks, plus reactions that float over the video.' },
  { Icon: Link, title: 'Easy to join', text: 'Share a room code or an invite link. No account to set up.' },
];

const steps = [
  { title: 'Install', text: 'Add the Couch extension to Chrome.' },
  { title: 'Open a video', text: 'Click the Couch icon and create a room.' },
  { title: 'Invite friends', text: 'Send the link and press play.' },
];

const reactions = [
  { text: 'That plot twist!', className: 'top-[18%] -left-1' },
  { text: 'Rewatch 12:05?', className: 'top-[32%] -right-1 [animation-delay:-1s]' },
  { text: '😂 🍿', className: 'bottom-[18%] left-[10%] [animation-delay:-2s]' },
];

const wrap = 'mx-auto w-full max-w-6xl px-4 md:px-6';
const heading = 'text-3xl font-bold tracking-tight md:text-4xl';
const pill = (variant?: 'glass') => cn(buttonVariants({ variant }), 'h-11 rounded-full px-6');

export function Home() {
  // The page is drawn after loading, too late for the browser to find `/#features` itself.
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <>
      <div className={cn(wrap, 'py-16 text-center md:py-24')}>
        <h1 className="text-5xl leading-none font-extrabold tracking-tighter md:text-7xl">
          Movie night,<br /><span className="text-primary">miles apart.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-xl text-muted-foreground">
          Couch keeps everyone’s video in step and puts the chat right beside it.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a className={pill()} href={RELEASES_URL}><Download aria-hidden="true" />Download for Chrome</a>
          <a className={pill('glass')} href="#how">See how it works</a>
        </div>
        <div
          role="img" aria-label="A shared video with friends reacting"
          className="relative mx-auto mt-14 grid aspect-video max-w-4xl place-items-center rounded-2xl bg-linear-135 from-[#26304a] via-[#0a0a10] to-[#3a0d18] text-white shadow-2xl"
        >
          <span className="grid size-18 place-items-center rounded-full bg-white/15"><Play className="size-8" /></span>
          {reactions.map(({ text, className }) => (
            <span
              key={text}
              className={cn('absolute rounded-full bg-white px-3 py-1 text-xs text-zinc-900 shadow-lg md:px-4 md:py-2 md:text-sm motion-safe:animate-[bob_4s_ease-in-out_infinite]', className)}
            >
              {text}
            </span>
          ))}
          <span className="absolute inset-x-6 bottom-5 h-1 rounded bg-white/25"><span className="block h-full w-[45%] rounded bg-primary" /></span>
        </div>
      </div>

      <section id="features" aria-label="Features" className={cn(wrap, 'grid scroll-mt-20 gap-12 py-20 md:grid-cols-3')}>
        {features.map(({ Icon, title, text }) => (
          <div key={title}>
            <Icon aria-hidden="true" className="size-8 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">{title}</h2>
            <p className="text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>

      <section id="how" className="scroll-mt-16 bg-secondary/50 py-20">
        <div className={wrap}>
          <h2 className={heading}>Three steps to showtime</h2>
          <ol className="mt-8 grid gap-12 md:grid-cols-3">
            {steps.map(({ title, text }, index) => (
              <li key={title}>
                <span aria-hidden="true" className="text-6xl font-extrabold text-primary">{index + 1}</span>
                <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                <p className="text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Secret for now: remove both `hidden` classes to make the remote public. */}
      <section id="remote" className="hidden">
        <div className={cn(wrap, 'flex flex-wrap items-center justify-between gap-8 py-20')}>
          <div className="max-w-md">
            <h2 className={heading}>Your phone is the remote</h2>
            <p className="mt-3 text-muted-foreground">Pause, seek, change the volume and chat without leaving your seat.</p>
          </div>
          <a className={cn(pill('glass'), 'hidden')} href="/remote"><Smartphone aria-hidden="true" />Open remote</a>
        </div>
      </section>
    </>
  );
}
