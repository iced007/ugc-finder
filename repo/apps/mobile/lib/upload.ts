import {
  createUploadTask,
  FileSystemUploadType,
} from "expo-file-system/legacy";

/** Why a PUT failed: the network, or a URL that R2 no longer accepts. */
export type UploadFailure = "network" | "rejected" | "cancelled";

export class UploadError extends Error {
  constructor(readonly reason: UploadFailure) {
    super(
      reason === "rejected"
        ? "The upload link has expired."
        : reason === "cancelled"
          ? "The upload was cancelled."
          : "The upload stopped. Check your connection and try again.",
    );
  }
}

export type Upload = {
  /** Resolves once R2 has the file; rejects with an UploadError. */
  done: Promise<void>;
  cancel: () => void;
};

/**
 * PUTs a local file to a signed R2 URL, with the same headers as the web
 * uploader. The URL is signed with If-None-Match: *, so it cannot overwrite a
 * file; a 412 means the file is already there and counts as uploaded (B.11).
 */
export function uploadFile(
  fileUri: string,
  contentType: string,
  uploadUrl: string,
  onProgress: (percent: number) => void,
): Upload {
  let cancelled = false;
  const task = createUploadTask(
    uploadUrl,
    fileUri,
    {
      httpMethod: "PUT",
      uploadType: FileSystemUploadType.BINARY_CONTENT,
      headers: { "Content-Type": contentType, "If-None-Match": "*" },
    },
    ({ totalBytesSent, totalBytesExpectedToSend }) => {
      if (totalBytesExpectedToSend > 0) {
        onProgress(
          Math.min(100, Math.round((totalBytesSent / totalBytesExpectedToSend) * 100)),
        );
      }
    },
  );

  const done = (async () => {
    let status: number;
    try {
      const result = await task.uploadAsync();
      if (!result) throw new UploadError("cancelled");
      status = result.status;
    } catch (caught) {
      if (caught instanceof UploadError) throw caught;
      throw new UploadError(cancelled ? "cancelled" : "network");
    }
    if ((status >= 200 && status < 300) || status === 412) return;
    throw new UploadError(status === 400 || status === 403 ? "rejected" : "network");
  })();

  return {
    done,
    cancel: () => {
      cancelled = true;
      void task.cancelAsync();
    },
  };
}
