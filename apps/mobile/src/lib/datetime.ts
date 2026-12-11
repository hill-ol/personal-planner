import type { TimeValue } from '@/components/TimePicker';

/**
 * Entries are treated as timezone-less wall clock and anchored to UTC. The
 * calendar hands back a plain "YYYY-MM-DD" with no zone, and the server keys
 * days in UTC too (see toDayKey in the habit resolvers), so interpreting the
 * picked date locally would push a date chosen in UTC+10 onto the previous
 * UTC day.
 */
export function toIsoDate(dateString: string | null): string {
    if (!dateString) {
        const now = new Date();
        return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString();
    }
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day)).toISOString();
}

/** 12-hour picker value to 24-hour, where 12 AM is 0 and 12 PM is 12. */
function to24Hour({ hour, minute, period }: TimeValue): [number, number] {
    const base = hour % 12;
    return [period === 'PM' ? base + 12 : base, minute];
}

/**
 * CreateItemInput.time is a DateTime, not a bare clock value, so the chosen
 * time of day is anchored to the item's own start date.
 */
export function combineDateAndTime(isoDate: string, time: TimeValue): string {
    const [hours, minutes] = to24Hour(time);
    const combined = new Date(isoDate);
    combined.setUTCHours(hours, minutes, 0, 0);
    return combined.toISOString();
}
