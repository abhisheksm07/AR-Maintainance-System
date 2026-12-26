import React from 'react';
import { Tabs } from 'expo-router';
import { Factory, Home, QrCode, User, Wrench } from 'lucide-react-native';
import { colors, fonts } from '../../../src/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.hairline
        },
        tabBarLabelStyle: {
          fontFamily: fonts.medium,
          fontSize: 11
        }
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="machines"
        options={{
          title: 'Fleet',
          tabBarIcon: ({ color, size }) => <Factory color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Scan',
          tabBarIcon: ({ color, size }) => <QrCode color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="fixes"
        options={{
          title: 'Fixes',
          tabBarIcon: ({ color, size }) => <Wrench color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />
        }}
      />
    </Tabs>
  );
}
