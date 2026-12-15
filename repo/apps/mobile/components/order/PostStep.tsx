import { api } from "@jora/backend/convex/_generated/api";
import type { Id } from "@jora/backend/convex/_generated/dataModel";
import { MAX_PROOF_IMAGES, PROOF_CONTENT_TYPES, PROOF_MAX_BYTES } from "@jora/backend/convex/lib/config";
import type { Platform } from "@jora/backend/convex/lib/validation";
import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { getInfoAsync } from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, Text, TextInput, View } from "react-native";

import { formatDateTime, type OrderStatus } from "@/lib/orderText";
import { colors, radius } from "@/lib/theme";
import { UploadError, uploadFile } from "@/lib/upload";
import { postLinkSchema } from "@/lib/validation/postLink";

import { stepStyles as styles } from "./ShippingStep";

type Props = { orderId: Id<"orders">; status: OrderStatus };

type Shot = { uri: string; contentType: string; sizeBytes: number; key: string | null };

const PLATFORM_LABELS: Record<Platform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
};
const MAX_MEGABYTES = PROOF_MAX_BYTES / (1024 * 1024);

function Screenshot({ orderId, index }: { orderId: Id<"orders">; index: number }) {
  const getProofUrl = useAction(api.posts.getProofUrl);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getProofUrl({ orderId, kind: "proof", index })
      .then(({ url: signed }) => live && setUrl(signed))
      .catch((e: unknown) => console.error(e));
    return () => {
      live = false;
    };
  }, [getProofUrl, orderId, index]);

  return url ? (
    <Image accessibilityLabel={`Screenshot ${index + 1}`} source={{ uri: url }} style={thumb} />
  ) : (
    <View style={[thumb, { alignItems: "center", justifyContent: "center" }]}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

const thumb = { width: 88, height: 156, borderRadius: radius.control, backgroundColor: colors.sand };

/** After the draft is approved: the post link and proof screenshots, then the post as sent. */
export function PostStep({ orderId, status }: Props) {
  const data = useQuery(api.posts.getForOrder, { orderId });
  const createProofUploadUrl = useAction(api.posts.createProofUploadUrl);
  const submitPost = useAction(api.posts.submitPost);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [postUrl, setPostUrl] = useState("");
  const [shots, setShots] = useState<Shot[]>([]);
  const [fieldErrors, setFieldErrors] = useState<{ platform?: string; postUrl?: string; shots?: string }>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (data === undefined) {
    return (
      <View style={styles.card}>
        <ActivityIndicator accessibilityLabel="Loading post" color={colors.primary} />
      </View>
    );
  }

  const post = data?.post ?? null;
  const platforms = data?.creatorPlatforms ?? [];
  const chosen = platform ?? (platforms.length === 1 ? platforms[0] : null);

  async function pickShots() {
    setFieldErrors((e) => ({ ...e, shots: undefined }));
    const room = MAX_PROOF_IMAGES - shots.length;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: room > 1,
      selectionLimit: room,
      // Re-encodes to JPEG, which also turns HEIC screenshots into an allowed type.
      quality: 0.8,
    });
    if (result.canceled) return;

    const picked: Shot[] = [];
    for (const asset of result.assets.slice(0, room)) {
      const contentType = asset.mimeType ?? "image/jpeg";
      let sizeBytes = asset.fileSize ?? 0;
      if (!sizeBytes) {
        const info = await getInfoAsync(asset.uri);
        sizeBytes = info.exists ? info.size : 0;
      }
      if (!(PROOF_CONTENT_TYPES as readonly string[]).includes(contentType)) {
        setFieldErrors((e) => ({ ...e, shots: "Upload a JPG, PNG or WebP image." }));
        continue;
      }
      if (sizeBytes > PROOF_MAX_BYTES) {
        setFieldErrors((e) => ({ ...e, shots: `Each screenshot must be ${MAX_MEGABYTES} MB or smaller.` }));
        continue;
      }
      picked.push({ uri: asset.uri, contentType, sizeBytes, key: null });
    }
    setShots((list) => [...list, ...picked].slice(0, MAX_PROOF_IMAGES));
  }

  async function submit() {
    setError(null);
    const parsed = postLinkSchema.safeParse({ platform: chosen ?? undefined, postUrl });
    const errors: typeof fieldErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as "platform" | "postUrl";
        errors[field] ??= issue.message;
      }
    }
    if (shots.length === 0) errors.shots = `Add 1 to ${MAX_PROOF_IMAGES} screenshots.`;
    setFieldErrors(errors);
    if (!parsed.success || errors.shots) return;

    try {
      const keys: string[] = [];
      const done = [...shots];
      for (let i = 0; i < done.length; i++) {
        const shot = done[i];
        if (shot.key === null) {
          setBusy(`Uploading screenshot ${i + 1} of ${done.length}…`);
          if (!(shot.sizeBytes > 0)) throw new Error("A screenshot could not be read. Remove it and add it again.");
          const { key, uploadUrl } = await createProofUploadUrl({
            orderId,
            kind: "proof",
            contentType: shot.contentType,
            sizeBytes: shot.sizeBytes,
          });
          await uploadFile(shot.uri, shot.contentType, uploadUrl, () => {}).done;
          done[i] = { ...shot, key };
          // Kept, so a retry does not upload this one again.
          setShots([...done]);
        }
        keys.push(done[i].key as string);
      }
      setBusy("Sending…");
      await submitPost({ orderId, platform: parsed.data.platform, postUrl: parsed.data.postUrl, proofKeys: keys });
    } catch (caught) {
      console.error(caught);
      setError(
        caught instanceof ConvexError
          ? String(caught.data)
          : caught instanceof UploadError || caught instanceof Error
            ? caught.message
            : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  if (post) {
    return (
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          Your post
        </Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Platform</Text>
          <Text style={styles.rowValue}>{PLATFORM_LABELS[post.platform as Platform] ?? post.platform}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Posted</Text>
          <Text style={styles.rowValue}>{formatDateTime(post.postedAt)}</Text>
        </View>
        {post.liveUntil !== undefined ? (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Keep it live until</Text>
            <Text style={styles.rowValue}>{formatDateTime(post.liveUntil)}</Text>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(post.postUrl)}
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
        >
          <Text numberOfLines={1} style={styles.secondaryText}>
            Open post
          </Text>
        </Pressable>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {Array.from({ length: post.proofCount }, (_, index) => (
            <Screenshot index={index} key={index} orderId={orderId} />
          ))}
        </View>
        {status === "posted" || status === "live_period" || status === "completed" ? (
          <>
            <Text style={styles.meta}>Insights screenshots and post reports are handled on jora.bd for now.</Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => void Linking.openURL(`https://jora.bd/creator/orders/${orderId}`)}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>Open jora.bd</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    );
  }

  if (status !== "draft_approved") return null;

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Add your post link
      </Text>
      <Text style={styles.meta}>Post the approved draft on your page, then send the link and 1 to {MAX_PROOF_IMAGES} screenshots.</Text>

      <Text style={styles.strong}>Platform</Text>
      {platforms.length === 0 ? (
        <Text style={styles.error}>Add a social account to your profile first.</Text>
      ) : (
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {platforms.map((p) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen === p }}
              key={p}
              onPress={() => setPlatform(p)}
              style={({ pressed }) => [
                styles.secondary,
                chosen === p && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryText}>{PLATFORM_LABELS[p]}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {fieldErrors.platform ? <Text style={styles.error}>{fieldErrors.platform}</Text> : null}

      <Text nativeID="postUrlLabel" style={styles.strong}>
        Post link
      </Text>
      <TextInput
        accessibilityLabelledBy="postUrlLabel"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        onChangeText={(text) => {
          setPostUrl(text);
          setFieldErrors((e) => ({ ...e, postUrl: undefined }));
        }}
        placeholder="https://"
        placeholderTextColor={colors.muted}
        style={[styles.input, fieldErrors.postUrl ? styles.inputError : null]}
        textContentType="URL"
        value={postUrl}
      />
      {fieldErrors.postUrl ? <Text style={styles.error}>{fieldErrors.postUrl}</Text> : null}

      <Text style={styles.strong}>Screenshots</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {shots.map((shot, index) => (
          <Pressable
            accessibilityHint="Removes this screenshot"
            accessibilityLabel={`Screenshot ${index + 1}`}
            accessibilityRole="button"
            disabled={busy !== null}
            key={shot.uri}
            onPress={() => setShots((list) => list.filter((s) => s.uri !== shot.uri))}
          >
            <Image source={{ uri: shot.uri }} style={thumb} />
            <Text style={[styles.meta, { textAlign: "center" }]}>Remove</Text>
          </Pressable>
        ))}
      </View>
      {shots.length < MAX_PROOF_IMAGES ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy !== null }}
          disabled={busy !== null}
          onPress={() => void pickShots()}
          style={({ pressed }) => [styles.secondary, busy !== null && styles.disabled, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryText}>Add screenshots</Text>
        </Pressable>
      ) : null}
      {fieldErrors.shots ? <Text style={styles.error}>{fieldErrors.shots}</Text> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy !== null }}
        disabled={busy !== null}
        onPress={() => void submit()}
        style={({ pressed }) => [styles.primary, busy !== null && styles.disabled, pressed && styles.pressed]}
      >
        <Text style={styles.primaryText}>{busy ?? "Send post link"}</Text>
      </Pressable>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
