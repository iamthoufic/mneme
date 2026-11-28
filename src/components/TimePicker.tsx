import { settings, useStore } from "../lib/store";

/** "07:30" -> "7:30 AM" or "07:30" depending on the user's clock setting. */
export function formatTime(hhmm: string, format: "12" | "24") {
  const [h, m] = hhmm.split(":").map(Number);
  if (format === "24") return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * Time stored as 24-hour "HH:MM"; shown in the user's chosen clock.
 * Hours and minutes are separate selects so it works the same on every browser and phone.
 */
export function TimePicker({ value, onChange, label = "Time" }: { value: string; onChange: (v: string) => void; label?: string }) {
  const { timeFormat } = useStore(settings);
  const [h, m] = value.split(":").map(Number);
  const pm = h >= 12;
  const set = (hour: number, minute: number) => onChange(`${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5);
  if (!minutes.includes(m)) minutes.push(m), minutes.sort((a, b) => a - b);

  return (
    <div className="timepick" role="group" aria-label={label}>
      <select
        className="tp-sel"
        aria-label="Hour"
        value={timeFormat === "12" ? h % 12 || 12 : h}
        onChange={(e) => {
          const v = Number(e.target.value);
          set(timeFormat === "12" ? (v % 12) + (pm ? 12 : 0) : v, m);
        }}
      >
        {(timeFormat === "12" ? Array.from({ length: 12 }, (_, i) => i + 1) : Array.from({ length: 24 }, (_, i) => i)).map((x) => (
          <option key={x} value={x}>
            {timeFormat === "12" ? x : String(x).padStart(2, "0")}
          </option>
        ))}
      </select>
      <span className="tp-colon">:</span>
      <select className="tp-sel" aria-label="Minute" value={m} onChange={(e) => set(h, Number(e.target.value))}>
        {minutes.map((x) => (
          <option key={x} value={x}>
            {String(x).padStart(2, "0")}
          </option>
        ))}
      </select>
      {timeFormat === "12" && (
        <div className="seg tp-ampm" aria-label="AM or PM">
          <button type="button" className={!pm ? "on" : ""} onClick={() => pm && set(h - 12, m)}>
            AM
          </button>
          <button type="button" className={pm ? "on" : ""} onClick={() => !pm && set(h + 12, m)}>
            PM
          </button>
        </div>
      )}
    </div>
  );
}
