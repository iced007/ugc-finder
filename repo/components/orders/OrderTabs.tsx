"use client";

import { useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import { OrderProgress } from "@/components/orders/OrderProgress";

type TabId = "step" | "messages" | "timeline" | "details";

type OrderTabsProps = {
  orderId: string;
  summary: ReactNode;
  step: ReactNode;
  /** The chat, or null when the order has none (a draft). */
  messages: ReactNode;
  /** Messages from the other side since the viewer's last one. */
  newMessages: number;
  timeline: ReactNode;
  details: ReactNode;
};

const WIDE = "(min-width: 1024px)";

/**
 * The order page: a summary, then Next step, Messages, Timeline and Details
 * tabs. From 1024px the chat is a sticky right column and its tab is hidden.
 * Every panel stays mounted, so uploads and typed messages survive a switch.
 */
export function OrderTabs({
  orderId,
  summary,
  step,
  messages,
  newMessages,
  timeline,
  details,
}: OrderTabsProps) {
  const [active, setActive] = useState<TabId>("step");
  const baseId = useId();
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const hasChat = messages !== null;

  const tabs: { id: TabId; label: string }[] = [
    { id: "step", label: "Next step" },
    ...(hasChat ? [{ id: "messages" as const, label: "Messages" }] : []),
    { id: "timeline", label: "Timeline" },
    { id: "details", label: "Details" },
  ];

  // On a wide screen the chat is always shown, so its tab counts as Next step.
  const isShown = (id: TabId) => active === id;
  const stepOnWide = active === "messages";

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const wide = window.matchMedia(WIDE).matches;
    const order = tabs
      .filter((tab) => !(wide && tab.id === "messages"))
      .map((tab) => tab.id);
    const current = order.indexOf(stepOnWide && wide ? "step" : active);
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    let next: TabId | undefined;

    if (move !== undefined) {
      next = order[(current + move + order.length) % order.length];
    } else if (event.key === "Home") {
      next = order[0];
    } else if (event.key === "End") {
      next = order[order.length - 1];
    }
    if (next !== undefined) {
      event.preventDefault();
      setActive(next);
      tabRefs.current[next]?.focus();
    }
  }

  const panelClass = (id: TabId) =>
    isShown(id)
      ? ""
      : id === "step" && stepOnWide
        ? "hidden lg:block"
        : "hidden";

  return (
    <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
      <div className="min-w-0 space-y-4">
        {summary}
        <div
          aria-label="Order sections"
          className="border-line bg-card flex overflow-x-auto rounded-(--radius-control) border p-1"
          onKeyDown={onKeyDown}
          role="tablist"
        >
          {tabs.map((tab) => {
            const selected =
              isShown(tab.id) || (tab.id === "step" && stepOnWide);
            const wideSelected = tab.id === "step" && stepOnWide;

            return (
              <button
                aria-controls={`${baseId}-${tab.id}`}
                aria-selected={isShown(tab.id)}
                className={`inline-flex min-h-11 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-[8px] px-3 text-sm whitespace-nowrap transition-colors ${
                  isShown(tab.id)
                    ? "bg-primary-soft text-primary font-semibold"
                    : wideSelected
                      ? "text-ink-soft lg:bg-primary-soft lg:text-primary font-medium lg:font-semibold"
                      : "text-ink-soft hover:text-ink font-medium"
                } ${tab.id === "messages" ? "lg:hidden" : ""}`}
                id={`${baseId}-${tab.id}-tab`}
                key={tab.id}
                onClick={() => setActive(tab.id)}
                ref={(element) => {
                  tabRefs.current[tab.id] = element;
                }}
                role="tab"
                tabIndex={selected ? 0 : -1}
                type="button"
              >
                {tab.label}
                {tab.id === "messages" && newMessages > 0 ? (
                  <span className="bg-primary min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold text-white">
                    <span className="sr-only">, new: </span>
                    {newMessages}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {(["step", "timeline", "details"] as const).map((id) => (
          <div
            aria-labelledby={`${baseId}-${id}-tab`}
            className={`space-y-4 ${panelClass(id)}`}
            id={`${baseId}-${id}`}
            key={id}
            role="tabpanel"
          >
            {/* The action comes first so it is seen without scrolling. */}
            {{ step, timeline, details }[id]}
            {/* Shows itself only for direct-hire post orders. */}
            {id === "step" && <OrderProgress orderId={orderId} />}
          </div>
        ))}
      </div>

      {hasChat ? (
        <div
          aria-labelledby={`${baseId}-messages-tab`}
          className={`mt-4 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1 lg:mt-0 lg:block ${isShown("messages") ? "" : "hidden"}`}
          id={`${baseId}-messages`}
          role="tabpanel"
        >
          {messages}
        </div>
      ) : null}
    </div>
  );
}
