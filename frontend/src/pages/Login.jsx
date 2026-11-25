
import { Mail, Clock, ShieldCheck, Zap } from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function Login() {
  const handleGoogleLogin = () => {
    window.location.href = `${API_BASE_URL}/auth/google`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-5">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white md:grid-cols-2">
        <div className="bg-indigo-600 p-10 text-white flex flex-col justify-center">
          <div className="flex items-center gap-3 mb-12">
            <Mail size={30} />
            <h1 className="text-2xl font-bold">PulseMail</h1>
          </div>

          <h2 className="text-4xl font-bold">
            Email scheduling, made simple.
          </h2>

          <p className="mt-5 text-indigo-100">
            Schedule campaigns, automate delivery and manage your emails.
          </p>

          <div className="mt-12 space-y-5">
            <p className="flex gap-3"><Clock /> Smart email scheduling</p>
            <p className="flex gap-3"><ShieldCheck /> Reliable queue processing</p>
            <p className="flex gap-3"><Zap /> Automated email delivery</p>
          </div>
        </div>

        <div className="p-10 md:p-14 flex flex-col justify-center">
          <h2 className="text-3xl font-bold text-slate-900">Welcome back!</h2>
          <p className="mt-3 text-slate-500">
            Sign in to continue to your PulseMail workspace.
          </p>

          <button
            onClick={handleGoogleLogin}
            className="mt-10 w-full rounded-xl border border-slate-300 p-4 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Continue with Google
          </button>
        </div>
      </div>
    </div>
  );
}

export default Login;
