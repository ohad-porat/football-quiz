import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  CONTENT_DATABASE_NAME,
  clearCopiedContentDatabase,
  contentDatabaseAssetId,
} from '@/content/database';
import { design } from '@/theme/design';
import { APP_FONTS } from '@/theme/fonts';

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts(APP_FONTS);
  const fontsReady = fontsLoaded || fontsError !== null;
  const [dbError, setDbError] = useState<string | null>(null);
  const [contentReady, setContentReady] = useState(false);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(design.background);
  }, []);

  useEffect(() => {
    let cancelled = false;

    void clearCopiedContentDatabase()
      .then(() => {
        if (!cancelled) {
          setContentReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDbError('Could not open quiz content.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!fontsReady || (!contentReady && !dbError)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: design.background,
        }}
      >
        <ActivityIndicator color={design.accent} />
      </View>
    );
  }

  if (dbError) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: design.background,
          paddingHorizontal: 28,
        }}
      >
        <Text style={{ color: design.ink }}>
          Could not open quiz content.
        </Text>
      </View>
    );
  }

  return (
    <SQLiteProvider
      databaseName={CONTENT_DATABASE_NAME}
      assetSource={{ assetId: contentDatabaseAssetId, forceOverwrite: true }}
      onError={(error) => {
        setDbError(error.message);
      }}
    >
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: design.background },
        }}
      />
    </SQLiteProvider>
  );
}
