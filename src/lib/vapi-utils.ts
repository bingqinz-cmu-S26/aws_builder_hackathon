export async function ensureMicrophonePermission() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
}

export function getVapiErrorMessage(error: unknown) {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Microphone permission was denied. Allow microphone access for localhost, refresh, then click Talk again.";
  }

  if (error instanceof Error && error.message) return `Vapi error: ${error.message}`;
  if (typeof error === "string" && error) return `Vapi error: ${error}`;

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const detail = record.error || record.message || record.reason || record.stage;
    if (typeof detail === "string") return `Vapi error: ${detail}`;
  }

  return "Vapi could not start. Check microphone permission, assistant id, and public key settings.";
}
