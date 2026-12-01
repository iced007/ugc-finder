import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusChip } from "@/components/ui/StatusChip";

type ProfileStatusCardProps = {
  role: "creator" | "brand";
  status: "incomplete" | "pending_review" | "complete";
};

export function ProfileStatusCard({ role, status }: ProfileStatusCardProps) {
  const ready = status !== "incomplete";
  const href = `/${role}/profile`;
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">
            {ready ? "Profile ready" : "Complete your profile"}
          </h2>
          <StatusChip tone={ready ? "done" : "neutral"}>
            {ready ? "Saved" : "Not finished"}
          </StatusChip>
        </div>
        <p className="text-ink-soft mt-1 text-sm">
          {ready
            ? "Your details are saved. You can update them any time."
            : role === "creator"
              ? "Add your bio, categories, price and social accounts so brands can find you."
              : "Add your business name, Facebook page and category to get started."}
        </p>
      </div>
      <Button href={href} variant={ready ? "secondary" : "primary"}>
        {ready ? "Edit profile" : "Complete profile"}
      </Button>
    </Card>
  );
}
