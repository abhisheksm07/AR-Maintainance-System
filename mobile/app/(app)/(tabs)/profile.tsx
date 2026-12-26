import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { ChevronRight, LogOut, Server, ShieldCheck, User } from 'lucide-react-native';
import { getApiErrorMessage, healthApi } from '../../../src/api';
import { getConfig } from '../../../src/config';
import { useAuth } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  Card,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton
} from '../../../src/ui/base';

interface Connectivity {
  status: 'checking' | 'online' | 'offline';
  detail: string;
}

function resolveApiHost(): string {
  try {
    return getConfig().apiUrl;
  } catch {
    return 'Not configured';
  }
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, isAdmin, logout } = useAuth();
  const [connectivity, setConnectivity] = useState<Connectivity>({
    status: 'checking',
    detail: 'Checking API health...'
  });
  const [checking, setChecking] = useState(false);
  const apiHost = resolveApiHost();
  const appVersion = Constants.expoConfig?.version || '1.0.0';

  const checkConnection = useCallback(async () => {
    setChecking(true);
    setConnectivity({ status: 'checking', detail: 'Checking API health...' });
    try {
      const response = await healthApi.check();
      const database = String(response?.database || '').toUpperCase();
      setConnectivity({
        status: 'online',
        detail:
          database === 'CONNECTED'
            ? 'API reachable - database connected'
            : `API reachable - database ${database || 'status unknown'}`
      });
    } catch (error) {
      setConnectivity({
        status: 'offline',
        detail: getApiErrorMessage(error, 'API unreachable. Check your network and server address.')
      });
    } finally {
      setChecking(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void checkConnection();
    }, [checkConnection])
  );

  const initials = String(user?.name || 'Field Technician')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const dotColor =
    connectivity.status === 'online'
      ? colors.green
      : connectivity.status === 'offline'
      ? colors.red
      : colors.amber;

  return (
    <Screen testID="profile-screen">
      <PageHeader
        eyebrow="ACCOUNT"
        title="Profile"
        subtitle="Device session, API host, and field-app information."
      />

      <Card style={styles.identityCard}>
        <View style={styles.identityRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || 'FT'}</Text>
          </View>
          <View style={styles.identityCopy}>
            <Text style={styles.name}>{user?.name || 'Field Technician'}</Text>
            <Text style={styles.email}>{user?.email || 'No email on session'}</Text>
            <View style={styles.badgeRow}>
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>{user?.role || 'TECHNICIAN'}</Text>
              </View>
              <Text style={styles.badgeText}>Badge {user?.badgeId || 'unknown'}</Text>
            </View>
          </View>
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <View style={styles.sectionTitleRow}>
          <Server size={16} color={colors.accentInk} />
          <Text style={styles.sectionTitle}>Server and connectivity</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>API HOST</Text>
          <Text style={styles.kvValueMono} selectable>
            {apiHost}
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>CONNECTIVITY</Text>
          <View style={styles.connectionRow}>
            <View style={[styles.connectionDot, { backgroundColor: dotColor }]} />
            <Text style={styles.connectionText}>
              {connectivity.status === 'online'
                ? 'Online'
                : connectivity.status === 'offline'
                ? 'Offline'
                : 'Checking'}
            </Text>
          </View>
          <Text style={styles.connectionDetail}>{connectivity.detail}</Text>
        </View>
        <SecondaryButton
          title="Check connection"
          onPress={() => void checkConnection()}
          loading={checking}
          testID="profile-check-connection"
        />
      </Card>

      {isAdmin ? (
        <Card style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <ShieldCheck size={16} color={colors.accentInk} />
            <Text style={styles.sectionTitle}>Admin tools</Text>
          </View>
          <Text style={styles.adminCopy}>
            Register and remove machine records. Admin actions are enforced by the backend.
          </Text>
          <Pressable
            onPress={() => router.push('/(app)/admin')}
            accessibilityRole="button"
            accessibilityLabel="Open admin console"
            style={styles.linkRow}
            testID="profile-admin-console"
          >
            <Text style={styles.linkText}>Admin console</Text>
            <ChevronRight size={16} color={colors.muted} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/(app)/admin/register')}
            accessibilityRole="button"
            accessibilityLabel="Register a new machine"
            style={styles.linkRow}
            testID="profile-admin-register"
          >
            <Text style={styles.linkText}>Register a new machine</Text>
            <ChevronRight size={16} color={colors.muted} />
          </Pressable>
        </Card>
      ) : null}

      <Card style={styles.sectionCard}>
        <View style={styles.sectionTitleRow}>
          <User size={16} color={colors.accentInk} />
          <Text style={styles.sectionTitle}>About IndusXR Field</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>APP VERSION</Text>
          <Text style={styles.kvValue}>{appVersion}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>EXECUTION MODE</Text>
          <Text style={styles.kvValue}>MOBILE technician sessions</Text>
        </View>
        <Text style={styles.footnote}>
          Offline mode is read-only: cached machines, guides, and procedure steps stay available
          with a stale timestamp, while writes require the backend.
        </Text>
      </Card>

      <PrimaryButton
        title="Log out"
        onPress={() => void logout()}
        testID="profile-logout"
        style={styles.logoutButton}
      />
      <View style={styles.logoutNoteRow}>
        <LogOut size={13} color={colors.muted} />
        <Text style={styles.logoutNote}>
          Logging out clears SecureStore and every indusxr.cache entry on this device.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identityCard: {
    marginBottom: spacing.md
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: {
    fontFamily: fonts.extrabold,
    fontSize: 20,
    color: colors.white
  },
  identityCopy: {
    flex: 1,
    gap: 3
  },
  name: {
    ...type.title,
    fontSize: 20,
    lineHeight: 25
  },
  email: {
    ...type.muted
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 4
  },
  rolePill: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4
  },
  rolePillText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.accentInk
  },
  badgeText: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.inkSoft
  },
  sectionCard: {
    marginBottom: spacing.md,
    gap: spacing.md
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  sectionTitle: {
    ...type.section,
    fontSize: 16
  },
  kvRow: {
    gap: 4
  },
  kvLabel: {
    ...type.label,
    color: colors.muted
  },
  kvValue: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ink
  },
  kvValueMono: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.ink
  },
  connectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  connectionText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.ink
  },
  connectionDetail: {
    ...type.muted
  },
  adminCopy: {
    ...type.bodySoft,
    color: colors.muted
  },
  linkRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: spacing.md
  },
  linkText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.ink
  },
  footnote: {
    ...type.muted
  },
  logoutButton: {
    backgroundColor: colors.ink,
    marginTop: spacing.xs
  },
  logoutNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm
  },
  logoutNote: {
    ...type.muted,
    fontSize: 11
  }
});
