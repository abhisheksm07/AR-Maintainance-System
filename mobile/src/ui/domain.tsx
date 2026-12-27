import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { colors, fonts, radii, spacing, type } from '../theme';
import type { GuideSeverity, ProcedureStep, TroubleshootGuide } from '../api';
import {
  Card,
  PrimaryButton,
  SecondaryButton,
  StatusBadge
} from './base';

function severityColors(severity?: string): { bg: string; fg: string } {
  switch (String(severity || '').toUpperCase()) {
    case 'CRITICAL':
      return { bg: colors.redSoft, fg: colors.red };
    case 'WARNING':
      return { bg: colors.amberSoft, fg: colors.amber };
    case 'ADVISORY':
      return { bg: colors.blueSoft, fg: colors.blue };
    default:
      return { bg: colors.surfaceMuted, fg: colors.inkSoft };
  }
}

export function SeverityPill({
  severity,
  label
}: {
  severity?: GuideSeverity | string;
  label?: string;
}) {
  const palette = severityColors(severity);
  const text = label || String(severity || 'INFO').toUpperCase();
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]} accessibilityLabel={`Severity: ${text}`}>
      <Text style={[styles.pillText, { color: palette.fg }]}>{text}</Text>
    </View>
  );
}

export function GuideCard({
  guide,
  showActiveFault = false,
  onPress,
  onOpenAR
}: {
  guide: TroubleshootGuide;
  showActiveFault?: boolean;
  onPress?: () => void;
  onOpenAR?: (guide: TroubleshootGuide) => void;
}) {
  const active = showActiveFault && guide.isActiveFault === true;
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`Guide: ${guide.title}`}
      style={styles.guideCard}
      testID={`guide-card-${guide.guideCode}`}
    >
      <View style={styles.guideTopRow}>
        <SeverityPill severity={guide.severity} />
        {active ? (
          <View style={styles.activePill} accessibilityLabel="Active fault">
            <Text style={styles.activePillText}>Active fault</Text>
          </View>
        ) : null}
        <Text style={styles.guideMeta} numberOfLines={1}>
          {guide.category} · {guide.machineId}
        </Text>
        {onOpenAR ? (
          <Pressable
            onPress={(event) => {
              event?.stopPropagation?.();
              onOpenAR(guide);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Open AR fix guide for ${guide.title}`}
            style={styles.arLaunchPill}
            testID={`guide-ar-${guide.guideCode}`}
          >
            <Text style={styles.arLaunchPillText}>AR</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.guideTitle}>{guide.title}</Text>
      <Text style={styles.guideSummary} numberOfLines={3}>
        {guide.summary}
      </Text>
      <View style={styles.guideFooter}>
        <Text style={styles.guideComponent}>Component: {guide.affectedComponentKey}</Text>
        {guide.estimatedMinutes ? (
          <Text style={styles.guideMinutes}>{guide.estimatedMinutes} min</Text>
        ) : null}
      </View>
      {guide.safetyWarning ? (
        <View style={styles.guideWarning}>
          <Text style={styles.guideWarningLabel}>SAFETY</Text>
          <Text style={styles.guideWarningText} numberOfLines={2}>
            {guide.safetyWarning}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

function SheetSection({ title, items }: { title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <View style={styles.sheetSection}>
      <Text style={styles.sheetSectionTitle}>{title}</Text>
      {items.map((item, index) => (
        <View key={`${title}-${index}`} style={styles.sheetBulletRow}>
          <Text style={styles.sheetBullet}>•</Text>
          <Text style={styles.sheetBulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

export function GuideDetailSheet({
  guide,
  visible,
  onClose,
  onOpenMachine,
  onStartProcedure,
  onOpenAR
}: {
  guide: TroubleshootGuide | null;
  visible: boolean;
  onClose: () => void;
  onOpenMachine?: (machineId: string) => void;
  onStartProcedure?: (procedureCode: string) => void;
  onOpenAR?: (guide: TroubleshootGuide) => void;
}) {
  if (!guide) return null;
  const procedureCode = guide.recommendedProcedureCode;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      <View style={styles.modalBackdrop}>
        <Pressable
          style={styles.modalDismissArea}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close guide details"
        />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderCopy}>
              <View style={styles.sheetBadgeRow}>
                <SeverityPill severity={guide.severity} />
                <Text style={styles.guideMeta}>
                  {guide.category} · {guide.machineId}
                </Text>
              </View>
              <Text style={styles.sheetTitle}>{guide.title}</Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={styles.closeButton}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetScrollContent}>
            {guide.safetyWarning ? (
              <View style={styles.sheetWarning} accessibilityRole="alert">
                <Text style={styles.sheetWarningTitle}>Safety warning</Text>
                <Text style={styles.sheetWarningText}>{guide.safetyWarning}</Text>
              </View>
            ) : null}

            <Text style={styles.sheetSummary}>{guide.summary}</Text>

            <View style={styles.sheetMetaRow}>
              <Text style={styles.sheetMetaItem}>Component: {guide.affectedComponentKey}</Text>
              {guide.estimatedMinutes ? (
                <Text style={styles.sheetMetaItem}>Est. {guide.estimatedMinutes} min</Text>
              ) : null}
            </View>

            <SheetSection title="Likely causes" items={guide.likelyCauses} />
            <SheetSection title="60-second checks" items={guide.quickChecks} />
            <SheetSection title="Immediate fixes" items={guide.immediateFixes} />
            <SheetSection title="Required PPE" items={guide.requiredPpe} />
            <SheetSection title="Required tools" items={guide.requiredTools} />
            <SheetSection title="Symptoms" items={guide.symptoms} />
            {guide.whenToEscalate ? (
              <View style={styles.sheetSection}>
                <Text style={styles.sheetSectionTitle}>When to escalate</Text>
                <Text style={styles.sheetBulletText}>{guide.whenToEscalate}</Text>
              </View>
            ) : null}

            <View style={styles.sheetActions}>
              {onOpenAR ? (
                <PrimaryButton
                  title="Open AR Fix Mode"
                  onPress={() => onOpenAR(guide)}
                  testID="guide-open-ar"
                />
              ) : null}
              {procedureCode && onStartProcedure ? (
                onOpenAR ? (
                  <SecondaryButton
                    title="Open step-by-step procedure"
                    onPress={() => onStartProcedure(procedureCode)}
                    testID="guide-start-procedure"
                  />
                ) : (
                  <PrimaryButton
                    title="Start recommended procedure"
                    onPress={() => onStartProcedure(procedureCode)}
                    testID="guide-start-procedure"
                  />
                )
              ) : null}
              {onOpenMachine ? (
                <SecondaryButton
                  title={`Open ${guide.machineId}`}
                  onPress={() => onOpenMachine(guide.machineId)}
                  testID="guide-open-machine"
                />
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function SafetyGate({
  checked,
  onChange,
  disabled = false,
  error
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  error?: string | null;
}) {
  return (
    <View style={styles.safetyGate}>
      <Pressable
        onPress={disabled ? undefined : () => onChange(!checked)}
        disabled={disabled}
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled }}
        accessibilityLabel="I verify that all safety isolation & LOTO checks are physically completed"
        testID="safety-gate-checkbox"
        style={[styles.safetyRow, checked ? styles.safetyRowChecked : null, disabled ? styles.disabled : null]}
      >
        <View style={[styles.checkbox, checked ? styles.checkboxChecked : null]}>
          {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
        </View>
        <Text style={styles.safetyText}>
          I verify that all safety isolation &amp; LOTO checks are physically completed
        </Text>
      </Pressable>
      {error ? (
        <Text style={styles.safetyError} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function ListBlock({ title, items }: { title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <View style={styles.stepBlock}>
      <Text style={styles.stepBlockTitle}>{title}</Text>
      {items.map((item, index) => (
        <Text key={`${title}-${index}`} style={styles.stepBlockText}>
          • {item}
        </Text>
      ))}
    </View>
  );
}

export function ProcedureStepCard({
  step,
  completed = false
}: {
  step: ProcedureStep;
  completed?: boolean;
}) {
  const critical = step.isSafetyCritical === true;
  return (
    <Card style={[styles.stepCard, critical ? styles.stepCardCritical : null]} testID={`procedure-step-${step.stepNumber}`}>
      <View style={styles.stepHeader}>
        <View style={[styles.stepNumber, completed ? styles.stepNumberDone : null]}>
          <Text style={styles.stepNumberText}>{completed ? '✓' : step.stepNumber}</Text>
        </View>
        <View style={styles.stepHeaderCopy}>
          <Text style={styles.stepTitle}>{step.title}</Text>
          <Text style={styles.stepMeta}>
            Component: {step.associatedComponentKey}
            {critical ? ' · Safety-critical' : ''}
          </Text>
        </View>
      </View>

      <Text style={styles.stepInstructions}>{step.instructions}</Text>
      <ListBlock title="Detailed steps" items={step.detailedSteps} />
      <ListBlock title="Required PPE" items={step.requiredPpe} />
      {step.expectedMeasurement ? (
        <View style={styles.stepBlock}>
          <Text style={styles.stepBlockTitle}>Expected measurement</Text>
          <Text style={styles.stepBlockText}>{step.expectedMeasurement}</Text>
        </View>
      ) : null}
      <ListBlock title="Do" items={step.dos} />
      <ListBlock title="Don't" items={step.donts} />

      <View style={[styles.safetyBox, critical ? styles.safetyBoxCritical : null]}>
        <Text style={styles.safetyBoxTitle}>Safety precautions</Text>
        <Text style={styles.safetyBoxText}>{step.safetyPrecautions}</Text>
      </View>
    </Card>
  );
}

export function Sparkline({
  values,
  width = 260,
  height = 56,
  color = colors.accent
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  const clean = values.filter((value) => typeof value === 'number' && Number.isFinite(value));
  if (clean.length === 0) {
    return (
      <View
        style={[styles.sparkEmpty, { width, height }]}
        accessibilityLabel="No readings yet"
      />
    );
  }
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = max - min || 1;
  const padding = 4;
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;
  const step = clean.length > 1 ? usableWidth / (clean.length - 1) : 0;
  const points = clean
    .map((value, index) => {
      const x = padding + (clean.length > 1 ? step * index : usableWidth / 2);
      const y = padding + usableHeight - ((value - min) / range) * usableHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <View accessibilityLabel={`Trend from ${min} to ${max}`}>
      <Svg width={width} height={height}>
        <Polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

export { StatusBadge };

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill
  },
  pillText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.6
  },
  guideCard: {
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  guideTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  activePill: {
    backgroundColor: colors.red,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  activePillText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.white
  },
  guideMeta: {
    ...type.mono,
    color: colors.muted,
    flexShrink: 1,
    flex: 1
  },
  arLaunchPill: {
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  arLaunchPillText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.white
  },
  guideTitle: {
    ...type.section
  },
  guideSummary: {
    ...type.bodySoft,
    color: colors.muted
  },
  guideFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm
  },
  guideComponent: {
    ...type.mono,
    flexShrink: 1
  },
  guideMinutes: {
    ...type.mono,
    color: colors.muted
  },
  guideWarning: {
    backgroundColor: colors.amberSoft,
    borderRadius: radii.sm,
    padding: spacing.sm,
    gap: 2
  },
  guideWarningLabel: {
    ...type.label,
    color: colors.amber
  },
  guideWarningText: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkSoft
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23,21,18,0.35)',
    justifyContent: 'flex-end'
  },
  modalDismissArea: {
    flex: 1
  },
  sheet: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radii.lg + 4,
    borderTopRightRadius: radii.lg + 4,
    paddingTop: spacing.sm,
    maxHeight: '88%',
    minHeight: '45%'
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.hairline,
    marginBottom: spacing.sm
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline
  },
  sheetHeaderCopy: {
    flex: 1,
    gap: spacing.sm
  },
  sheetBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  sheetTitle: {
    ...type.title,
    fontSize: 20,
    lineHeight: 26
  },
  closeButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline
  },
  closeButtonText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.ink
  },
  sheetScroll: {
    flexGrow: 0
  },
  sheetScrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md
  },
  sheetWarning: {
    backgroundColor: colors.redSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4
  },
  sheetWarningTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.red
  },
  sheetWarningText: {
    ...type.bodySoft,
    color: colors.inkSoft
  },
  sheetSummary: {
    ...type.body
  },
  sheetMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md
  },
  sheetMetaItem: {
    ...type.mono,
    color: colors.muted
  },
  sheetSection: {
    gap: 4
  },
  sheetSectionTitle: {
    ...type.section,
    fontSize: 15
  },
  sheetBulletRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  sheetBullet: {
    ...type.body,
    color: colors.accent
  },
  sheetBulletText: {
    ...type.bodySoft,
    flex: 1
  },
  sheetActions: {
    gap: spacing.sm,
    marginTop: spacing.sm
  },
  safetyGate: {
    gap: spacing.sm
  },
  safetyRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surfaceRaised
  },
  safetyRowChecked: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft
  },
  disabled: {
    opacity: 0.55
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised
  },
  checkboxChecked: {
    borderColor: colors.green,
    backgroundColor: colors.green
  },
  checkboxMark: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 15
  },
  safetyText: {
    ...type.bodySoft,
    flex: 1,
    fontFamily: fonts.medium
  },
  safetyError: {
    ...type.muted,
    color: colors.red
  },
  stepCard: {
    gap: spacing.md
  },
  stepCardCritical: {
    borderColor: colors.amber
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md
  },
  stepNumber: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepNumberDone: {
    backgroundColor: colors.green
  },
  stepNumberText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink
  },
  stepHeaderCopy: {
    flex: 1,
    gap: 2
  },
  stepTitle: {
    ...type.section
  },
  stepMeta: {
    ...type.mono,
    color: colors.muted
  },
  stepInstructions: {
    ...type.body
  },
  stepBlock: {
    gap: 3
  },
  stepBlockTitle: {
    ...type.label,
    color: colors.inkSoft
  },
  stepBlockText: {
    ...type.bodySoft
  },
  safetyBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: 3
  },
  safetyBoxCritical: {
    backgroundColor: colors.amberSoft
  },
  safetyBoxTitle: {
    ...type.label,
    color: colors.inkSoft
  },
  safetyBoxText: {
    ...type.bodySoft
  },
  sparkEmpty: {
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted
  }
});
