const profileKey = "colaclub-profile-v1";
function readProfile() {
  try {
    return JSON.parse(localStorage.getItem(profileKey) ?? "{}") ?? {};
  }
  catch {
    return {};
  }
}
const profile = readProfile();
export function gameRecord(id) {
  return profile[id] ??= { launches: 0, wins: 0, best: 0 };
}
export function saveProfile() {
  try {
    localStorage.setItem(profileKey, JSON.stringify(profile));
  }
  catch {
    // Keep progress in memory when the browser restricts storage.
  }
}
