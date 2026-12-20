import type { KeyboardEvent } from "react";
import { House, Wrench } from "lucide-react";
import { Dock, DockIcon } from "@/components/ui/dock";
import { cn } from "@/lib/utils";
import type { Copy } from "@/i18n";

export type Page = "home" | "system";

const ITEMS: { id: Page; icon: typeof House; key: keyof Copy }[] = [
  { id: "home", icon: House, key: "navHome" },
  { id: "system", icon: Wrench, key: "navSystem" },
];

/** Page switcher pinned to the bottom edge of the window. */
export function PageDock({
  page,
  onPage,
  t,
}: {
  page: Page;
  onPage: (page: Page) => void;
  t: Copy;
}) {
  const activate = (event: KeyboardEvent<HTMLDivElement>, id: Page) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onPage(id);
  };

  return (
    <div
      role="group"
      aria-label={t.pages}
      className="pointer-events-none relative z-20 flex shrink-0 justify-center pt-1 pb-3"
    >
      <Dock
        iconSize={34}
        iconMagnification={38}
        iconDistance={100}
        className="pointer-events-auto mt-0 h-11 gap-1 rounded-full border border-foreground/10 bg-background p-1 shadow-[0_10px_28px_-8px_rgba(0,0,0,0.55)] backdrop-blur-xl"
      >
        {ITEMS.map(({ id, icon: Icon, key }) => {
          const active = page === id;
          return (
            <DockIcon
              key={id}
              role="button"
              tabIndex={0}
              aria-label={t[key] as string}
              aria-current={active ? "page" : undefined}
              title={t[key] as string}
              onClick={() => onPage(id)}
              onKeyDown={(event) => activate(event, id)}
              className={cn(
                "rounded-full transition-colors",
                active
                  ? "bg-primary/35 text-foreground"
                  : "text-muted-foreground hover:bg-foreground/10 hover:text-foreground",
              )}
            >
              <Icon className="size-5" strokeWidth={1.8} />
            </DockIcon>
          );
        })}
      </Dock>
    </div>
  );
}
