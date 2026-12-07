"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { api } from "@/convex/_generated/api";
import { NOTIFICATION_UNREAD_CAP } from "@/convex/lib/config";
import {
  notificationText,
  notificationTime,
  type NotificationItem,
} from "@/lib/notificationText";

const CONTROL =
  "inline-flex min-h-11 items-center rounded-(--radius-control) px-3 text-sm font-medium";

export function NotificationBell({ role }: { role: "brand" | "creator" }) {
  const data = useQuery(api.notifications.listMine);
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const unread = data?.unread ?? 0;
  const count =
    unread > NOTIFICATION_UNREAD_CAP
      ? `${NOTIFICATION_UNREAD_CAP}+`
      : String(unread);
  const label = unread > 0 ? `Notifications, ${count} unread` : "Notifications";

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    panelRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;

      if (
        !panelRef.current?.contains(target) &&
        !buttonRef.current?.contains(target)
      ) {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function openItem(item: NotificationItem, href: string) {
    if (item.readAt === undefined) {
      void markRead({ ids: [item._id] });
    }
    setOpen(false);
    router.push(href);
  }

  return (
    <div className="relative">
      <button
        aria-controls="notification-panel"
        aria-expanded={open}
        aria-label={label}
        className="text-ink hover:bg-line/50 relative inline-flex size-11 items-center justify-center rounded-(--radius-control)"
        onClick={() => (open ? close() : setOpen(true))}
        ref={buttonRef}
        type="button"
      >
        <svg
          aria-hidden="true"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
        >
          <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 ? (
          <span
            aria-hidden="true"
            className="bg-primary text-paper absolute top-1 right-0.5 min-w-5 rounded-full px-1 text-center text-xs leading-5 font-semibold"
          >
            {count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          aria-label="Notifications"
          className="pop-down border-line bg-paper fixed inset-x-4 top-16 z-50 max-h-[70vh] overflow-y-auto rounded-(--radius-control) border shadow-lg outline-none sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
          id="notification-panel"
          ref={panelRef}
          role="dialog"
          tabIndex={-1}
        >
          <div className="border-line flex items-center justify-between gap-2 border-b px-4 py-2">
            <h2 className="text-ink text-sm font-semibold">Notifications</h2>
            {unread > 0 ? (
              <button
                className={`${CONTROL} text-accent-ink hover:bg-line/50`}
                onClick={() => void markAllRead()}
                type="button"
              >
                Mark all as read
              </button>
            ) : null}
          </div>

          {data === undefined ? (
            <p className="text-ink-soft px-4 py-6 text-sm">Loading…</p>
          ) : data === null || data.items.length === 0 ? (
            <p className="text-ink-soft px-4 py-6 text-sm">
              No notifications yet. Updates on your orders show up here.
            </p>
          ) : (
            <ul className="divide-line divide-y">
              {data.items.map((item) => {
                const { text, href } = notificationText(item, role);
                const isUnread = item.readAt === undefined;

                return (
                  <li key={item._id}>
                    <button
                      className={`hover:bg-line/40 flex min-h-11 w-full items-start gap-3 px-4 py-3 text-left ${isUnread ? "bg-primary-soft/40" : ""}`}
                      onClick={() => openItem(item, href)}
                      type="button"
                    >
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm break-words ${isUnread ? "text-ink font-semibold" : "text-ink-soft"}`}
                        >
                          {text}
                        </span>
                        <span className="text-ink-soft mt-1 block text-xs">
                          {notificationTime(item.createdAt)}
                        </span>
                      </span>
                      {isUnread ? (
                        <span className="bg-highlight text-ink shrink-0 rounded-full px-2 text-xs leading-5 font-semibold">
                          New
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
