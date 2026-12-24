import { FormEvent, useState } from "react";
import { Sparkles } from "lucide-react";
import { ApiError, authApi } from "../lib/api";

interface LoginPageProps {
  onSuccess: () => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authApi.login(password);
      onSuccess();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Incorrect password. Please try again.");
      } else {
        setError("Unable to reach server. Is the backend running?");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F5] px-4">
      <div className="w-full max-w-sm bg-white border border-[#E6E4DD] rounded-2xl p-7 shadow-[0_4px_24px_rgba(20,20,19,0.04)]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-[#D97757] text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-serif-display text-2xl font-semibold text-[#1A1918] leading-none">
              AMPLIFY
            </h1>
            <p className="text-xs text-[#6B6963] mt-1">Personal Client Workspace</p>
          </div>
        </div>

        <p className="text-sm text-[#5C5A55] leading-relaxed mb-6">
          Sign in to access your contacts, follow-ups, and daily schedule.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="password" className="block text-xs font-medium text-[#4A4843] mb-1.5">
              Workspace Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757] transition-all"
            />
          </div>

          {error && (
            <div className="text-xs text-[#B43C2E] bg-[#FDF2F0] border border-[#F3D0CA] rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors shadow-xs cursor-pointer"
          >
            {loading ? "Signing in..." : "Continue to workspace"}
          </button>
        </form>
      </div>
    </div>
  );
}
