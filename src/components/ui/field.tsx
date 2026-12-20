import { CopyButton } from "@/components/ui/copy-button";

/** One ledger row: label left, value right. The app's only data row. */
export function Field({
  label,
  value,
  title,
  copy,
  wrap = false,
}: {
  label: string;
  value: string;
  title?: string;
  copy?: { label: string; done: string };
  wrap?: boolean;
}) {
  return (
    <div className="flex w-full items-baseline gap-4 rounded-lg bg-foreground/[0.045] px-3 py-2 text-left">
      <dt className="label w-[140px] shrink-0 leading-snug">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-1.5">
        <span
          className={
            wrap
              ? "text-[12.5px] font-medium break-all text-left leading-snug text-foreground/85 select-text"
              : "truncate text-[12.5px] font-medium text-foreground/85 select-text"
          }
          title={title ?? value}
        >
          {value}
        </span>
        {copy ? <CopyButton value={value} label={copy.label} done={copy.done} /> : null}
      </dd>
    </div>
  );
}
