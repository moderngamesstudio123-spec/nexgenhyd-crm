"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { getFirebaseClientAuth } from "@/lib/firebase/client";
import { isFirebaseClientConfigured } from "@/lib/env";
import { loginSchema } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [resetMode, setResetMode] = React.useState(false);
  const [resetSent, setResetSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const firebaseReady = isFirebaseClientConfigured();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!firebaseReady) {
      setError(
        "Firebase is not configured yet. Add your Firebase keys to .env.local first."
      );
      return;
    }

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message ?? "Enter a valid email and password.";
      setError(msg);
      return;
    }

    setLoading(true);
    try {
      const auth = getFirebaseClientAuth();
      const credential = await signInWithEmailAndPassword(
        auth,
        parsed.data.email,
        parsed.data.password
      );
      const idToken = await credential.user.getIdToken(true);

      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const rawText = await res.text();
      let data: { error?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        setError(
          data?.error ?? `Server error (${res.status}) while creating login session.`
        );
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (err: unknown) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code: unknown }).code)
          : "";
      if (
        code === "auth/invalid-credential" ||
        code === "auth/wrong-password" ||
        code === "auth/user-not-found"
      ) {
        setError("Incorrect email or password. Please try again.");
      } else if (code === "auth/too-many-requests") {
        setError("Too many failed attempts. Please wait a minute and try again.");
      } else if (code === "auth/unauthorized-domain") {
        setError(
          "This domain is not authorized in Firebase Auth. Add it under Firebase Console → Authentication → Settings → Authorized domains."
        );
      } else if (code === "auth/network-request-failed") {
        setError("Network error reaching Firebase. Please check your internet connection.");
      } else {
        setError(
          code
            ? `Sign in failed (${code}). Please try again.`
            : "Sign in failed. Please check your connection and try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResetSent(false);

    if (!firebaseReady) {
      setError("Firebase is not configured yet.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setError("Enter your registered staff email address.");
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(getFirebaseClientAuth(), email.trim());
      setResetSent(true);
    } catch {
      setError(
        "Could not send reset email. Please verify your email or ask your Admin."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-background to-sky-50 dark:from-slate-950 dark:via-background dark:to-emerald-950/30 p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Branded Logo & Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 flex items-center justify-center">
            <GraduationCap className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            NexGen Education &amp; Migration
          </h1>
          <p className="text-sm text-muted-foreground">
            Staff CRM Portal · Sign in to manage students &amp; follow-ups
          </p>
        </div>

        <Card className="border-border/80 shadow-xl">
          <CardContent className="pt-6">
            {!firebaseReady && (
              <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-300">
                <strong>Setup needed:</strong> Copy <code>.env.example</code> to{" "}
                <code>.env.local</code> and add your Firebase keys to enable sign in.
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {resetSent && (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  Password reset link sent to <strong>{email}</strong>. Check your inbox.
                </span>
              </div>
            )}

            {resetMode ? (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Staff Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reset-email"
                      type="email"
                      placeholder="counselor@nexgen.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send Reset Link
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(false);
                    setError(null);
                    setResetSent(false);
                  }}
                  className="w-full text-center text-sm text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Back to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email Address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@nexgen.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetMode(true);
                        setError(null);
                      }}
                      className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full h-11" disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign In
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Authorized staff only. Need an account? Contact your NexGen Admin.
        </p>
      </div>
    </div>
  );
}
