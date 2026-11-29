// Same padded block Calendar uses for a tour (src/lib/calendar.js) — a
// conflict here is defined as "these two would actually overlap on the
// calendar", not just an exact same-minute match.
const EVENT_DURATION_MINUTES = 120;
const BUFFER_MINUTES = 90;

function parseDMY(dateStr) {
  const [d, m, y] = (dateStr || "").split("/").map(Number);
  if (!d || !m || !y) return null;
  return { d, m, y };
}

function getBlock(tour) {
  const dmy = parseDMY(tour.date);
  if (!dmy) return null;
  const [hh, mm] = (tour.time || "09:00").split(":").map(Number);
  const start = new Date(dmy.y, dmy.m - 1, dmy.d, hh || 0, mm || 0);
  const end = new Date(start.getTime() + EVENT_DURATION_MINUTES * 60000);
  return {
    start: new Date(start.getTime() - BUFFER_MINUTES * 60000),
    end: new Date(end.getTime() + BUFFER_MINUTES * 60000),
  };
}

// Returns the other tours (excluding excludeId, e.g. the one being edited)
// whose padded block overlaps the candidate's. Tours missing a date/time
// never conflict with anything.
export function findConflictingTours(tours, candidate, excludeId = null) {
  const block = getBlock(candidate);
  if (!block) return [];
  return tours.filter((t) => {
    if (excludeId != null && t.id === excludeId) return false;
    const other = getBlock(t);
    if (!other) return false;
    return block.start < other.end && other.start < block.end;
  });
}
