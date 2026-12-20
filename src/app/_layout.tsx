import {
  BebasNeue_400Regular,
  useFonts as useBebasFonts,
} from '@expo-google-fonts/bebas-neue';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
  useFonts as useDmSansFonts,
} from '@expo-google-fonts/dm-sans';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  CONTENT_DATABASE_NAME,
  clearCopiedContentDatabase,
  contentDatabaseAssetId,
} from '@/content/database';
import { colors } from '@/theme/colors';

export default function RootLayout() {
  const [bebasLoaded] = useBebasFonts({ BebasNeue_400Regular });
  const [dmSansLoaded] = useDmSansFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });
  const [dbError, setDbError] = useState<string | null>(null);
  const [contentReady, setContentReady] = useState(false);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.pitchDeep);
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

  if (!bebasLoaded || !dmSansLoaded || (!contentReady && !dbError)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.pitchDeep,
        }}
      >
        <ActivityIndicator color={colors.accent} />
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
          backgroundColor: colors.pitchDeep,
          paddingHorizontal: 28,
        }}
      >
        <Text style={{ color: colors.cream, fontFamily: 'DMSans_400Regular' }}>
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
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.pitchDeep },
        }}
      />
    </SQLiteProvider>
  );
}
