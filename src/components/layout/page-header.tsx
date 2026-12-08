import type { ReactNode } from "react";

export type PageHeaderProps = {
  /** The screen's name, as in the sidebar: "Products", "Inventory". */
  title: string;
  /** One line of context when the title alone is not enough. */
  description?: ReactNode;
  /** The screen's actions; the primary one last. */
  actions?: ReactNode;
};

/** The top of every panel screen: one h1 and the screen's actions. */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
