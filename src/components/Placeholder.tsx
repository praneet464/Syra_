import type { LucideIcon } from "lucide-react";

export function Placeholder({ title, icon: Icon }: { title: string; icon: LucideIcon }) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      <div className="card-surface flex flex-col items-center justify-center gap-3 p-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
          <Icon className="h-7 w-7" />
        </div>
        <p className="font-heading text-lg font-semibold">Coming soon</p>
        <p className="text-sm text-muted-foreground">This section is being built.</p>
      </div>
    </div>
  );
}
