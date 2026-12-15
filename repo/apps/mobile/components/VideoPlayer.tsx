import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, spacing, type } from "@/lib/theme";

type Props = {
  /** Null while the signed URL loads. */
  url: string | null;
  error: string | null;
  /** True once the URL has been fetched again after a failure. */
  refreshed: boolean;
  /** Called when playback fails and the URL has not been refreshed yet. */
  onExpired: () => void;
  onClose: () => void;
};

/** Full-screen player for a signed sample URL. No download or share control. */
export function VideoPlayer({ url, error, refreshed, onExpired, onClose }: Props) {
  const player = useVideoPlayer(null, (p) => {
    p.loop = false;
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });

  useEffect(() => {
    if (url) {
      player
        .replaceAsync({ uri: url })
        .then(() => player.play())
        .catch((e: unknown) => console.error(e));
    }
  }, [player, url]);

  useEffect(() => {
    // The signed URL may have expired: the parent fetches a new one, once.
    if (status === "error" && !refreshed) onExpired();
  }, [status, refreshed, onExpired]);

  const failed = error !== null || (status === "error" && refreshed && url !== null);

  return (
    <Modal animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen" visible>
      <SafeAreaView style={styles.screen}>
        <Pressable
          accessibilityLabel="Close video"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.close}
        >
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
        <View style={styles.stage}>
          {failed ? (
            <Text style={styles.message}>{error ?? "This video could not play. Please try again."}</Text>
          ) : (
            <>
              <VideoView
                allowsPictureInPicture={false}
                contentFit="contain"
                nativeControls
                player={player}
                style={styles.video}
              />
              {url === null || status === "loading" ? (
                <ActivityIndicator accessibilityLabel="Loading video" color="#FFFFFF" style={styles.spinner} />
              ) : null}
            </>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  close: {
    alignSelf: "flex-end",
    minHeight: spacing.tap,
    minWidth: spacing.tap,
    justifyContent: "center",
    paddingHorizontal: spacing.gutter,
  },
  closeText: { ...type.button, color: "#FFFFFF" },
  stage: { flex: 1, justifyContent: "center" },
  video: { flex: 1 },
  spinner: { position: "absolute", alignSelf: "center" },
  message: { ...type.body, color: colors.card, textAlign: "center", padding: spacing.gutter },
});
