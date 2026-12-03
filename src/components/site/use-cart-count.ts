"use client";

import { useEffect, useState } from "react";

export const CART_EVENT = "cutmark:cart-changed";

/** Tell the header the cart changed (after add / remove). */
export function notifyCartChanged() {
  window.dispatchEvent(new Event(CART_EVENT));
}

/** Cart item count for the header badge; refreshes on cart events. */
export function useCartCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () =>
      fetch("/api/cart/count")
        .then((r) => (r.ok ? r.json() : { count: 0 }))
        .then((d) => alive && setCount(d.count ?? 0))
        .catch(() => {});
    load();
    window.addEventListener(CART_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(CART_EVENT, load);
    };
  }, [enabled]);
  return enabled ? count : 0;
}
