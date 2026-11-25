
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

function AuthSuccess() {
  const navigate = useNavigate();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;

    processed.current = true;

    const params = new URLSearchParams(
      window.location.hash.substring(1)
    );

    const token = params.get("token");

    if (token) {
      localStorage.setItem("token", token);

      window.history.replaceState(
        null,
        "",
        "/auth/success"
      );

      navigate("/dashboard", { replace: true });
    } else {
      // Do not redirect again if authentication was already completed.
      if (localStorage.getItem("token")) {
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/?error=google_auth_failed", {
          replace: true,
        });
      }
    }
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-lg font-semibold text-indigo-600">
        Signing you in to PulseMail...
      </p>
    </div>
  );
}

export default AuthSuccess;
