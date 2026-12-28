import * as tus from "tus-js-client";

const PIECE = 6 * 1024 * 1024; // the size Supabase resumable uploads require

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: Record<string, unknown>) {
    super(message);
  }
}

export async function api<T>(url: string, method: "POST" | "DELETE", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("No internet connection. Check your network and try again.", 0, {});
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? "Something went wrong. Try again.", response.status, data);
  return data as T;
}

type Pass = { done?: true; endpoint: string; token: string; bucket: string; path: string; mime: string };

const backOnline = () =>
  navigator.onLine ? Promise.resolve() : new Promise<void>((r) => window.addEventListener("online", () => r(), { once: true }));

/**
 * Sends one file straight to private storage in 6 MB pieces. If the connection
 * drops, it waits and carries on from the last piece that arrived.
 */
export async function uploadFile(draftId: string, fileId: string, file: File, onProgress: (sent: number) => void) {
  let resumeAt: string | null = null;

  for (let attempt = 1; ; attempt++) {
    try {
      await backOnline();
      const pass = await api<Pass>(`/api/submissions/${draftId}/sign`, "POST", { fileId });
      if (pass.done) return onProgress(file.size);

      await new Promise<void>((resolve, reject) => {
        const upload = new tus.Upload(file, {
          endpoint: pass.endpoint,
          uploadUrl: resumeAt,
          headers: { "x-signature": pass.token },
          chunkSize: PIECE,
          retryDelays: [0, 1000, 3000, 5000, 10000],
          // Retry dropped connections and busy servers; a refusal won't change by asking again
          onShouldRetry: (error) => {
            const status = error.originalResponse?.getStatus() ?? 0;
            return status === 0 || status >= 500 || status === 423 || status === 429;
          },
          uploadDataDuringCreation: true,
          storeFingerprintForResuming: false,
          metadata: { bucketName: pass.bucket, objectName: pass.path, contentType: pass.mime, cacheControl: "3600" },
          onProgress: (sent) => onProgress(sent),
          onSuccess: () => resolve(),
          onError: (error) => {
            resumeAt = upload.url;
            reject(error);
          },
        });
        upload.start();
      });
      return onProgress(file.size);
    } catch (error) {
      const status = error instanceof tus.DetailedError ? error.originalResponse?.getStatus() : undefined;
      // Already stored by an earlier try. The server checks it before accepting the submission.
      if (status === 409 && error instanceof tus.DetailedError && /exist/i.test(error.originalResponse?.getBody() ?? "")) {
        return onProgress(file.size);
      }
      if (status === 404 || status === 410) resumeAt = null;
      const permanent = error instanceof ApiError && error.status >= 400 && error.status < 500;
      if (permanent || status === 413 || status === 415 || attempt >= 4) throw error;
    }
  }
}
