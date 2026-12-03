// Plain time-left text for a deadline, counted in Dhaka time.

const HOUR = 60 * 60 * 1000;
const DHAKA_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" });

/** Days between two instants' Dhaka calendar dates. */
function dhakaDays(from: number, to: number) {
  const day = (time: number) => Date.parse(DHAKA_DAY.format(time));
  return Math.round((day(to) - day(from)) / (24 * HOUR));
}

/** "2 days left", "18 hours left", "Due today" or "Time is up"; null without a deadline. */
export function dueText(deadline: number | null, now = Date.now()) {
  if (deadline === null) {
    return null;
  }

  const left = deadline - now;

  if (left <= 0) {
    return "Time is up";
  }

  const days = dhakaDays(now, deadline);

  if (days >= 2) {
    return `${days} days left`;
  }

  const hours = Math.floor(left / HOUR);

  if (hours >= 1) {
    return hours === 1 ? "1 hour left" : `${hours} hours left`;
  }
  return "Due today";
}
