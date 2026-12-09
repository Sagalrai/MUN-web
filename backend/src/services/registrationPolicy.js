export const isConferenceRegistrationOpen = (conference, now = new Date()) => {
  if (!conference || !['upcoming', 'active'].includes(conference.status) || !conference.registrationOpen) return false;
  const deadline = conference.registrationDeadline?.toISOString?.().slice(0, 10);
  return !deadline || now.toISOString().slice(0, 10) <= deadline;
};
