import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from "react-native-svg";

import { RIVER_SCENE_SVG } from "@/assets/art/riverScene";
import { JoraLogo } from "@/components/JoraLogo";
import { colors, fonts } from "@/lib/theme";

// The intro plays once per install (canvas note "Welcome: when it plays").
const SEEN_KEY = "jora.welcomeSeen";
const LOGO_HEIGHT = 26;
const LOGO_WIDTH = (LOGO_HEIGHT * 3504) / 1520;
/** Text size at which the scene hides and the text scrolls (Welcome largest-text board). */
const LARGE_TEXT = 1.6;

const settle = Easing.bezier(0.25, 1, 0.5, 1);

function useIntroValues() {
  const [values] = useState(() => ({
    cover: new Animated.Value(1),
    logo: new Animated.Value(0),
    dot: new Animated.Value(1),
    scene: new Animated.Value(0),
    head: new Animated.Value(0),
    lead: new Animated.Value(0),
    cta: new Animated.Value(0),
  }));
  return values;
}

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const large = fontScale >= LARGE_TEXT;
  const v = useIntroValues();
  const [playing, setPlaying] = useState<Animated.CompositeAnimation | null>(null);

  // Night screen: light status bar while Welcome is in front.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  useEffect(() => {
    let cancelled = false;
    const finalFrame = () => {
      v.cover.setValue(0);
      v.logo.setValue(1);
      v.dot.setValue(1);
      v.scene.setValue(1);
      v.head.setValue(1);
      v.lead.setValue(1);
      v.cta.setValue(1);
    };

    void Promise.all([
      SecureStore.getItemAsync(SEEN_KEY).catch(() => null),
      AccessibilityInfo.isReduceMotionEnabled(),
    ]).then(([seen, reduce]) => {
      if (cancelled) return;
      if (seen !== null || reduce) {
        finalFrame();
        return;
      }
      void SecureStore.setItemAsync(SEEN_KEY, "1").catch(() => undefined);
      const rise = (value: Animated.Value, delay: number) =>
        Animated.timing(value, { toValue: 1, duration: 600, delay, easing: settle, useNativeDriver: true });
      const blinkOnce = Animated.sequence([
        Animated.timing(v.dot, { toValue: 0.15, duration: 120, useNativeDriver: false }),
        Animated.timing(v.dot, { toValue: 1, duration: 120, useNativeDriver: false }),
        Animated.timing(v.dot, { toValue: 0.15, duration: 120, useNativeDriver: false }),
        Animated.timing(v.dot, { toValue: 1, duration: 240, useNativeDriver: false }),
      ]);
      const intro = Animated.parallel([
        // The launch screen is canvas; it fades to night first.
        Animated.timing(v.cover, { toValue: 0, duration: 350, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(v.logo, {
          toValue: 1,
          duration: 1600,
          easing: Easing.bezier(0.65, 0, 0.35, 1),
          useNativeDriver: true,
        }),
        Animated.sequence([Animated.delay(150), blinkOnce, blinkOnce]),
        Animated.timing(v.scene, { toValue: 1, duration: 700, delay: 1400, easing: settle, useNativeDriver: true }),
        rise(v.head, 2000),
        rise(v.lead, 2100),
        rise(v.cta, 2200),
      ]);
      setPlaying(intro);
      intro.start(() => setPlaying(null));
    });

    return () => {
      cancelled = true;
    };
  }, [v]);

  /** A tap anywhere skips to the final frame. */
  function skip() {
    playing?.stop();
    setPlaying(null);
    v.cover.setValue(0);
    v.logo.setValue(1);
    v.dot.setValue(1);
    v.scene.setValue(1);
    v.head.setValue(1);
    v.lead.setValue(1);
    v.cta.setValue(1);
  }

  // The logo starts large in the middle of the screen, holds, then glides to the top left.
  const logoTop = insets.top + 17;
  const logoX = v.logo.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [width / 2 - (24 + LOGO_WIDTH / 2), width / 2 - (24 + LOGO_WIDTH / 2), 0],
  });
  const logoY = v.logo.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [height / 2 - (logoTop + 22), height / 2 - (logoTop + 22), 0],
  });
  const logoScale = v.logo.interpolate({ inputRange: [0, 0.45, 1], outputRange: [3.2, 3.2, 1] });
  const up = (value: Animated.Value, from: number) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
  });

  // The scene keeps the board's 390 × 465 shape at any phone width.
  const sceneTop = Math.max(0, insets.top - 22);
  const sceneHeight = (width * 465) / 390;

  const words = (
    <>
      <Animated.Text accessibilityRole="header" maxFontSizeMultiplier={1.6} style={[styles.headline, up(v.head, 16)]}>
        Better connections. <Text style={styles.accent}>Better content.</Text>
      </Animated.Text>
      <Animated.Text style={[styles.lead, up(v.lead, 16)]}>
        Bangladeshi brands hire creators to post. Your money waits until the post is live.
      </Animated.Text>
    </>
  );
  const buttons = (
    <Animated.View style={[styles.buttons, up(v.cta, 16)]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/sign-up")}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
      >
        <Text style={styles.primaryText}>Get started →</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/sign-in")}
        style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
      >
        <Text style={styles.secondaryText}>I have an account</Text>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={styles.screen}>
      {large ? null : (
        <>
          <Animated.View
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={[styles.scene, { top: sceneTop, height: sceneHeight }, up(v.scene, 12)]}
          >
            <SvgXml height={sceneHeight} width={width} xml={RIVER_SCENE_SVG} />
          </Animated.View>
          {/* The scene fades into night under the headline. */}
          <View pointerEvents="none" style={[styles.fade, { top: sceneTop + sceneHeight - 47 }]}>
            <Svg height={38} width={width}>
              <Defs>
                <LinearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0" stopColor={colors.night} stopOpacity={0} />
                  <Stop offset="1" stopColor={colors.night} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect fill="url(#fade)" height={38} width={width} />
            </Svg>
            <View style={styles.fadeSolid} />
          </View>
        </>
      )}

      <View style={[styles.logoRow, { marginTop: logoTop }]}>
        <Animated.View style={{ transform: [{ translateX: logoX }, { translateY: logoY }, { scale: logoScale }] }}>
          <JoraLogo dotOpacity={v.dot} height={LOGO_HEIGHT} />
        </Animated.View>
      </View>

      {large ? (
        <>
          <ScrollView contentContainerStyle={styles.largeWords}>{words}</ScrollView>
          <View style={[styles.pinned, { paddingBottom: insets.bottom + 16 }]}>{buttons}</View>
        </>
      ) : (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
          {words}
          {buttons}
        </View>
      )}

      {/* Canvas launch screen fading to night. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cover, { opacity: v.cover }]} />
      {playing ? (
        <Pressable accessibilityLabel="Skip the intro" onPress={skip} style={StyleSheet.absoluteFill} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night, overflow: "hidden" },
  cover: { backgroundColor: colors.canvas },
  scene: { position: "absolute", left: 0, right: 0 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
  fadeSolid: { flex: 1, backgroundColor: colors.night },
  logoRow: { height: 44, justifyContent: "center", paddingHorizontal: 24 },
  bottom: { marginTop: "auto", paddingHorizontal: 24, gap: 14 },
  largeWords: { paddingHorizontal: 24, paddingTop: 24, gap: 14 },
  pinned: { paddingHorizontal: 24, paddingTop: 12 },
  headline: {
    fontSize: 36,
    lineHeight: 38,
    fontWeight: "800",
    fontFamily: fonts.titleHeavy,
    letterSpacing: -1.08,
    color: colors.canvas,
  },
  accent: { color: colors.pinkLight },
  lead: { fontSize: 17, lineHeight: 26, fontFamily: fonts.regular, color: "rgba(250,248,245,0.85)" },
  buttons: { gap: 10, marginTop: 10 },
  primary: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    backgroundColor: colors.marigold,
  },
  primaryText: { fontSize: 17, lineHeight: 22, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  secondary: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: "rgba(250,248,245,0.6)",
  },
  secondaryText: { fontSize: 17, lineHeight: 22, fontWeight: "600", fontFamily: fonts.semibold, color: colors.canvas },
  pressed: { transform: [{ scale: 0.97 }] },
});
