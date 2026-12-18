import { useRef, useState } from "react";
import { History, Search, X } from "lucide-react";
import { useSetting, useNotify, readSetting } from "./feedback";
import { useSite } from "./shell";
export default function QuickSearch({
  scope,
  value,
  change,
}: {
  scope: string;
  value: string;
  change: (s: string) => void;
}) {
  const { t } = useSite();
  const notify = useNotify();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [stored, write] = useSetting<string[]>("recent:" + scope, []);
  const recent = Array.isArray(stored)
    ? stored.filter((item) => typeof item === "string")
    : [];
  const visible = open && recent.length > 0;
  function remember() {
    const query = value.trim();
    if (!query) return;
    write(
      [
        query,
        ...recent.filter((s) => s.toLowerCase() !== query.toLowerCase()),
      ].slice(0, 6),
    );
  }
  function select(text: string) {
    change(text);
    input.current?.focus();
    setOpen(false);
  }
  return (
    <div
      className="quick"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setOpen(false);
          remember();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          input.current?.focus();
          setOpen(false);
        }
      }}
    >
      <div className="search">
        <Search size={17} />
        <input
          ref={input}
          type="search"
          autoComplete="off"
          maxLength={64}
          aria-label={t("Поиск", "Search")}
          placeholder={t("Поиск", "Search")}
          value={value}
          onFocus={() => setOpen(!value)}
          onClick={() => setOpen(!value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              remember();
              setOpen(false);
            }
            if (e.key === "ArrowDown" && visible) {
              e.preventDefault();
              e.currentTarget
                .closest(".quick")
                ?.querySelector<HTMLButtonElement>(".recent button")
                ?.focus();
            }
          }}
          onChange={(e) => {
            change(e.target.value);
            setOpen(!e.target.value);
          }}
        />
        {value ? (
          <button
            className="plain"
            aria-label={t("Сбросить поиск", "Reset search")}
            onClick={() => {
              remember();
              select("");
            }}
          >
            <X />
          </button>
        ) : (
          recent.length > 0 && (
            <button
              className="plain"
              aria-expanded={visible}
              title={t("История поиска", "Search history")}
              aria-label={t("История поиска", "Search history")}
              onClick={() => setOpen(!open)}
            >
              <History />
            </button>
          )
        )}
      </div>
      {visible && (
        <div className="recent card">
          <b>{t("Недавние запросы", "Recent searches")}</b>
          {recent.map((q) => (
            <button key={q} onClick={() => select(q)}>
              <History size={15} />
              <span>{q}</span>
            </button>
          ))}
          <button
            className="more"
            onClick={() => {
              write([]);
              setOpen(false);
              notify(
                t("История очищена", "Search history cleared"),
                "success",
                {
                  label: t("Вернуть", "Undo"),
                  run: () => {
                    const now = readSetting<string[]>("recent:" + scope, []);
                    write([...new Set([...now, ...recent])].slice(0, 6));
                  },
                },
              );
            }}
          >
            {t("Очистить историю", "Clear history")}
          </button>
        </div>
      )}
    </div>
  );
}
