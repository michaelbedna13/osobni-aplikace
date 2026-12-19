interface Props<T extends string> {
  items: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}

/** Záložky obrazovky modulu – rozdělí dlouhý obsah, ať je vidět jen to podstatné. */
export function Tabs<T extends string>({ items, value, onChange, label }: Props<T>) {
  return (
    // pět a víc záložek: menší písmo a šířka podle textu, ať se vejdou i delší názvy
    <div className={`tabs${items.length > 4 ? " tabs-dense" : ""}`} role="tablist" aria-label={label} style={{ gridTemplateColumns: `repeat(${items.length}, ${items.length > 4 ? "auto" : "1fr"})` }}>
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={value === it.id}
          className={value === it.id ? "on" : undefined}
          onClick={() => onChange(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
