import { Stack, useSegments, router } from "expo-router";
import { useEffect, useState } from 'react';
import './globals.css';
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { BLEProvider } from "@/context/BLEContext";

function RootLayoutNav() {
  const { isAuthenticated, isLoading, isNewUser, clearNewUser } = useAuth();
  const segments = useSegments();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      if (isNewUser) {
        clearNewUser();
        router.replace('/more/myInfo');
      } else {
        router.replace('../../(tabs)');
      }
    }
  }, [isAuthenticated, isLoading, segments, mounted]);

  return (
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack>
  );
}

export default function RootLayout() {
  return (
      <AuthProvider>
          <BLEProvider>
              <RootLayoutNav />
          </BLEProvider>
      </AuthProvider>
  );
}