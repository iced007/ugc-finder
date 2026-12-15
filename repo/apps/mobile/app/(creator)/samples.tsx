import { api } from "@jora/backend/convex/_generated/api";
import type { Id } from "@jora/backend/convex/_generated/dataModel";
import {
  MAX_SAMPLES_PER_CREATOR,
  SAMPLE_CONTENT_TYPES,
  SAMPLE_MAX_BYTES,
  SAMPLE_MAX_SECONDS,
} from "@jora/backend/convex/lib/config";
import { useAction, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { getInfoAsync } from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SampleRow, type ChipTone, type RowAction } from "@/components/SampleRow";
import { VideoPlayer } from "@/components/VideoPlayer";
import { colors, radius, spacing, type } from "@/lib/theme";
import { UploadError, uploadFile } from "@/lib/upload";

type Sample = NonNullable<FunctionReturnType<typeof api.samples.listMine>>[number];

type Picked = { uri: string; contentType: string; sizeBytes: number; durationSeconds: number };

type LocalUpload = {
  localId: string;
  file: Picked;
  sampleId: Id<"sampleVideos"> | null;
  uploadUrl: string | null;
  step: "create" | "put" | "confirm";
  percent: number;
  running: boolean;
  error: string | null;
};

type Playback = {
  sampleId: Id<"sampleVideos">;
  url: string | null;
  error: string | null;
  refreshed: boolean;
};

const MAX_MEGABYTES = SAMPLE_MAX_BYTES / (1024 * 1024);

// The creator's words, as on the website's sample list.
const REVIEW_CHIPS: Record<Sample["reviewStatus"], { label: string; tone: ChipTone }> = {
  pending: { label: "In review", tone: "attention" },
  approved: { label: "Approved", tone: "done" },
  declined: { label: "Declined", tone: "stopped" },
};

const EXTENSION_TYPES: Record<string, string> = { mov: "video/quicktime", mp4: "video/mp4" };

function messageFor(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ConvexError) return String(error.data);
  if (error instanceof UploadError) return error.message;
  return fallback;
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Checks type, size and length before any upload URL is asked for. */
async function checkAsset(asset: ImagePicker.ImagePickerAsset): Promise<Picked> {
  const extension = asset.uri.split(".").pop()?.toLowerCase() ?? "";
  const contentType = asset.mimeType ?? EXTENSION_TYPES[extension] ?? "";
  if (!(SAMPLE_CONTENT_TYPES as readonly string[]).includes(contentType)) {
    throw new Error("Choose an MP4 or MOV video.");
  }

  let sizeBytes = asset.fileSize ?? 0;
  if (!sizeBytes) {
    const info = await getInfoAsync(asset.uri);
    sizeBytes = info.exists ? info.size : 0;
  }
  if (sizeBytes <= 0) throw new Error("This file is empty. Choose another video.");
  if (sizeBytes > SAMPLE_MAX_BYTES) {
    throw new Error(`The video must be ${MAX_MEGABYTES} MB or smaller. Compress it and try again.`);
  }

  // The picker gives milliseconds.
  const durationSeconds = (asset.duration ?? 0) / 1000;
  if (!(durationSeconds > 0)) {
    throw new Error("We could not read this video. Try saving it as an MP4 and choose it again.");
  }
  if (durationSeconds > SAMPLE_MAX_SECONDS) {
    throw new Error(`The video must be ${SAMPLE_MAX_SECONDS} seconds or shorter. Trim it and try again.`);
  }

  return { uri: asset.uri, contentType, sizeBytes, durationSeconds };
}

export default function Samples() {
  const samples = useQuery(api.samples.listMine);
  const createUploadUrl = useAction(api.sampleActions.createUploadUrl);
  const confirmUpload = useAction(api.sampleActions.confirmUpload);
  const deleteSample = useAction(api.sampleActions.deleteSample);
  const getPlaybackUrl = useAction(api.sampleActions.getPlaybackUrl);

  const [uploads, setUploads] = useState<LocalUpload[]>([]);
  const [picking, setPicking] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [playback, setPlayback] = useState<Playback | null>(null);
  const cancels = useRef(new Map<string, () => void>());

  useEffect(() => {
    const running = cancels.current;
    return () => running.forEach((cancel) => cancel());
  }, []);

  const patch = useCallback((localId: string, change: Partial<LocalUpload>) => {
    setUploads((list) => list.map((u) => (u.localId === localId ? { ...u, ...change } : u)));
  }, []);

  const drop = useCallback((localId: string) => {
    setUploads((list) => list.filter((u) => u.localId !== localId));
  }, []);

  async function run(start: LocalUpload) {
    const { localId, file } = start;
    let { sampleId, uploadUrl, step } = start;
    patch(localId, { running: true, error: null });

    try {
      if (step === "create" || sampleId === null || uploadUrl === null) {
        const created = await createUploadUrl({
          contentType: file.contentType,
          sizeBytes: file.sizeBytes,
          durationSeconds: file.durationSeconds,
        });
        sampleId = created.sampleId;
        uploadUrl = created.uploadUrl;
        step = "put";
        patch(localId, { sampleId, uploadUrl, step, percent: 0 });
      }

      if (step === "put") {
        const upload = uploadFile(file.uri, file.contentType, uploadUrl, (percent) =>
          patch(localId, { percent }),
        );
        cancels.current.set(localId, upload.cancel);
        try {
          await upload.done;
        } catch (caught) {
          if (caught instanceof UploadError && caught.reason === "rejected") {
            // The link expired: drop the unfinished row so Retry starts again.
            const stale = sampleId;
            sampleId = null;
            uploadUrl = null;
            step = "create";
            patch(localId, { sampleId, uploadUrl, step, percent: 0 });
            await deleteSample({ sampleId: stale }).catch((e) => console.error(e));
          }
          throw caught;
        } finally {
          cancels.current.delete(localId);
        }
        step = "confirm";
        patch(localId, { step, percent: 100 });
      }

      await confirmUpload({ sampleId });
      drop(localId);
    } catch (caught) {
      if (caught instanceof UploadError && caught.reason === "cancelled") return;
      console.error(caught);
      patch(localId, {
        running: false,
        error:
          caught instanceof UploadError && caught.reason === "rejected"
            ? "The upload link expired. Tap Retry to start again."
            : messageFor(caught, "The upload stopped. Check your connection and tap Retry."),
      });
    }
  }

  async function discard(upload: LocalUpload) {
    cancels.current.get(upload.localId)?.();
    drop(upload.localId);
    if (upload.sampleId) {
      await deleteSample({ sampleId: upload.sampleId }).catch((e) => console.error(e));
    }
  }

  async function pick(source: "library" | "camera") {
    setPickError(null);
    setPicking(true);
    try {
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["videos"],
        videoMaxDuration: SAMPLE_MAX_SECONDS,
        allowsEditing: false,
        // H.264 where the original is HEVC, so the website can play it too.
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      };
      let result: ImagePicker.ImagePickerResult;
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setPickError("JORA needs the camera to record. Turn it on in Settings, then try again.");
          return;
        }
        result = await ImagePicker.launchCameraAsync(options);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(options);
      }
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;

      const file = await checkAsset(asset);
      const upload: LocalUpload = {
        localId: `${Date.now()}-${Math.random()}`,
        file,
        sampleId: null,
        uploadUrl: null,
        step: "create",
        percent: 0,
        running: true,
        error: null,
      };
      setUploads((list) => [upload, ...list]);
      void run(upload);
    } catch (caught) {
      console.error(caught);
      setPickError(caught instanceof Error && !(caught instanceof ConvexError) ? caught.message : messageFor(caught));
    } finally {
      setPicking(false);
    }
  }

  function chooseSource() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Add a sample video",
        message: `MP4 or MOV, up to ${SAMPLE_MAX_SECONDS} seconds and ${MAX_MEGABYTES} MB.`,
        options: ["Choose from library", "Record video", "Cancel"],
        cancelButtonIndex: 2,
      },
      (index) => {
        if (index === 0) void pick("library");
        if (index === 1) void pick("camera");
      },
    );
  }

  function confirmDelete(sample: Sample) {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Delete this sample?",
        message: "It is removed from your profile and the website.",
        options: ["Delete sample", "Cancel"],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index === 0) void remove(sample._id);
      },
    );
  }

  async function remove(sampleId: Id<"sampleVideos">) {
    setRowErrors((errors) => {
      const next = { ...errors };
      delete next[sampleId];
      return next;
    });
    setDeleting((set) => new Set(set).add(sampleId));
    try {
      await deleteSample({ sampleId });
    } catch (caught) {
      console.error(caught);
      setRowErrors((errors) => ({
        ...errors,
        [sampleId]: messageFor(caught, "We could not delete this sample. Please try again."),
      }));
    } finally {
      setDeleting((set) => {
        const next = new Set(set);
        next.delete(sampleId);
        return next;
      });
    }
  }

  async function loadUrl(sampleId: Id<"sampleVideos">, refreshed = false) {
    setPlayback({ sampleId, url: null, error: null, refreshed });
    try {
      const { url } = await getPlaybackUrl({ sampleId });
      setPlayback((current) => (current?.sampleId === sampleId ? { ...current, url } : current));
    } catch (caught) {
      console.error(caught);
      setPlayback((current) =>
        current?.sampleId === sampleId
          ? { ...current, error: messageFor(caught, "This video could not load. Please try again.") }
          : current,
      );
    }
  }

  if (samples === undefined) {
    return (
      <SafeAreaView edges={["top", "left", "right"]} style={[styles.screen, styles.padded]}>
        <Text accessibilityRole="header" style={styles.title}>
          Samples
        </Text>
        <ActivityIndicator accessibilityLabel="Loading samples" color={colors.primary} style={styles.loading} />
      </SafeAreaView>
    );
  }

  if (samples === null) {
    return (
      <SafeAreaView edges={["top", "left", "right"]} style={[styles.screen, styles.padded]}>
        <Text accessibilityRole="header" style={styles.title}>
          Samples
        </Text>
        <Text style={styles.lead}>Please sign in as a creator to manage samples.</Text>
      </SafeAreaView>
    );
  }

  const localIds = new Set(uploads.map((u) => u.sampleId).filter(Boolean));
  const saved = samples.filter((s) => !localIds.has(s._id));
  const total = saved.length + uploads.length;
  const atLimit = total >= MAX_SAMPLES_PER_CREATOR;

  type Item = { kind: "upload"; upload: LocalUpload } | { kind: "sample"; sample: Sample };
  const items: Item[] = [
    ...uploads.map((upload) => ({ kind: "upload" as const, upload })),
    ...saved.map((sample) => ({ kind: "sample" as const, sample })),
  ];

  function renderItem({ item }: { item: Item }) {
    if (item.kind === "upload") {
      const u = item.upload;
      const actions: RowAction[] = u.running
        ? [{ label: "Cancel", onPress: () => void discard(u), disabled: u.step !== "put" }]
        : [
            { label: "Retry", onPress: () => void run(u) },
            { label: "Remove", onPress: () => void discard(u), destructive: true },
          ];
      return (
        <SampleRow
          actions={actions}
          chip={null}
          error={u.error}
          meta={
            u.running
              ? u.step === "confirm"
                ? "Checking the upload…"
                : `Uploading… ${u.percent}%. Keep the app open.`
              : `${Math.round(u.file.durationSeconds)} s · not uploaded`
          }
          progress={u.running || u.percent > 0 ? u.percent : null}
          title="New sample"
        />
      );
    }

    const s = item.sample;
    const ready = s.status === "ready";
    const busy = deleting.has(s._id);
    return (
      <SampleRow
        actions={[
          {
            label: busy ? "Deleting…" : "Delete",
            onPress: () => confirmDelete(s),
            disabled: busy,
            destructive: true,
          },
        ]}
        chip={ready ? REVIEW_CHIPS[s.reviewStatus] : { label: "Processing…", tone: "neutral" }}
        error={rowErrors[s._id] ?? null}
        meta={`${formatDate(s.createdAt)} · ${Math.round(s.durationSeconds)} s`}
        onPlay={ready ? () => void loadUrl(s._id) : undefined}
        progress={null}
        title={s.title ?? "Sample video"}
      />
    );
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.list}
        data={items}
        keyExtractor={(item) => (item.kind === "upload" ? item.upload.localId : item.sample._id)}
        ListEmptyComponent={<Text style={styles.empty}>No samples yet.</Text>}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              Samples
            </Text>
            <Text style={styles.lead}>
              {total} of {MAX_SAMPLES_PER_CREATOR} samples. Brands only see the ones we approve.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: atLimit || picking }}
              disabled={atLimit || picking}
              onPress={chooseSource}
              style={({ pressed }) => [
                styles.cta,
                (atLimit || picking) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.ctaText}>{picking ? "Opening…" : "Add sample"}</Text>
            </Pressable>
            {atLimit ? (
              <Text style={styles.note}>
                You can have up to {MAX_SAMPLES_PER_CREATOR} samples. Delete one to add another.
              </Text>
            ) : null}
            {pickError ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {pickError}
              </Text>
            ) : null}
          </View>
        }
        renderItem={renderItem}
      />
      {playback ? (
        <VideoPlayer
          error={playback.error}
          onClose={() => setPlayback(null)}
          onExpired={() => void loadUrl(playback.sampleId, true)}
          refreshed={playback.refreshed}
          url={playback.url}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  padded: { padding: spacing.gutter, gap: 12 },
  list: { padding: spacing.gutter, gap: 12 },
  header: { gap: 12, marginBottom: 4 },
  title: { ...type.h1, color: colors.ink },
  lead: { ...type.body, color: colors.inkSoft },
  loading: { marginTop: 24 },
  cta: {
    minHeight: spacing.cta,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  ctaText: { ...type.button, color: colors.card },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  note: { ...type.label, color: colors.inkSoft },
  error: { ...type.label, color: "#B3261E" },
  empty: {
    ...type.label,
    color: colors.inkSoft,
    textAlign: "center",
    padding: 32,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
  },
});
