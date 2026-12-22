"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, saveToken, signIn } from "@/lib/api";

export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "locked" | "open">("checking");
  const [token, setToken] = useState("");
  const [wrong, setWrong] = useState(false);

  // Any failure other than 401 opens the app: each page reports an unreachable API itself.
  const check = () =>
    signIn().then(
      () => setState("open"),
      (error) => {
        setState(error instanceof ApiError && error.status === 401 ? "locked" : "open");
      },
    );

  useEffect(() => { void check(); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setWrong(false);
    saveToken(token.trim());
    await check();
    setWrong(true);
  }

  if (state === "open") return <>{children}</>;
  if (state === "checking") return <p role="status" className="p-6 text-neutral-500">Loading</p>;
  return (
    <form onSubmit={submit} className="card mx-auto mt-16 max-w-sm space-y-3 p-6">
      <label htmlFor="token" className="block font-semibold">API token</label>
      <input id="token" type="password" required value={token} onChange={(e) => setToken(e.target.value)} className="card w-full px-3 py-2" />
      {wrong ? <p role="alert" className="text-sm text-red-700">That token was not accepted.</p> : null}
      <button type="submit" className="w-full rounded-xl bg-black px-4 py-2 text-white">Continue</button>
    </form>
  );
}
