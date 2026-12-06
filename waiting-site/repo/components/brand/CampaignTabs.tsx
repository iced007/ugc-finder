"use client";

import { type KeyboardEvent, useRef, useState } from "react";

import { CampaignForm, CampaignList } from "@/components/brand/CampaignForm";

const TABS = [
  { id: "list", label: "Your campaigns" },
  { id: "new", label: "Create new" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** The brand's campaigns and the new campaign form, as two tabs. */
export function CampaignTabs() {
  const [tab, setTab] = useState<TabId>("list");
  // undefined until the brand picks a card: the newest one is open.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const buttons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  function onKeyDown(event: KeyboardEvent) {
    let next: TabId;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      next = tab === "list" ? "new" : "list";
    } else if (event.key === "Home") {
      next = "list";
    } else if (event.key === "End") {
      next = "new";
    } else {
      return;
    }
    event.preventDefault();
    setTab(next);
    buttons.current[next]?.focus();
  }

  // Both panels stay mounted so a half-filled form survives a tab switch.
  return (
    <>
      <div
        aria-label="Campaigns"
        className="border-line mt-6 flex border-b"
        onKeyDown={onKeyDown}
        role="tablist"
      >
        {TABS.map((item) => (
          <button
            aria-controls={`campaign-panel-${item.id}`}
            aria-selected={tab === item.id}
            className={`-mb-px min-h-11 flex-1 border-b-2 px-4 text-sm font-semibold sm:flex-none ${tab === item.id ? "border-primary text-primary" : "text-ink-soft hover:text-ink border-transparent"}`}
            id={`campaign-tab-${item.id}`}
            key={item.id}
            onClick={() => setTab(item.id)}
            ref={(element) => {
              buttons.current[item.id] = element;
            }}
            role="tab"
            tabIndex={tab === item.id ? 0 : -1}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        aria-labelledby="campaign-tab-list"
        className="mt-6"
        hidden={tab !== "list"}
        id="campaign-panel-list"
        role="tabpanel"
      >
        <CampaignList
          createdId={createdId}
          onCreateNew={() => setTab("new")}
          onToggle={(id) => {
            setOpenId(id);
            setCreatedId(null);
          }}
          openId={openId}
        />
      </div>
      <div
        aria-labelledby="campaign-tab-new"
        className="mt-6"
        hidden={tab !== "new"}
        id="campaign-panel-new"
        role="tabpanel"
      >
        <CampaignForm
          onCreated={(id) => {
            setCreatedId(id);
            setOpenId(id);
            setTab("list");
          }}
        />
      </div>
    </>
  );
}
