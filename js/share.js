export function pageUrl() {
  const url = new URL(location.href);
  url.hash = "";
  url.searchParams.delete("debug");
  return url.toString();
}

export async function shareLink({ title, text, url, files }) {
  const payload = { title, text, url };
  if (files && navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ ...payload, files });
      return "shared";
    } catch (error) {
      if (error && error.name === "AbortError") return "aborted";
    }
  }
  if (navigator.share) {
    try {
      await navigator.share(payload);
      return "shared";
    } catch (error) {
      if (error && error.name === "AbortError") return "aborted";
    }
  }
  const facebook = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const popup = window.open(facebook, "_blank", "noopener,noreferrer,width=640,height=680");
  if (popup) return "facebook";
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}
