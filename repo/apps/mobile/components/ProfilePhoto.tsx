import { useAction } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { api } from "@jora/backend/convex/_generated/api";
import { PROFILE_IMAGE_MAX_BYTES, PROOF_CONTENT_TYPES } from "@jora/backend/convex/lib/config";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

const MAX_MB = PROFILE_IMAGE_MAX_BYTES / (1024 * 1024);

/** Up to two initials from a name. */
function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/** The creator's photo, with a square-crop picker to change it. Same upload steps as the website. */
export function ProfilePhoto({ profileId, name }: { profileId: string; name: string }) {
  const createUpload = useAction(api.creatorPhoto.createUpload);
  const confirm = useAction(api.creatorPhoto.confirm);
  const getUrls = useAction(api.creatorPhoto.getUrls);

  const [url, setUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getUrls({ profileIds: [profileId] })
      .then((result) => live && setUrl(result[0]?.url ?? null))
      .catch(() => live && setUrl(null));
    return () => {
      live = false;
    };
  }, [getUrls, profileId, version]);

  async function change() {
    setError(null);
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      // Lower quality keeps the crop under the size limit.
      quality: 0.4,
    });
    if (picked.canceled) return;

    const asset = picked.assets[0];
    const contentType = asset.mimeType ?? "";
    if (!(PROOF_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      setError("Upload a JPG, PNG or WebP image.");
      return;
    }

    setBusy(true);
    try {
      const blob = await (await fetch(asset.uri)).blob();
      if (blob.size > PROFILE_IMAGE_MAX_BYTES) {
        setError(`Your photo must be ${MAX_MB} MB or smaller.`);
        return;
      }
      const { key, uploadUrl } = await createUpload({ contentType, sizeBytes: blob.size });
      const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType, "If-None-Match": "*" },
        body: blob,
      });
      if (!response.ok) {
        throw new Error(`Upload failed with status ${response.status}`);
      }
      await confirm({ key });
      setVersion((current) => current + 1);
    } catch (caught) {
      console.error(caught);
      setError("Could not upload your photo. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const showImage = url !== null && url !== failedUrl;

  return (
    <View style={styles.wrap}>
      <Text style={styles.h3}>Profile photo</Text>
      <View style={styles.row}>
        {showImage ? (
          <Image
            source={{ uri: url }}
            style={styles.avatar}
            onError={() => setFailedUrl(url)}
            accessibilityLabel="Your profile photo"
          />
        ) : (
          <View style={[styles.avatar, styles.initials]}>
            <Text style={styles.initialsText}>{initialsOf(name)}</Text>
          </View>
        )}
        <Pressable
          style={[styles.button, busy && styles.disabled]}
          onPress={change}
          disabled={busy}
          accessibilityRole="button"
        >
          {busy ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <Text style={styles.buttonText}>{showImage ? "Change photo" : "Upload photo"}</Text>
          )}
        </Pressable>
      </View>
      <Text style={styles.hint}>
        Shown on your public page once you are approved. JPG, PNG or WebP, up to {MAX_MB} MB.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  h3: { ...type.h3, color: colors.ink },
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primarySoft },
  initials: { alignItems: "center", justifyContent: "center" },
  initialsText: { fontSize: 32, fontWeight: "700", fontFamily: fonts.title, color: colors.primary },
  button: {
    minHeight: spacing.tap,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.inkSoft,
    backgroundColor: colors.card,
  },
  buttonText: { ...type.button, color: colors.ink },
  hint: { ...type.label, color: colors.inkSoft },
  error: { ...type.label, color: "#B3261E" },
  disabled: { opacity: 0.6 },
});
