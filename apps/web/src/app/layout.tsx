import type { Metadata } from "next";
import { Inter, Hind_Siliguri, Noto_Serif_Bengali } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { StopCodespace } from "@/components/stop-codespace";
import { SystemCheck } from "@/components/system-check";
import "./globals.css";

// Both families cover Bengali and Latin, so mixed-script text renders consistently.
const latin = Inter({ subsets: ["latin"], variable: "--font-latin", display: "swap", adjustFontFallback: false });

const ui = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ui",
  display: "swap",
});

const read = Noto_Serif_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "600"],
  variable: "--font-read",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Animato",
  description: "Turn a Bengali or English story into a narrated 2D video.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${ui.variable} ${read.variable}`}>
      <body className="font-sans">
        {/* Around the whole shell: its status bars call the API too. */}
        <AuthGate>
          <AppShell
            status={
              <>
                <SystemCheck />
                <StopCodespace />
              </>
            }
          >
            {children}
          </AppShell>
        </AuthGate>
      </body>
    </html>
  );
}
