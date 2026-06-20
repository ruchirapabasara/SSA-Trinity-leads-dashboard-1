/** Shows a reminder date with colour based on due/overdue. Pure display. */
export function reminderState(
  date: string | null,
): "none" | "overdue" | "today" | "upcoming" {
  if (!date) return "none";
  const today = new Date().toISOString().slice(0, 10);
  if (date < today) return "overdue";
  if (date === today) return "today";
  return "upcoming";
}

export default function ReminderBadge({ date }: { date: string | null }) {
  const state = reminderState(date);
  if (state === "none") return <span className="text-gray-300">—</span>;

  const styles: Record<string, string> = {
    overdue: "bg-red-100 text-red-700",
    today: "bg-amber-100 text-amber-800",
    upcoming: "bg-gray-100 text-gray-600",
  };
  const label =
    state === "overdue" ? "Overdue" : state === "today" ? "Today" : "";

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${styles[state]}`}
    >
      {date}
      {label && <span className="font-medium">· {label}</span>}
    </span>
  );
}
