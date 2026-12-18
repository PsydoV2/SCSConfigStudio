/** Backup timeline, grouped by day. Restore writes immediately (after confirm). */
import { useEffect, useId, useMemo, useState } from "react";
import type { BackupEntry, ParamValues } from "../../../shared/types";
import { diffKeys, useStudio } from "../../state/studio";
import { dayLabel, formatClock, formatDate, plural, relativeTime, useConfirm, useSaveFlow, useToast } from "../feedback";
import { dayKey } from "../feedback/time";
import { Icon } from "../ui/Icons";
import { Button, IconButton } from "../ui/primitives";
import { DiffList } from "./DiffList";
import { diffRows } from "./params";

function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function BackupsTab() {
  const { current, refreshBackups, deleteBackup } = useStudio();
  const { restoreNow } = useSaveFlow();
  const confirm = useConfirm();
  const toast = useToast();
  const now = useNow();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const groups = useMemo(() => {
    const sorted = [...current.backups].sort((a, b) => b.createdAt - a.createdAt);
    const out: Array<{ key: number; label: string; items: BackupEntry[] }> = [];
    for (const b of sorted) {
      const k = dayKey(b.createdAt);
      const last = out[out.length - 1];
      if (last && last.key === k) last.items.push(b);
      else out.push({ key: k, label: dayLabel(b.createdAt, now), items: [b] });
    }
    return out;
  }, [current.backups, now]);

  const newest = groups[0]?.items[0]?.path;

  async function onRefresh() {
    setRefreshing(true);
    try {
      await refreshBackups();
    } finally {
      setRefreshing(false);
    }
  }

  async function onDelete(b: BackupEntry) {
    const ok = await confirm({
      title: "Delete this backup?",
      body: `The backup from ${formatClock(b.createdAt)}, ${formatDate(b.createdAt)} is removed from disk. This can't be undone.`,
      confirmLabel: "Delete backup",
      tone: "danger",
    });
    if (!ok) return;
    const done = await deleteBackup(b.path);
    toast.show(
      done
        ? { message: "Backup deleted." }
        : { tone: "error", message: "Couldn't delete the backup. Check that the file isn't open in another program." },
    );
  }

  async function onShow(b: BackupEntry) {
    const res = await window.api.system.openPath(b.path);
    if (!res.success) toast.show({ tone: "error", message: "Couldn't open the backup folder." });
  }

  return (
    <div className="in-scroll">
      <div className="in-intro">
        <p>Backups are made automatically before every save and restore. The newest 25 are kept.</p>
        <IconButton
          icon="refresh"
          size="sm"
          label="Refresh backups"
          onClick={() => void onRefresh()}
          disabled={refreshing}
          className={refreshing ? "is-spinning" : ""}
        />
      </div>

      {groups.length === 0 ? (
        <div className="in-empty">
          <p className="in-empty__title">No backups yet</p>
          <p className="in-empty__text">The first one is made when you save.</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="in-day" aria-label={g.label}>
            <h3 className="in-day__title">{g.label}</h3>
            <ol className="in-timeline">
              {g.items.map((b) => (
                <BackupRow
                  key={b.path}
                  backup={b}
                  saved={current.saved}
                  now={now}
                  isNewest={b.path === newest}
                  expanded={expanded === b.path}
                  onToggle={() => setExpanded((e) => (e === b.path ? null : b.path))}
                  onRestore={() => void restoreNow(b)}
                  onShow={() => void onShow(b)}
                  onDelete={() => void onDelete(b)}
                />
              ))}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}

interface BackupRowProps {
  backup: BackupEntry;
  saved: ParamValues;
  now: number;
  isNewest: boolean;
  expanded: boolean;
  onToggle: () => void;
  onRestore: () => void;
  onShow: () => void;
  onDelete: () => void;
}

function BackupRow({ backup, saved, now, isNewest, expanded, onToggle, onRestore, onShow, onDelete }: BackupRowProps) {
  const detailId = useId();
  const diffCount = useMemo(() => diffKeys(backup.values, saved).length, [backup.values, saved]);
  const rows = useMemo(() => (expanded ? diffRows(saved, backup.values) : []), [expanded, saved, backup.values]);

  return (
    <li className={`in-backup ${expanded ? "is-expanded" : ""} ${isNewest ? "is-newest" : ""}`}>
      <span className="in-backup__node" aria-hidden="true" />
      <button
        type="button"
        className="in-backup__head"
        aria-expanded={expanded}
        aria-controls={expanded ? detailId : undefined}
        onClick={onToggle}
      >
        <span className="in-backup__time num">{formatClock(backup.createdAt)}</span>
        <span className="in-backup__rel num">{relativeTime(backup.createdAt, now)}</span>
        <span className={`in-backup__diff num ${diffCount === 0 ? "is-same" : ""}`}>
          {diffCount === 0 ? "Same as current file" : `${plural(diffCount, "difference")} from current file`}
        </span>
        <Icon name="chevronRight" size={14} className="in-chevron" />
      </button>
      {expanded && (
        <div className="in-backup__detail" id={detailId}>
          {diffCount > 0 && <p className="in-backup__caption">Current file, then this backup</p>}
          {diffCount === 0 ? (
            <p className="in-diff__empty">This backup matches the current config.cfg.</p>
          ) : (
            <DiffList rows={rows} label="Differences from the current file" />
          )}
          <div className="in-backup__actions">
            <Button size="sm" variant="secondary" icon="history" onClick={onRestore}>
              Restore backup
            </Button>
            <Button size="sm" variant="ghost" icon="folder" onClick={onShow}>
              Show in folder
            </Button>
            <Button size="sm" variant="ghost" icon="trash" className="in-btn-danger" onClick={onDelete}>
              Delete
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
