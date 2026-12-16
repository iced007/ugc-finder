import { useAuth } from "@clerk/expo";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, type } from "@/lib/theme";

const BAR = 52;

type Props = {
  title: string;
  /** The line under the large title, such as the greeting on Home. */
  subtitle?: string;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
};

/** True when Liquid Glass can be drawn: iOS 26 or later and Reduce Transparency off. */
function useGlass() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceTransparencyEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduce);
    return () => sub.remove();
  }, []);
  return isLiquidGlassAvailable() && !reduce;
}

/** Glass where iOS draws it, solid card white otherwise (brand.md: glass on bars and menus only). */
function Glass({ style, children }: { style: ViewStyle; children?: ReactNode }) {
  const glass = useGlass();
  if (glass) {
    return (
      <GlassView glassEffectStyle="regular" isInteractive style={style}>
        {children}
      </GlassView>
    );
  }
  return <View style={[style, styles.solid]}>{children}</View>;
}

/**
 * A tab screen as on the Home board: the large title scrolls away and hands over to a
 * small title in the bar; the ⋯ button opens a pull-down menu that springs out of it.
 */
export function LargeTitleScreen({ title, subtitle, children, refreshing, onRefresh }: Props) {
  const insets = useSafeAreaInsets();
  const [scrollY] = useState(() => new Animated.Value(0));
  const [menuOpen, setMenuOpen] = useState(false);

  const smallTitle = scrollY.interpolate({ inputRange: [24, 44], outputRange: [0, 1], extrapolate: "clamp" });
  const largeTitle = scrollY.interpolate({ inputRange: [0, 30], outputRange: [1, 0], extrapolate: "clamp" });

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        // The large title starts under the bar row, where the ⋯ button sits (as on the board).
        // The bottom clears the floating tab bar.
        contentContainerStyle={[styles.content, { paddingTop: insets.top + BAR, paddingBottom: insets.bottom + 80 }]}
        contentInsetAdjustmentBehavior="never"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        refreshControl={
          onRefresh ? (
            <RefreshControl onRefresh={onRefresh} refreshing={refreshing ?? false} tintColor={colors.primary} />
          ) : undefined
        }
        scrollEventThrottle={16}
      >
        <Animated.View style={[styles.titleBlock, { opacity: largeTitle }]}>
          {/* Capped at 52pt, as on the Home largest-text board, so words do not break. */}
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={styles.title}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </Animated.View>
        {children}
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={[styles.bar, { height: insets.top + BAR, paddingTop: insets.top }]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.barGround, { opacity: smallTitle }]} />
        <View style={styles.barSide} />
        <Animated.Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={[styles.smallTitle, { opacity: smallTitle }]}
        >
          {title}
        </Animated.Text>
        <Pressable
          accessibilityLabel="More"
          accessibilityRole="button"
          accessibilityState={{ expanded: menuOpen }}
          onPress={() => setMenuOpen((open) => !open)}
          style={({ pressed }) => [styles.barSide, pressed && styles.pressed]}
        >
          <Glass style={styles.moreButton}>
            <MoreIcon />
          </Glass>
        </Pressable>
      </View>

      <MoreMenu onClose={() => setMenuOpen(false)} open={menuOpen} top={insets.top + BAR - 4} />
    </View>
  );
}

function MoreIcon() {
  return (
    <View style={styles.moreRing}>
      <View style={styles.moreDot} />
      <View style={styles.moreDot} />
      <View style={styles.moreDot} />
    </View>
  );
}

function MoreMenu({ open, onClose, top }: { open: boolean; onClose: () => void; top: number }) {
  const router = useRouter();
  const { signOut } = useAuth();
  const [shown] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(open);
  // Mount as soon as it opens; it unmounts after the closing fade below.
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const animation = open
      ? Animated.spring(shown, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 7 })
      : Animated.timing(shown, { toValue: 0, duration: 160, useNativeDriver: true });
    animation.start(({ finished }) => {
      if (finished && !open) setMounted(false);
    });
    return () => animation.stop();
  }, [open, shown]);

  if (!mounted) return null;

  const items: { label: string; danger?: boolean; onPress: () => void }[] = [
    { label: "Payouts", onPress: () => router.push("/payout") },
    { label: "Edit profile", onPress: () => router.push("/profile") },
    { label: "Sign out", danger: true, onPress: () => void signOut() },
  ];
  const scale = shown.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });

  return (
    <>
      <Pressable accessibilityLabel="Close menu" onPress={onClose} style={StyleSheet.absoluteFill} />
      <Animated.View
        accessibilityRole="menu"
        style={[styles.menuWrap, { top, opacity: shown, transform: [{ scale }] }]}
      >
        <Glass style={styles.menu}>
          {items.map((item, index) => (
            <Pressable
              accessibilityRole="menuitem"
              key={item.label}
              onPress={() => {
                onClose();
                item.onPress();
              }}
              style={({ pressed }) => [
                styles.menuItem,
                index < items.length - 1 && styles.menuLine,
                pressed && styles.menuPressed,
              ]}
            >
              <Text style={[styles.menuText, item.danger && styles.menuDanger]}>{item.label}</Text>
            </Pressable>
          ))}
        </Glass>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 20 },
  titleBlock: { paddingHorizontal: 4, paddingTop: 4, gap: 4 },
  title: { ...type.h1, color: colors.ink },
  subtitle: { fontSize: 15, lineHeight: 20, fontFamily: fonts.regular, color: colors.inkSoft },
  bar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  barGround: {
    backgroundColor: "rgba(250,248,245,0.94)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  barSide: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  smallTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  moreButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  solid: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  moreRing: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2.5,
  },
  moreDot: { width: 2.6, height: 2.6, borderRadius: 1.3, backgroundColor: colors.primary },
  menuWrap: { position: "absolute", right: 12, width: 240, transformOrigin: "top right" },
  menu: { borderRadius: 22, overflow: "hidden" },
  menuItem: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16 },
  menuLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(27,26,51,0.12)" },
  menuPressed: { backgroundColor: "rgba(27,26,51,0.06)" },
  menuText: { ...type.body, color: colors.ink },
  menuDanger: { color: colors.danger },
});
