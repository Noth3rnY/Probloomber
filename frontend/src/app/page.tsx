"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { AppShell } from "../components/layout/app-shell";
const client = new QueryClient();
export default function Page() {
  return (
    <ThemeProvider attribute="class">
      <QueryClientProvider client={client}>
        <AppShell />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
