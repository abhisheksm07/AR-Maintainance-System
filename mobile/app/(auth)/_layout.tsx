import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '../../src/theme';

export const unstable_settings = { anchor: 'login' };

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas },
        animation: 'fade'
      }}
    />
  );
}
