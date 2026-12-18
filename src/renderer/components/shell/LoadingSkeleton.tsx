/** Static placeholder rows shown while config.cfg is read for the first time. */
export function LoadingSkeleton() {
  return (
    <div className="sh-skeleton" role="status" aria-label="Reading config.cfg">
      <div className="sh-skeleton__heading" />
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="sh-skeleton__row">
          <div className="sh-skeleton__text">
            <div className="sh-skeleton__bar" style={{ width: `${38 + ((i * 17) % 30)}%` }} />
            <div className="sh-skeleton__bar sh-skeleton__bar--thin" style={{ width: `${55 + ((i * 11) % 25)}%` }} />
          </div>
          <div className="sh-skeleton__control" />
        </div>
      ))}
    </div>
  );
}
