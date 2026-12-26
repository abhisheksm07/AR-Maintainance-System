import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radii, shadow, spacing, type } from '../theme';
import { formatSavedAt, machineStatusLabel } from '../format';

export function Screen({
  children,
  scroll = true,
  refreshing = false,
  onRefresh,
  style,
  contentContainerStyle,
  testID
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const content = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        ) : undefined
      }
      testID={testID}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, contentContainerStyle]} testID={testID}>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, style]} edges={['top', 'left', 'right']}>
      {content}
    </SafeAreaView>
  );
}

export function BackButton({
  onPress,
  label = 'Back',
  testID
}: {
  onPress: () => void;
  label?: string;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      hitSlop={8}
      style={styles.backButton}
    >
      <Text style={styles.backButtonText}>{'\u2190 ' + label}</Text>
    </Pressable>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  right
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.pageHeader}>
      <View style={styles.pageHeaderCopy}>
        {eyebrow ? <Text style={type.label}>{eyebrow.toUpperCase()}</Text> : null}
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.pageHeaderRight}>{right}</View> : null}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
  testID
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null, style]}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View style={[styles.card, style]} accessibilityLabel={accessibilityLabel} testID={testID}>
      {children}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  testID,
  accessibilityLabel
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled }}
      testID={testID}
      style={({ pressed }) => [
        styles.btn,
        styles.btnPrimary,
        pressed && !isDisabled ? styles.btnPrimaryPressed : null,
        isDisabled ? styles.btnDisabled : null,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.white} />
      ) : (
        <Text style={styles.btnPrimaryText}>{title}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  testID,
  accessibilityLabel
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled }}
      testID={testID}
      style={({ pressed }) => [
        styles.btn,
        styles.btnSecondary,
        pressed && !isDisabled ? styles.btnSecondaryPressed : null,
        isDisabled ? styles.btnDisabled : null,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.ink} />
      ) : (
        <Text style={styles.btnSecondaryText}>{title}</Text>
      )}
    </Pressable>
  );
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry,
  keyboardType,
  autoCapitalize = 'none',
  autoCorrect = false,
  multiline = false,
  editable = true,
  testID,
  returnKeyType,
  onSubmitEditing,
  rightAccessory
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  multiline?: boolean;
  editable?: boolean;
  testID?: string;
  returnKeyType?: 'done' | 'next' | 'go' | 'search';
  onSubmitEditing?: () => void;
  rightAccessory?: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputRow, multiline ? styles.inputRowMultiline : null, error ? styles.inputRowError : null]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          multiline={multiline}
          editable={editable}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={label}
          testID={testID}
          style={[styles.input, multiline ? styles.inputMultiline : null, !editable ? styles.inputDisabled : null]}
        />
        {rightAccessory ? <View style={styles.inputAccessory}>{rightAccessory}</View> : null}
      </View>
      {error ? (
        <Text style={styles.fieldError} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const STATUS_STYLES: Record<string, { bg: string; fg: string; dot: string; label: string }> = {
  OPERATIONAL: { bg: colors.greenSoft, fg: colors.green, dot: colors.green, label: machineStatusLabel('OPERATIONAL') },
  WARNING: { bg: colors.amberSoft, fg: colors.amber, dot: colors.amber, label: machineStatusLabel('WARNING') },
  CRITICAL: { bg: colors.redSoft, fg: colors.red, dot: colors.red, label: machineStatusLabel('CRITICAL') },
  MAINTENANCE: { bg: colors.blueSoft, fg: colors.blue, dot: colors.blue, label: machineStatusLabel('MAINTENANCE') },
  IN_PROGRESS: { bg: colors.blueSoft, fg: colors.blue, dot: colors.blue, label: machineStatusLabel('IN_PROGRESS') },
  COMPLETED: { bg: colors.greenSoft, fg: colors.green, dot: colors.green, label: machineStatusLabel('COMPLETED') },
  ABORTED: { bg: colors.surfaceMuted, fg: colors.inkSoft, dot: colors.muted, label: machineStatusLabel('ABORTED') }
};

export function StatusBadge({ status, label }: { status?: string; label?: string }) {
  const key = String(status || '').toUpperCase();
  const meta = STATUS_STYLES[key] || {
    bg: colors.surfaceMuted,
    fg: colors.inkSoft,
    dot: colors.muted,
    label: machineStatusLabel(key)
  };
  return (
    <View
      style={[styles.badge, { backgroundColor: meta.bg }]}
      accessibilityLabel={`Status: ${label || meta.label}`}
    >
      <View style={[styles.badgeDot, { backgroundColor: meta.dot }]} />
      <Text style={[styles.badgeText, { color: meta.fg }]}>{label || meta.label}</Text>
    </View>
  );
}

export function MetricTile({
  label,
  value,
  unit,
  limit,
  breach = false,
  testID
}: {
  label: string;
  value: string | number;
  unit?: string;
  limit?: string;
  breach?: boolean;
  testID?: string;
}) {
  return (
    <View style={[styles.metric, breach ? styles.metricBreach : null]} testID={testID}>
      <Text style={[styles.metricLabel, breach ? styles.metricLabelBreach : null]}>{label}</Text>
      <View style={styles.metricValueRow}>
        <Text style={[styles.metricValue, breach ? styles.metricValueBreach : null]}>{value}</Text>
        {unit ? <Text style={styles.metricUnit}>{unit}</Text> : null}
      </View>
      {limit ? <Text style={[styles.metricLimit, breach ? styles.metricLabelBreach : null]}>{limit}</Text> : null}
    </View>
  );
}

export function ProgressBar({
  value,
  max = 1,
  color = colors.accent
}: {
  value: number;
  max?: number;
  color?: string;
}) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  return (
    <View
      style={styles.progressTrack}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: Math.round(safeMax * 100), now: Math.round(value * 100) }}
    >
      <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

export interface SegmentOption<T extends string = string> {
  label: string;
  value: T;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange
}: {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.segment, selected ? styles.segmentSelected : null]}
          >
            <Text style={[styles.segmentText, selected ? styles.segmentTextSelected : null]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <View style={styles.empty}>
      {icon ? <View style={styles.emptyIcon}>{icon}</View> : null}
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Text style={styles.emptyText}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <PrimaryButton title={actionLabel} onPress={onAction} style={styles.emptyAction} />
      ) : null}
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
  retryLabel = 'Retry'
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <View style={styles.errorBanner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.errorBannerText}>{message}</Text>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          style={styles.errorRetry}
        >
          <Text style={styles.errorRetryText}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator size="small" color={colors.accent} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function StaleDataBanner({ savedAt }: { savedAt?: string | null }) {
  return (
    <View style={styles.staleBanner} accessibilityLiveRegion="polite" testID="stale-data-banner">
      <Text style={styles.staleText}>Offline - saved at {formatSavedAt(savedAt)}</Text>
      <Text style={styles.staleSub}>Showing cached read-only data. Actions are disabled until you reconnect.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas
  },
  flex: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl + spacing.xl
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingRight: spacing.md,
    marginBottom: spacing.xs
  },
  backButtonText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.accentInk
  },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.lg
  },
  pageHeaderCopy: {
    flex: 1,
    gap: 4
  },
  pageHeaderRight: {
    alignItems: 'flex-end'
  },
  pageTitle: {
    ...type.display
  },
  pageSubtitle: {
    ...type.bodySoft,
    color: colors.muted
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: spacing.lg,
    ...shadow
  },
  cardPressed: {
    opacity: 0.9
  },
  btn: {
    minHeight: 48,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm
  },
  btnPrimary: {
    backgroundColor: colors.accent
  },
  btnPrimaryPressed: {
    backgroundColor: colors.accentPressed
  },
  btnPrimaryText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.white
  },
  btnSecondary: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.hairline
  },
  btnSecondaryPressed: {
    backgroundColor: colors.surfaceMuted
  },
  btnSecondaryText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink
  },
  btnDisabled: {
    opacity: 0.45
  },
  field: {
    gap: 6
  },
  fieldLabel: {
    ...type.label,
    color: colors.inkSoft
  },
  inputRow: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surfaceRaised,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md
  },
  inputRowMultiline: {
    alignItems: 'flex-start',
    paddingVertical: spacing.sm
  },
  inputRowError: {
    borderColor: colors.red
  },
  input: {
    flex: 1,
    minHeight: 46,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
    paddingVertical: spacing.sm
  },
  inputMultiline: {
    minHeight: 90,
    textAlignVertical: 'top'
  },
  inputDisabled: {
    color: colors.muted
  },
  inputAccessory: {
    marginLeft: spacing.sm
  },
  fieldError: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.red
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4
  },
  badgeText: {
    fontFamily: fonts.semibold,
    fontSize: 12
  },
  metric: {
    flexGrow: 1,
    flexBasis: '47%',
    minWidth: 140,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: spacing.md,
    gap: 4
  },
  metricBreach: {
    borderColor: colors.red,
    backgroundColor: colors.redSoft
  },
  metricLabel: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.muted
  },
  metricLabelBreach: {
    color: colors.red
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4
  },
  metricValue: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.ink
  },
  metricValueBreach: {
    color: colors.red
  },
  metricUnit: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.muted
  },
  metricLimit: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.muted
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    borderRadius: 4
  },
  segmented: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  segment: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  segmentSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink
  },
  segmentText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink
  },
  segmentTextSelected: {
    color: colors.white
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyTitle: {
    ...type.section,
    textAlign: 'center'
  },
  emptyText: {
    ...type.muted,
    textAlign: 'center',
    maxWidth: 320
  },
  emptyAction: {
    marginTop: spacing.sm,
    minWidth: 160
  },
  errorBanner: {
    backgroundColor: colors.redSoft,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.red,
    padding: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  errorBannerText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.red
  },
  errorRetry: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceRaised
  },
  errorRetryText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.red
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl
  },
  loadingText: {
    ...type.muted
  },
  staleBanner: {
    backgroundColor: colors.amberSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: 2
  },
  staleText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.amber
  },
  staleSub: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.inkSoft
  }
});

export type { TextStyle };

