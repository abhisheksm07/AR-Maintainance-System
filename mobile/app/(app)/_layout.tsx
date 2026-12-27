import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '../../src/theme';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas }
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="machines/[machineId]" />
      <Stack.Screen name="ar/[machineId]" options={{ presentation: 'fullScreenModal' }} />
      <Stack.Screen name="procedures/[procedureCode]" />
      <Stack.Screen name="history" />
      <Stack.Screen name="admin" />
    </Stack>
  );
}
