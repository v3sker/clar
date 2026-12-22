"use client";
import { useId, useState } from "react";
import { order } from "../lib/trace";

/** The shop order: move the quantity and see which branches run. */
export function OrderCalculator() {
  const id = useId();
  const [quantity, setQuantity] = useState(3);
  const price = 120;
  const o = order(price, quantity);
  const rows: [string, string, boolean][] = [
    ["Subtotal", `${price} × ${quantity} = ${o.subtotal} lei`, true],
    ["Reducere", o.percent ? `${o.subtotal} ≥ 300, deci 10% = ${o.discount} lei` : `${o.subtotal} < 300, deci 0 lei`, o.percent > 0],
    ["După reducere", `${o.subtotal} − ${o.discount} = ${o.afterDiscount} lei`, true],
    ["Livrare", o.delivery ? `${o.afterDiscount} < 500, deci ${o.delivery} lei` : `${o.afterDiscount} ≥ 500, deci gratuită`, o.delivery === 0],
  ];
  return (
    <div data-order className="not-prose my-7 rounded-[var(--radius-lg)] border border-separator bg-bg-elevated p-5 shadow-[var(--shadow-sm)]">
      <label htmlFor={id} className="flex items-baseline justify-between font-semibold">
        Cantitatea
        <output htmlFor={id} className="font-mono text-accent tabular-nums">{quantity}</output>
      </label>
      <input id={id} type="range" min={1} max={8} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="stepper-slider mt-2 w-full" />
      <dl className="mt-3 flex flex-col gap-1.5">
        {rows.map(([name, value, on]) => (
          <div key={name} className={`flex flex-wrap items-baseline justify-between gap-x-4 rounded-[var(--radius-sm)] px-3 py-2 ${on ? "bg-accent-soft" : "bg-bg-sunken text-fg-muted"}`}>
            <dt className="text-[0.9375rem]">{name}</dt>
            <dd className="font-mono text-[0.875rem] tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="mt-1 flex items-baseline justify-between px-3">
          <dt className="font-semibold">Total</dt>
          <dd className="text-headline tabular-nums">{o.total} lei</dd>
        </div>
      </dl>
    </div>
  );
}
