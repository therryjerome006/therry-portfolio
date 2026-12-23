"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";

type Item = { id: string; slug: string; name: string };
type Group = { parent: Item; children: Item[] };

/**
 * Category bar of the market. A category opens only when it is clicked (or chosen with the keyboard),
 * never when the pointer passes over it; a second click, Escape, a click elsewhere or a new page closes it.
 */
export function MegaMenu({ groups }: { groups: Group[] }) {
  const [state, setState] = useState<{ id: string | null; path: string }>({ id: null, path: "" });
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  // A new page closes the panel without an effect: the open state belongs to the page it was opened on.
  const open = state.path === pathname ? state.id : null;
  const current = groups.find((group) => group.parent.id === open);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setState({ id: null, path: "" });
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setState({ id: null, path: "" });
      root.current?.querySelector<HTMLButtonElement>(`[data-cat="${open}"]`)?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function toggle(id: string) {
    setState(open === id ? { id: null, path: "" } : { id, path: pathname });
  }

  return (
    <div className="relative" ref={root}>
      <div className="market-cats" role="navigation" aria-label="Catégories de services">
        {groups.map((group) => {
          const expanded = open === group.parent.id;
          return (
            <button
              key={group.parent.id}
              type="button"
              className="market-cat"
              data-cat={group.parent.id}
              aria-expanded={expanded}
              aria-controls={expanded ? "market-drop" : undefined}
              onClick={() => toggle(group.parent.id)}
            >
              {group.parent.name}
              <ChevronDown size={15} aria-hidden="true" className="market-cat-chevron" />
            </button>
          );
        })}
      </div>
      {current ? (
        <div className="market-drop" id="market-drop">
          <div className="market-drop-inner">
            <div className="market-drop-head">
              <p>{current.parent.name}</p>
              <Link href={`/talents/categories/${current.parent.slug}`} className="market-drop-all">Voir toute la catégorie</Link>
              <button type="button" className="market-drop-close" aria-label="Fermer les sous-catégories" onClick={() => setState({ id: null, path: "" })}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {current.children.length === 0 ? (
              <p className="market-muted">Pas encore de sous-catégorie : la catégorie entière est disponible.</p>
            ) : (
              <ul className="market-drop-list">
                {current.children.map((child) => (
                  <li key={child.id}>
                    <Link href={`/talents/categories/${child.slug}`}>{child.name}</Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
