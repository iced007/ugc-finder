import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SkeletonList } from "@/components/ui/States";

/** Shown while the creator home loads: the shell at once, still rows for the content (motion-02.md M.6). */
export default function CreatorLoading() {
  return (
    <DashboardShell role="creator">
      <div aria-hidden="true" className="bg-line/60 h-7 w-48 rounded-full" />
      <div className="mt-6">
        <SkeletonList rows={3} />
      </div>
    </DashboardShell>
  );
}
