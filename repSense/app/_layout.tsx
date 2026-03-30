import { Stack, useSegments, router } from "expo-router";
import { useEffect, useState } from 'react';
import './globals.css';
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { BLEProvider } from "@/context/BLEContext";

function RootLayoutNav() {
  const { isAuthenticated } = useAuth();
  const segments = useSegments();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('../../(tabs)');
    }
  }, [isAuthenticated, segments, mounted]);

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