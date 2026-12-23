import { Button, Card, Input, ThemeToggle, type ThemeTarget } from '@couch/ui';

export function Spike({ host, onClose }: { host: ThemeTarget; onClose: () => void }) {
  return (
    <Card className="fixed top-4 right-4 flex w-80 flex-col gap-2 bg-popover shadow-xl">
      <div className="flex items-center justify-between">
        <strong className="text-primary">couch spike</strong>
        <ThemeToggle target={host} />
      </div>
      <Input placeholder="Message" aria-label="Message" />
      <div className="flex gap-2">
        <Button className="flex-1">Send</Button>
        <Button variant="glass" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}
