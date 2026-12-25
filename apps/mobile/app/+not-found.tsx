import { useRouter } from 'expo-router';
import React from 'react';
import { EmptyState } from '@/src/components/EmptyState';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <ScreenWrapper>
      <EmptyState
        iconName="compass-outline"
        title="Screen Not Found"
        description="That SomStream route could not be found."
        actionLabel="Return Home"
        onActionPress={() => router.replace('/(tabs)')}
      />
    </ScreenWrapper>
  );
}
