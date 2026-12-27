const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

export async function planTrip(payload) {
  let response;
  try {
    response = await fetch(`${API_BASE}/api/plan/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Could not reach the routing service. Is the backend running?");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (data.detail) throw new Error(data.detail);
    const messages = Object.entries(data).flatMap(([field, errs]) =>
      (Array.isArray(errs) ? errs : [errs]).map((e) => `${field}: ${e}`)
    );
    throw new Error(messages.join(" ") || `Request failed (${response.status}).`);
  }
  return data;
}
