"use client";

import { useState } from "react";

import { CampaignList } from "@/components/brand/CampaignForm";

/** The brand's campaigns, with one card's applicants open at a time. */
export function CampaignTabs({ createdId }: { createdId: string | null }) {
  // undefined until the brand picks a card: a just-created one is open.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);

  return (
    <div className="mt-7">
      <CampaignList
        createdId={createdId}
        onToggle={setOpenId}
        openId={openId === undefined ? createdId : openId}
      />
    </div>
  );
}
