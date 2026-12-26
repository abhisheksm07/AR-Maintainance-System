import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { colors, fonts, radii, spacing } from '../theme';
import type { Machine } from '../api';
import { PrimaryButton, SecondaryButton } from './base';

export const DELETE_MACHINE_WARNING =
  'This deletes only the machine record. Its faults, readings, procedures, guides, and maintenance history stay in the database, and re-registering the same machine ID can bring those old records back.';

export function DeleteMachineDialog({
  visible,
  machine,
  onCancel,
  onConfirm,
  busy = false,
  error
}: {
  visible: boolean;
  machine: Machine | null;
  onCancel: () => void;
  onConfirm: (machineId: string) => void | Promise<void>;
  busy?: boolean;
  error?: string | null;
}) {
  const [typedId, setTypedId] = useState('');

  useEffect(() => {
    if (visible) setTypedId('');
  }, [visible, machine?.machineId]);

  if (!machine) return null;
  const machineId = String(machine.machineId || '').toUpperCase();
  const matches = typedId.trim().toUpperCase() === machineId;
  const canDelete = matches && !busy;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      accessibilityViewIsModal
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityRole="alert">
          <Text style={styles.eyebrow}>ADMIN DELETE</Text>
          <Text style={styles.title}>Delete {machineId}?</Text>
          <Text style={styles.machineName}>{machine.name}</Text>

          <View style={styles.warningBox}>
            <Text style={styles.warningLabel}>Retained records warning</Text>
            <Text style={styles.warningText} testID="delete-machine-warning">
              {DELETE_MACHINE_WARNING}
            </Text>
          </View>

          <Text style={styles.confirmLabel}>
            Type {machineId} to confirm this destructive action.
          </Text>
          <TextInput
            value={typedId}
            onChangeText={setTypedId}
            placeholder={machineId}
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!busy}
            accessibilityLabel="Type machine ID to confirm deletion"
            testID="delete-machine-confirm-input"
            style={styles.input}
          />

          {error ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <SecondaryButton title="Cancel" onPress={onCancel} disabled={busy} testID="delete-machine-cancel" />
            <PrimaryButton
              title={busy ? 'Deleting...' : 'Delete machine'}
              onPress={() => {
                if (canDelete) void onConfirm(machineId);
              }}
              disabled={!canDelete}
              loading={busy}
              testID="delete-machine-confirm"
              style={styles.deleteButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function AdminOnlyNotice() {
  return (
    <View style={styles.denied}>
      <Text style={styles.title}>Admin access required</Text>
      <Text style={styles.warningText}>
        This area is limited to plant administrators. Ask an administrator to provision your account.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23,21,18,0.45)',
    justifyContent: 'center',
    padding: spacing.lg
  },
  dialog: {
    backgroundColor: colors.canvas,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md
  },
  eyebrow: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.red
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.ink
  },
  machineName: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.inkSoft
  },
  warningBox: {
    backgroundColor: colors.redSoft,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.red,
    padding: spacing.md,
    gap: 4
  },
  warningLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.red
  },
  warningText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.inkSoft
  },
  confirmLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink
  },
  input: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.monoBold,
    fontSize: 14,
    color: colors.ink
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.red
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm
  },
  deleteButton: {
    backgroundColor: colors.red
  },
  denied: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm
  }
});
