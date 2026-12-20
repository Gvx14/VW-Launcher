import { FolderOpen, FolderSearch } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";

/** One ledger row: label left, value right. The app's only data row. */
export function Field({
  label,
  value,
  title,
  copy,
  wrap = false,
  open,
  browse,
}: {
  label: string;
  value: string;
  title?: string;
  copy?: { label: string; done: string };
  wrap?: boolean;
  open?: { label: string; onClick: () => void };
  browse?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex min-h-[44px] w-full items-center gap-4 rounded-lg bg-foreground/[0.045] px-3 py-1.5 text-left">
      <dt className="label w-[140px] shrink-0 self-center leading-snug">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-1.5">
        <span
          className={
            wrap
              ? "min-w-0 flex-1 text-[12.5px] font-medium break-all text-left leading-snug text-foreground/85 select-text"
              : "min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground/85 select-text"
          }
          title={title ?? value}
        >
          {value}
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          {browse ? (
            <button
              type="button"
              onClick={browse.onClick}
              aria-label={browse.label}
              title={browse.label}
              className="flex size-7 items-center justify-center text-foreground/60 transition-colors hover:text-primary"
            >
              <FolderSearch className="size-3.5" />
            </button>
          ) : null}
          {open ? (
            <button
              type="button"
              onClick={open.onClick}
              aria-label={open.label}
              title={open.label}
              className="flex size-7 items-center justify-center text-foreground/60 transition-colors hover:text-primary"
            >
              <FolderOpen className="size-3.5" />
            </button>
          ) : null}
          {copy ? <CopyButton value={value} label={copy.label} done={copy.done} /> : null}
        </div>
      </dd>
    </div>
  );
}
