import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, Check, CheckCheck, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStore } from "@/lib/store";
import type { AppNotification } from "@/lib/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/notifications")({
  head: () => ({ meta: [{ title: "Notifications — Command Hub" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    addNotification,
    reloadNotifications,
    currentUser,
  } = useStore();
  useEffect(() => {
    void reloadNotifications();
  }, [reloadNotifications]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<AppNotification["type"]>("security");
  const [severity, setSeverity] = useState<AppNotification["severity"]>("info");

  const canCreate =
    currentUser && (currentUser.role === "super_admin" || currentUser.role === "platform_admin");
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="System events, security notices, and operational updates."
        actions={
          <div className="flex gap-2">
            {unreadCount > 0 && (
              <Button variant="outline" onClick={() => void markAllNotificationsRead()}>
                <CheckCheck className="size-4 mr-1" /> Mark all read
              </Button>
            )}
            {canCreate ? (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-foreground text-background hover:bg-glow">
                    <Plus className="size-4 mr-1" />
                    New notice
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-surface border-border">
                  <DialogHeader>
                    <DialogTitle>Create a notification</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Title</Label>
                      <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="mt-2 bg-background/40"
                      />
                    </div>
                    <div>
                      <Label>Message</Label>
                      <Textarea
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="mt-2 bg-background/40"
                        rows={3}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Type</Label>
                        <Select
                          value={type}
                          onValueChange={(v) => setType(v as AppNotification["type"])}
                        >
                          <SelectTrigger className="mt-2 bg-background/40">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="service_down">Service down</SelectItem>
                            <SelectItem value="maintenance">Maintenance</SelectItem>
                            <SelectItem value="access_change">Access change</SelectItem>
                            <SelectItem value="service_added">Service added</SelectItem>
                            <SelectItem value="billing">Billing</SelectItem>
                            <SelectItem value="security">Security</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Severity</Label>
                        <Select
                          value={severity}
                          onValueChange={(v) => setSeverity(v as AppNotification["severity"])}
                        >
                          <SelectTrigger className="mt-2 bg-background/40">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="info">Info</SelectItem>
                            <SelectItem value="warning">Warning</SelectItem>
                            <SelectItem value="critical">Critical</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={() => {
                        if (!title || !message) return toast.error("Title and message required.");
                        void addNotification({ title, message, type, severity }).then((ok) => {
                          if (!ok) return;
                          toast.success("Notification published.");
                          setTitle("");
                          setMessage("");
                          setOpen(false);
                        });
                      }}
                      className="bg-foreground text-background hover:bg-glow"
                    >
                      Publish
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            ) : null}
          </div>
        }
      />

      {notifications.length === 0 ? (
        <Card className="bg-surface/60 border-border p-12 text-center">
          <Bell className="size-6 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">No notifications.</p>
        </Card>
      ) : (
        <Card className="bg-surface/60 border-border divide-y divide-border">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={cn(
                "w-full text-left p-4 flex items-start gap-4 transition-colors",
                !n.isRead && "bg-glow/[0.02]",
              )}
            >
              <span
                className={cn(
                  "size-2 rounded-full mt-2 shrink-0",
                  n.severity === "critical"
                    ? "bg-alert shadow-[0_0_6px_oklch(0.68_0.22_15)]"
                    : n.severity === "warning"
                      ? "bg-warning"
                      : "bg-glow",
                )}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-foreground">{n.title}</p>
                  <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">{n.message}</p>
                <span className="inline-block mt-2 text-[10px] font-mono uppercase tracking-widest text-glow">
                  {n.type.replace("_", " ")} · {n.severity}
                </span>
              </div>
              {!n.isRead && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-glow shrink-0"
                  onClick={() => void markNotificationRead(n.id)}
                  aria-label={`Mark ${n.title} as read`}
                >
                  <Check className="size-4 mr-1" /> Mark read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
