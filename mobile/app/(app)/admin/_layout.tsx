import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '../../../src/theme';
import { AdminOnlyNotice } from '../../../src/ui/admin';
import { Screen } from '../../../src/ui/base';
import { useAuth } from '../../../src/state';

export default function AdminLayout() {
  const { isAdmin } = useAuth();

  if (!isAdmin) {
    return (
      <Screen contentContainerStyle={{ paddingTop: 32 }}>
        <AdminOnlyNotice />
      </Screen>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas }
      }}
    />
  );
}
