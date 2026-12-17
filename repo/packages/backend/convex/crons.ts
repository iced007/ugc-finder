import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";
import {
  DELIVERY_CLEANUP_INTERVAL_MINUTES,
  REMINDER_CRON_MINUTES,
  SAMPLE_CLEANUP_INTERVAL_MINUTES,
} from "./lib/config";

const crons = cronJobs();

crons.interval(
  "remove stale pending samples",
  { minutes: SAMPLE_CLEANUP_INTERVAL_MINUTES },
  internal.samples.removeStalePending,
  {},
);

crons.interval(
  "remove stale pending deliveries",
  { minutes: DELIVERY_CLEANUP_INTERVAL_MINUTES },
  internal.deliveries.removeStalePending,
  {},
);

crons.interval(
  "send decision reminders",
  { minutes: REMINDER_CRON_MINUTES },
  internal.notifications.sendReminders,
  {},
);

export default crons;
