import type { ReactNode } from 'react';

export function PageShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className="space-y-6">
      <div className="rounded-lg border border-[hsl(var(--border))] bg-white p-6 shadow-soft">
        <div className="text-sm font-medium uppercase tracking-[0.24em] text-slate-500">JJ Footwear</div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>
      </div>
      {children}
    </section>
  );
}
