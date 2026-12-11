// Meal dates are stored at UTC midnight and the existing attendance rule uses
// the meal start time in UTC. Keep the response and enforcement in sync.
export function attendanceCutoff(meal) {
  const date = new Date(meal.date);
  const [hours, minutes] = meal.startTime.split(':').map(Number);
  date.setUTCHours(hours, minutes, 0, 0);
  return date;
}
