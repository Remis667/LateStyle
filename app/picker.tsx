import { Check, ChevronDown } from "lucide-react";
import { useId, useRef, useState, useLayoutEffect } from "react";

export default function Picker<T extends string | number>({
  label,
  value,
  options,
  change,
  icon,
}: {
  label: string;
  value: T;
  options: [T, string][];
  change: (v: T) => void;
  icon?: React.ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const index = Math.max(
    0,
    options.findIndex(([k]) => value === k),
  );
  const [active, highlight] = useState(index);
  const typed = useRef({ text: "", time: 0 });
  useLayoutEffect(() => {
    if (!open) return;
    const menu = list.current!,
      button = trigger.current!;
    function position() {
      const r = button.getBoundingClientRect();
      const width = Math.min(
        innerWidth - 24,
        Math.max(r.width, icon ? 210 : 230),
      );
      const up = innerHeight - r.bottom < 250 && r.top > innerHeight - r.bottom;
      Object.assign(menu.style, {
        width: width + "px",
        left: Math.max(12, Math.min(r.left, innerWidth - width - 12)) + "px",
        top: up ? "auto" : r.bottom + 6 + "px",
        bottom: up ? innerHeight - r.top + 6 + "px" : "auto",
        maxHeight:
          Math.min(440, (up ? r.top : innerHeight - r.bottom) - 18) + "px",
      });
    }
    position();
    menu.showPopover();
    const close = (e: Event) => {
      if (
        !button.contains(e.target as Node) &&
        !menu.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("focusin", close);
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("focusin", close);
      menu.hidePopover();
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (open)
      list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  function select(i: number) {
    change(options[i][0]);
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <div className={icon ? "picker serverPicker" : "picker"}>
      <button
        type="button"
        ref={trigger}
        role="combobox"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? id + active : undefined}
        onClick={() => {
          highlight(index);
          setOpen(!open);
        }}
        onKeyDown={(e) => {
          if (["Tab", "Escape"].includes(e.key)) {
            if (open) e.stopPropagation();
            setOpen(false);
            return;
          }
          if (["Enter", " "].includes(e.key)) {
            e.preventDefault();
            if (open) select(active);
            else {
              highlight(index);
              setOpen(true);
            }
            return;
          }
          const key = e.key;
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
            e.preventDefault();
            setOpen(true);
            highlight(
              key === "Home"
                ? 0
                : key === "End"
                  ? options.length - 1
                  : !open
                    ? index
                    : (active +
                        (key === "ArrowDown" ? 1 : -1) +
                        options.length) %
                      options.length,
            );
          } else if (key.length === 1 && !e.ctrlKey && !e.metaKey) {
            const now = Date.now();
            const text =
              (now - typed.current.time < 700 ? typed.current.text : "") +
              key.toLowerCase();
            typed.current = { text, time: now };
            const i = options.findIndex(([, v]) =>
              v.toLowerCase().startsWith(text),
            );
            if (i >= 0) {
              highlight(i);
              setOpen(true);
            }
          }
        }}
      >
        {icon}
        <span>{options[index][1]}</span>
        <ChevronDown size={15} />
      </button>
      <div
        id={id}
        ref={list}
        popover="manual"
        role="listbox"
        aria-label={label}
        className="pickList"
      >
        {options.map(([k, text], i) => (
          <div
            id={id + i}
            key={k}
            role="option"
            aria-selected={k === value}
            data-active={i === active}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => select(i)}
          >
            {text}
            {k === value && <Check size={16} />}
          </div>
        ))}
      </div>
    </div>
  );
}
