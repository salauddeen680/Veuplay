export function showToast({ title, description, variant }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("veuplay-toast", { detail: { title, description, variant } })
  );
}
