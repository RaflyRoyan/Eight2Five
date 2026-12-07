import { useEffect, useRef, useState } from "react";
import { MENU_LABELS, useRegistry, type MenuId, type MenuItem } from "../features/registry";
import { selectIsDirty, useEditor } from "../store/editor";
import "./menuItems";

const MENU_ORDER: MenuId[] = ["file", "edit", "view"];
const never = () => false;

function MenuRow({ item, onDone }: { item: MenuItem; onDone: () => void }) {
  const disabled = (item.useDisabled ?? never)();
  const label = (item.useLabel ?? (() => item.label))();
  return (
    <>
      {item.separatorBefore && <div role="separator" className="my-1 h-px bg-gray-600" />}
      <button
        role="menuitem"
        disabled={disabled}
        onClick={() => {
          onDone();
          item.run();
        }}
        className="flex w-full items-center justify-between gap-8 rounded px-3 py-1.5 text-left text-[13px] text-gray-200 hover:bg-gray-600 disabled:text-gray-500 disabled:hover:bg-transparent"
      >
        <span>{label}</span>
        {item.shortcut && <span className="text-xs text-gray-400">{item.shortcut}</span>}
      </button>
    </>
  );
}

/** Bar atas ringkas: menu + nama show/status simpan. Semua aksi lain ada di menu, bukan tombol berderet. */
export function MenuBar() {
  const items = useRegistry((s) => s.menuItems);
  const name = useEditor((s) => s.show.name);
  const filePath = useEditor((s) => s.filePath);
  const dirty = useEditor(selectIsDirty);
  const [open, setOpen] = useState<MenuId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    const close = () => setOpen(null);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", close);
    };
  }, [open]);

  const menus = MENU_ORDER.filter((m) => items.some((i) => i.menu === m));

  return (
    <header className="flex h-9 shrink-0 items-center gap-1 border-b border-gray-700 bg-gray-800 px-2">
      <span className="mr-2 px-2 text-[13px] font-semibold tracking-wide text-gray-100">Drill Designer</span>
      <div ref={rootRef} role="menubar" className="flex items-center gap-0.5">
        {menus.map((m) => (
          <div key={m} className="relative">
            <button
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={open === m}
              onClick={() => setOpen(open === m ? null : m)}
              onMouseEnter={() => open && setOpen(m)}
              className={`rounded px-3 py-1 text-[13px] ${open === m ? "bg-gray-600 text-white" : "text-gray-300 hover:bg-gray-700"}`}
            >
              {MENU_LABELS[m]}
            </button>
            {open === m && (
              <div role="menu" className="absolute left-0 top-full z-40 mt-1 min-w-60 whitespace-nowrap rounded-md border border-gray-600 bg-gray-700 p-1 shadow-xl shadow-black/50">
                {items
                  .filter((i) => i.menu === m)
                  .map((i) => (
                    <MenuRow key={i.id} item={i} onDone={() => setOpen(null)} />
                  ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-2 px-2 text-[13px] text-gray-300" title={filePath ?? "Belum pernah disimpan"}>
        <span className="truncate">{name}</span>
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${dirty ? "bg-amber-400" : "bg-gray-500"}`}
          role="img"
          aria-label={dirty ? "Belum disimpan" : "Tersimpan"}
          title={dirty ? "Belum disimpan" : "Tersimpan"}
        />
      </div>
    </header>
  );
}
