
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Send, Clock, CheckCircle, AlertCircle } from "lucide-react";
import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const API_URL = `${API_BASE_URL}/emails`;

function ScheduleEmail() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    recipientEmail: "",
    subject: "",
    body: "",
    scheduledAt: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setSuccess(false);

    const scheduledDate = new Date(form.scheduledAt);

    if (Number.isNaN(scheduledDate.getTime())) {
      setMessage("Please select a valid date and time.");
      return;
    }

    if (scheduledDate.getTime() - Date.now() < 5000) {
      setMessage("Please schedule at least 5 seconds in the future.");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/");
      return;
    }

    setLoading(true);

    try {
      const idempotencyKey = crypto.randomUUID();

      const response = await axios.post(
        `${API_URL}/schedule`,
        {
          recipientEmail: form.recipientEmail.trim(),
          subject: form.subject.trim(),
          body: form.body.trim(),
          scheduledAt: scheduledDate.toISOString(),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Idempotency-Key": idempotencyKey,
          },
        }
      );

      if (response.data.success) {
        setSuccess(true);
        setMessage(
          response.data.message || "Email scheduled successfully!"
        );

        setForm({
          recipientEmail: "",
          subject: "",
          body: "",
          scheduledAt: "",
        });
      }
    } catch (error) {
      console.error("Schedule email error:", error);

      setMessage(
        error.response?.data?.message ||
          "Failed to schedule email. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10">
      <button
        onClick={() => navigate("/dashboard")}
        className="flex items-center gap-2 text-slate-500 mb-8 hover:text-indigo-600"
      >
        <ArrowLeft size={18} />
        Back to Dashboard
      </button>

      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-100 p-8">
        <h1 className="text-2xl font-bold text-slate-900">
          Schedule an Email
        </h1>

        <p className="text-slate-500 mt-2">
          Compose your email and choose when to send it.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label className="block mb-2 font-medium text-slate-700">
              Recipient Email
            </label>

            <input
              type="email"
              name="recipientEmail"
              value={form.recipientEmail}
              onChange={handleChange}
              required
              placeholder="recipient@example.com"
              className="w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block mb-2 font-medium text-slate-700">
              Subject
            </label>

            <input
              name="subject"
              value={form.subject}
              onChange={handleChange}
              required
              placeholder="Email subject"
              className="w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block mb-2 font-medium text-slate-700">
              Email Message
            </label>

            <textarea
              name="body"
              value={form.body}
              onChange={handleChange}
              required
              rows="6"
              placeholder="Write your email..."
              className="w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 resize-none"
            />
          </div>

          <div>
            <label className="block mb-2 font-medium text-slate-700">
              <Clock size={16} className="inline mr-2" />
              Schedule Date & Time
            </label>

            <input
              type="datetime-local"
              name="scheduledAt"
              value={form.scheduledAt}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />

            <p className="text-xs text-slate-400 mt-2">
              Select a time at least 5 seconds in the future.
            </p>
          </div>

          {message && (
            <div
              className={`flex items-start gap-2 rounded-xl p-4 ${
                success
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {success ? (
                <CheckCircle size={20} />
              ) : (
                <AlertCircle size={20} />
              )}

              <p className="text-sm">{message}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 p-4 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send size={18} />
            {loading ? "Scheduling..." : "Schedule Email"}
          </button>

          {success && (
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="w-full rounded-xl border border-slate-300 p-3 text-slate-700 hover:bg-slate-50"
            >
              Back to Dashboard
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

export default ScheduleEmail;
