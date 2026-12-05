import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { SendAnnouncementForm } from "@/features/notifications/components/announcement-form";
import { notificationService } from "@/modules/notifications";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatDateIN } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  let auth;
  try {
    auth = await requireAuth("notifications:read");
  } catch {
    redirect("/login");
  }

  const { items } = await notificationService.list(auth, 1, 50);
  const canSend = hasPermission(auth.role, "notifications:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/announcements"
      title="Announcements & Reminders"
      subtitle="Deduplicated notices across In-App, Email, and WhatsApp with delivery tracking."
    >
      {canSend && (
        <Panel title="Send Announcement">
          <SendAnnouncementForm />
        </Panel>
      )}

      <Panel title="Delivery History" description={`${items.length} notice(s).`}>
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No announcements sent yet.</p>
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <div key={n.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{n.title}</h3>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] uppercase text-slate-700">
                      {n.channel}
                    </span>
                    <StatusBadge variant={n.status === "sent" ? "vacant" : "maintenance"}>
                      {n.status}
                    </StatusBadge>
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                <p className="mt-2 text-[11px] text-slate-400">{formatDateIN(n.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </DashboardShell>
  );
}
