"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ColorThemeProvider } from "@/components/color-theme";
import { PrivacyProvider } from "@/lib/privacy";
import { FeatureFlagsProvider } from "@/lib/feature-flags";
import { HomeTrackerProvider } from "@/lib/home-tracker";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <ColorThemeProvider>
        <PrivacyProvider>
          <FeatureFlagsProvider>
            <QueryClientProvider client={client}>
              <HomeTrackerProvider>
                {children}
                <Toaster richColors position="top-center" closeButton />
              </HomeTrackerProvider>
            </QueryClientProvider>
          </FeatureFlagsProvider>
        </PrivacyProvider>
      </ColorThemeProvider>
    </NextThemesProvider>
  );
}
