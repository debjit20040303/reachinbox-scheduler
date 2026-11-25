
import { useEffect, useState } from "react";
import {
  Mail,
  Send,
  Clock,
  CalendarDays,
  Plus,
  LayoutDashboard,
  LogOut,
  Search,
  RefreshCw,
  X,
  Check,
  Users,
  Upload,
  FileSpreadsheet,
  Megaphone,
  Loader2,
  History,
} from "lucide-react";
import axios from "axios";

const API_URL = "http://localhost:5000/api/emails";
const LEADS_API_URL = "http://localhost:5000/api/leads";

function Dashboard() {
  const [activeTab, setActiveTab] = useState("All Emails");
  const [activeSection, setActiveSection] = useState("Emails");

  const [stats, setStats] = useState({
    totalEmails: 0,
    sentEmails: 0,
    scheduledEmails: 0,
    failedEmails: 0,
    queuedEmails: 0,
    cancelledEmails: 0,
  });

  const [emails, setEmails] = useState([]);
  const [leads, setLeads] = useState([]);
  const [campaigns, setCampaigns] = useState([]);

  const [search, setSearch] = useState("");
  const [leadSearch, setLeadSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [campaignsLoading, setCampaignsLoading] = useState(true);

  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [leadMessage, setLeadMessage] = useState("");
  const [leadError, setLeadError] = useState("");
  const [campaignsError, setCampaignsError] = useState("");

  const [actionLoading, setActionLoading] = useState("");
  const [rescheduleId, setRescheduleId] = useState(null);
  const [newScheduleTime, setNewScheduleTime] = useState("");

  // Campaign form state
  const [campaignSubject, setCampaignSubject] = useState("");
  const [campaignBody, setCampaignBody] = useState("");
  const [campaignLoading, setCampaignLoading] = useState(false);
  const [campaignMessage, setCampaignMessage] = useState("");
  const [campaignError, setCampaignError] = useState("");
  const [campaignResult, setCampaignResult] = useState(null);

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  });

  // ==========================================
  // FETCH EMAIL DASHBOARD DATA
  // ==========================================

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError("");

      const headers = getHeaders();

      const [statsResponse, emailsResponse] = await Promise.all([
        axios.get(`${API_URL}/stats`, { headers }),
        axios.get(`${API_URL}?page=1&limit=100`, { headers }),
      ]);

      if (statsResponse.data.success) {
        setStats(statsResponse.data.data);
      }

      if (emailsResponse.data.success) {
        setEmails(emailsResponse.data.data);
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err);

      setError(
        err.response?.data?.message ||
          "Failed to load dashboard data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // FETCH LEADS
  // ==========================================

  const fetchLeads = async () => {
    try {
      setLeadsLoading(true);
      setLeadError("");

      const response = await axios.get(LEADS_API_URL, {
        headers: getHeaders(),
      });

      if (response.data.success) {
        setLeads(response.data.data);
      }
    } catch (err) {
      console.error("Fetch leads error:", err);

      setLeadError(
        err.response?.data?.message || "Failed to load leads."
      );
    } finally {
      setLeadsLoading(false);
    }
  };

  // ==========================================
  // FETCH CAMPAIGN HISTORY
  // ==========================================

  const fetchCampaigns = async () => {
    try {
      setCampaignsLoading(true);
      setCampaignsError("");

      const response = await axios.get(`${API_URL}/campaigns`, {
        headers: getHeaders(),
      });

      if (response.data.success) {
        setCampaigns(response.data.data);
      }
    } catch (err) {
      console.error("Campaign history error:", err);

      setCampaignsError(
        err.response?.data?.message ||
          "Failed to load campaign history."
      );
    } finally {
      setCampaignsLoading(false);
    }
  };

  // ==========================================
  // INITIAL DATA FETCH
  // ==========================================

  useEffect(() => {
    fetchDashboardData();
    fetchLeads();
    fetchCampaigns();
  }, []);

  // ==========================================
  // REFRESH ALL DATA
  // ==========================================

  const handleRefresh = () => {
    fetchDashboardData();
    fetchLeads();
    fetchCampaigns();
  };

  // ==========================================
  // CSV UPLOAD
  // ==========================================

  const handleCsvUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setLeadMessage("");
    setLeadError("");

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setLeadError("Please select a valid CSV file.");
      event.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      setUploadLoading(true);

      const response = await axios.post(
        `${LEADS_API_URL}/upload`,
        formData,
        {
          headers: getHeaders(),
        }
      );

      if (response.data.success) {
        const result = response.data;

        setLeadMessage(
          `Upload successful! ${result.insertedRows} leads added, ${result.duplicateRows} duplicates skipped, ${result.invalidRows} invalid rows.`
        );

        await fetchLeads();
      }
    } catch (err) {
      console.error("CSV upload error:", err);

      setLeadError(
        err.response?.data?.message ||
          "CSV upload failed. Please try again."
      );
    } finally {
      setUploadLoading(false);
      event.target.value = "";
    }
  };

  // ==========================================
  // CREATE BULK CAMPAIGN
  // ==========================================

  const handleBulkCampaign = async (event) => {
    event.preventDefault();

    setCampaignMessage("");
    setCampaignError("");
    setCampaignResult(null);

    if (!campaignSubject.trim() || !campaignBody.trim()) {
      setCampaignError("Please enter both subject and message.");
      return;
    }

    if (leads.length === 0) {
      setCampaignError("No leads available. Upload a CSV file first.");
      return;
    }

    const confirmed = window.confirm(
      `Send this campaign to all ${leads.length} leads?`
    );

    if (!confirmed) return;

    try {
      setCampaignLoading(true);

      const response = await axios.post(
        `${API_URL}/campaigns/bulk`,
        {
          subject: campaignSubject.trim(),
          body: campaignBody.trim(),
        },
        {
          headers: getHeaders(),
        }
      );

      if (response.data.success) {
        setCampaignResult(response.data);

        setCampaignMessage(
          response.data.message || "Campaign created successfully."
        );

        setCampaignSubject("");
        setCampaignBody("");

        await Promise.all([
          fetchDashboardData(),
          fetchCampaigns(),
        ]);
      }
    } catch (err) {
      console.error("Bulk campaign error:", err);

      setCampaignError(
        err.response?.data?.message ||
          "Failed to create bulk campaign."
      );
    } finally {
      setCampaignLoading(false);
    }
  };

  // ==========================================
  // CANCEL SCHEDULED EMAIL
  // ==========================================

  const handleCancel = async (emailId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this scheduled email?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(emailId);
      setActionMessage("");

      const response = await axios.delete(
        `${API_URL}/${emailId}`,
        { headers: getHeaders() }
      );

      setActionMessage(
        response.data.message || "Email cancelled successfully."
      );

      await fetchDashboardData();
    } catch (err) {
      setActionMessage(
        err.response?.data?.message || "Failed to cancel email."
      );
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // RESCHEDULE EMAIL
  // ==========================================

  const handleReschedule = async (emailId) => {
    if (!newScheduleTime) {
      setActionMessage("Please select a new date and time.");
      return;
    }

    const selectedDate = new Date(newScheduleTime);

    if (
      Number.isNaN(selectedDate.getTime()) ||
      selectedDate.getTime() - Date.now() < 5000
    ) {
      setActionMessage(
        "Please select a valid future time (at least 5 seconds ahead)."
      );
      return;
    }

    try {
      setActionLoading(emailId);
      setActionMessage("");

      const response = await axios.patch(
        `${API_URL}/${emailId}/reschedule`,
        {
          scheduledAt: selectedDate.toISOString(),
        },
        {
          headers: getHeaders(),
        }
      );

      setActionMessage(
        response.data.message || "Email rescheduled successfully."
      );

      setRescheduleId(null);
      setNewScheduleTime("");

      await fetchDashboardData();
    } catch (err) {
      setActionMessage(
        err.response?.data?.message || "Failed to reschedule email."
      );
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // STATISTICS
  // ==========================================

  const statsCards = [
    {
      title: "Total Emails",
      value: stats.totalEmails,
      icon: Mail,
    },
    {
      title: "Sent Emails",
      value: stats.sentEmails,
      icon: Send,
    },
    {
      title: "Scheduled",
      value: stats.scheduledEmails,
      icon: Clock,
    },
    {
      title: "Campaigns",
      value: new Set(emails.map((email) => email.campaignId)).size,
      icon: CalendarDays,
    },
  ];

  // ==========================================
  // FILTER EMAILS
  // ==========================================

  const filteredEmails = emails.filter((email) => {
    const matchesSearch =
      email.recipientEmail?.toLowerCase().includes(search.toLowerCase()) ||
      email.subject?.toLowerCase().includes(search.toLowerCase());

    let matchesTab = true;

    if (activeTab === "Sent") {
      matchesTab = email.status === "sent";
    } else if (activeTab === "Scheduled") {
      matchesTab = email.status === "scheduled";
    } else if (activeTab === "Failed") {
      matchesTab = email.status === "failed";
    }

    return matchesSearch && matchesTab;
  });

  // ==========================================
  // FILTER LEADS
  // ==========================================

  const filteredLeads = leads.filter((lead) => {
    const query = leadSearch.toLowerCase();

    return (
      lead.name?.toLowerCase().includes(query) ||
      lead.email?.toLowerCase().includes(query)
    );
  });

  // ==========================================
  // STATUS STYLE
  // ==========================================

  const getStatusStyle = (status) => {
    switch (status) {
      case "sent":
      case "completed":
        return "bg-green-100 text-green-700";

      case "scheduled":
        return "bg-blue-100 text-blue-700";

      case "failed":
        return "bg-red-100 text-red-700";

      case "partially_failed":
        return "bg-orange-100 text-orange-700";

      case "queued":
      case "processing":
        return "bg-yellow-100 text-yellow-700";

      case "cancelled":
        return "bg-slate-100 text-slate-600";

      default:
        return "bg-slate-100 text-slate-600";
    }
  };

  // ==========================================
  // DATE FORMAT
  // ==========================================

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="min-h-screen bg-slate-50 flex">

      {/* SIDEBAR */}

      <aside className="w-64 bg-slate-950 text-white p-6 hidden md:block shrink-0">
        <h1 className="text-2xl font-bold mb-12">✉ PulseMail</h1>

        <button
          onClick={() => setActiveSection("Emails")}
          className={`w-full flex items-center gap-3 p-3 rounded-xl ${
            activeSection === "Emails"
              ? "bg-indigo-600 text-white"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <LayoutDashboard size={20} />
          Dashboard
        </button>

        <div className="mt-8 text-slate-400 text-sm">
          WORKSPACE
        </div>

        <button
          onClick={() => setActiveSection("Emails")}
          className={`mt-5 w-full flex items-center gap-3 p-3 rounded-xl ${
            activeSection === "Emails"
              ? "text-indigo-300"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Mail size={19} />
          Emails
        </button>

        <button
          onClick={() => {
            setActiveSection("Leads");
            fetchLeads();
          }}
          className={`mt-3 w-full flex items-center gap-3 p-3 rounded-xl ${
            activeSection === "Leads"
              ? "bg-indigo-600 text-white"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Users size={19} />
          Leads
        </button>

        <button
          onClick={() => {
            setActiveSection("Campaigns");
            fetchCampaigns();
          }}
          className={`mt-3 w-full flex items-center gap-3 p-3 rounded-xl ${
            activeSection === "Campaigns"
              ? "bg-indigo-600 text-white"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <CalendarDays size={19} />
          Campaigns
        </button>

        <button
          onClick={handleLogout}
          className="mt-20 flex items-center gap-3 text-red-400"
        >
          <LogOut size={19} />
          Logout
        </button>
      </aside>

      {/* MAIN CONTENT */}

      <main className="flex-1 min-w-0 p-6 md:p-10">

        {/* HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-slate-900">
              {activeSection === "Emails"
                ? "Dashboard"
                : activeSection}
            </h2>

            <p className="text-slate-500 mt-2">
              {activeSection === "Emails"
                ? "Manage and monitor your email campaigns."
                : activeSection === "Leads"
                ? "Upload and manage your CSV email leads."
                : "Create campaigns and view your campaign history."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleRefresh}
              disabled={loading || leadsLoading || campaignsLoading}
              className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-slate-700 hover:bg-white disabled:opacity-50"
            >
              <RefreshCw size={18} />
              Refresh
            </button>

            {activeSection === "Emails" && (
              <button
                onClick={() => (window.location.href = "/schedule")}
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-white hover:bg-indigo-700"
              >
                <Plus size={20} />
                Schedule Email
              </button>
            )}
          </div>
        </div>

        {/* EMAIL ERRORS */}

        {error && activeSection === "Emails" && (
          <div className="mt-6 rounded-xl bg-red-50 border border-red-200 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* EMAIL ACTION MESSAGE */}

        {actionMessage && activeSection === "Emails" && (
          <div className="mt-6 rounded-xl bg-indigo-50 border border-indigo-100 p-4 text-indigo-700 flex justify-between items-center">
            <span>{actionMessage}</span>
            <button onClick={() => setActionMessage("")}>
              <X size={18} />
            </button>
          </div>
        )}

        {/* ======================================
            EMAIL SECTION
        ====================================== */}

        {activeSection === "Emails" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mt-10">
              {statsCards.map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.title}
                    className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100"
                  >
                    <div className="flex justify-between">
                      <p className="text-slate-500">{item.title}</p>
                      <Icon className="text-indigo-600" />
                    </div>

                    <h3 className="text-3xl font-bold mt-5">
                      {loading ? "..." : item.value}
                    </h3>
                  </div>
                );
              })}
            </div>

            <div className="mt-10 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex flex-wrap justify-between items-center gap-4">
                <div>
                  <h3 className="text-xl font-bold">Recent Emails</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Your latest email activity
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                  <Search size={17} className="text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search emails..."
                    className="outline-none w-40 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 mt-6 border-b pb-3">
                {["All Emails", "Sent", "Scheduled", "Failed"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-2 rounded-lg text-sm ${
                      activeTab === tab
                        ? "bg-indigo-600 text-white"
                        : "text-slate-500 hover:bg-slate-100"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="py-16 text-center text-slate-500">
                  Loading emails...
                </div>
              ) : filteredEmails.length === 0 ? (
                <div className="py-16 text-center">
                  <Mail size={42} className="mx-auto text-slate-300" />
                  <h4 className="font-semibold text-slate-700 mt-4">
                    No emails found
                  </h4>
                  <p className="text-slate-400 text-sm mt-2">
                    No emails match your current filter.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto mt-5">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-sm text-slate-500 border-b">
                        <th className="py-4 pr-4">Recipient</th>
                        <th className="py-4 pr-4">Subject</th>
                        <th className="py-4 pr-4">Status</th>
                        <th className="py-4 pr-4">Scheduled At</th>
                        <th className="py-4 pr-4">Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredEmails.map((email) => (
                        <tr
                          key={email.id}
                          className="border-b last:border-0 hover:bg-slate-50"
                        >
                          <td className="py-4 pr-4 text-sm text-slate-700">
                            {email.recipientEmail}
                          </td>

                          <td className="py-4 pr-4 text-sm font-medium text-slate-900">
                            {email.subject}
                          </td>

                          <td className="py-4 pr-4">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${getStatusStyle(
                                email.status
                              )}`}
                            >
                              {email.status}
                            </span>
                          </td>

                          <td className="py-4 pr-4 text-sm text-slate-500">
                            {formatDate(email.scheduledAt)}
                          </td>

                          <td className="py-4 pr-4">
                            {email.status === "scheduled" ? (
                              <div className="flex flex-col gap-2 min-w-40">
                                {rescheduleId === email.id ? (
                                  <>
                                    <input
                                      type="datetime-local"
                                      value={newScheduleTime}
                                      onChange={(e) =>
                                        setNewScheduleTime(e.target.value)
                                      }
                                      className="w-full rounded-lg border p-2 text-xs"
                                    />

                                    <div className="flex gap-2">
                                      <button
                                        onClick={() =>
                                          handleReschedule(email.id)
                                        }
                                        disabled={actionLoading === email.id}
                                        className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs text-white disabled:opacity-50"
                                      >
                                        <Check size={14} />
                                        Save
                                      </button>

                                      <button
                                        onClick={() => {
                                          setRescheduleId(null);
                                          setNewScheduleTime("");
                                        }}
                                        className="rounded-lg border px-3 py-2 text-xs text-slate-600"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </>
                                ) : (
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => {
                                        setRescheduleId(email.id);
                                        setNewScheduleTime("");
                                        setActionMessage("");
                                      }}
                                      className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                                    >
                                      Reschedule
                                    </button>

                                    <button
                                      onClick={() => handleCancel(email.id)}
                                      disabled={actionLoading === email.id}
                                      className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-100 disabled:opacity-50"
                                    >
                                      {actionLoading === email.id
                                        ? "Wait..."
                                        : "Cancel"}
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* ======================================
            LEADS SECTION
        ====================================== */}

        {activeSection === "Leads" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-10">
              <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100">
                <div className="flex justify-between">
                  <p className="text-slate-500">Total Leads</p>
                  <Users className="text-indigo-600" />
                </div>

                <h3 className="text-3xl font-bold mt-5">
                  {leadsLoading ? "..." : leads.length}
                </h3>
              </div>

              <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100">
                <div className="flex justify-between">
                  <p className="text-slate-500">CSV Import</p>
                  <FileSpreadsheet className="text-green-600" />
                </div>

                <h3 className="text-xl font-bold mt-5">
                  Lead Management
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Import contacts using CSV files.
                </p>
              </div>
            </div>

            <div className="mt-8 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex flex-wrap items-center justify-between gap-5">
                <div>
                  <h3 className="text-xl font-bold">Upload CSV Leads</h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Upload a CSV file containing name and email columns.
                  </p>
                  <p className="text-xs text-slate-400 mt-2">
                    Maximum file size: 5 MB | Maximum rows: 1000
                  </p>
                </div>

                <label
                  className={`flex items-center gap-2 rounded-xl px-5 py-3 text-white cursor-pointer ${
                    uploadLoading
                      ? "bg-indigo-400 cursor-not-allowed"
                      : "bg-indigo-600 hover:bg-indigo-700"
                  }`}
                >
                  <Upload size={19} />
                  {uploadLoading ? "Uploading..." : "Upload CSV"}

                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvUpload}
                    disabled={uploadLoading}
                    className="hidden"
                  />
                </label>
              </div>

              {leadMessage && (
                <div className="mt-5 rounded-xl bg-green-50 border border-green-200 p-4 text-green-700 flex justify-between items-center gap-3">
                  <span className="text-sm">{leadMessage}</span>
                  <button onClick={() => setLeadMessage("")}>
                    <X size={18} />
                  </button>
                </div>
              )}

              {leadError && (
                <div className="mt-5 rounded-xl bg-red-50 border border-red-200 p-4 text-red-700 flex justify-between items-center gap-3">
                  <span className="text-sm">{leadError}</span>
                  <button onClick={() => setLeadError("")}>
                    <X size={18} />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-8 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold">All Leads</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Manage your imported email contacts.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                  <Search size={17} className="text-slate-400" />
                  <input
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Search leads..."
                    className="outline-none w-40 text-sm"
                  />
                </div>
              </div>

              {leadsLoading ? (
                <div className="py-16 text-center text-slate-500">
                  Loading leads...
                </div>
              ) : filteredLeads.length === 0 ? (
                <div className="py-16 text-center">
                  <Users size={42} className="mx-auto text-slate-300" />
                  <h4 className="font-semibold text-slate-700 mt-4">
                    No leads found
                  </h4>
                  <p className="text-slate-400 text-sm mt-2">
                    Upload a CSV file to add your first leads.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto mt-5">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-sm text-slate-500 border-b">
                        <th className="py-4 pr-4">Name</th>
                        <th className="py-4 pr-4">Email Address</th>
                        <th className="py-4 pr-4">Created At</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredLeads.map((lead) => (
                        <tr
                          key={lead.id}
                          className="border-b last:border-0 hover:bg-slate-50"
                        >
                          <td className="py-4 pr-4 text-sm font-medium text-slate-800">
                            {lead.name || "—"}
                          </td>

                          <td className="py-4 pr-4 text-sm text-slate-600">
                            {lead.email}
                          </td>

                          <td className="py-4 pr-4 text-sm text-slate-500">
                            {formatDate(lead.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* ======================================
            CAMPAIGNS SECTION
        ====================================== */}

        {activeSection === "Campaigns" && (
          <>
            {/* CAMPAIGN SUMMARY */}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-10">
              <div className="rounded-2xl bg-white p-6 border border-slate-100 shadow-sm">
                <div className="flex justify-between">
                  <p className="text-slate-500">Available Leads</p>
                  <Users className="text-indigo-600" />
                </div>

                <h3 className="text-3xl font-bold mt-5">
                  {leadsLoading ? "..." : leads.length}
                </h3>
              </div>

              <div className="rounded-2xl bg-white p-6 border border-slate-100 shadow-sm">
                <div className="flex justify-between">
                  <p className="text-slate-500">Sent Emails</p>
                  <Send className="text-green-600" />
                </div>

                <h3 className="text-3xl font-bold mt-5">
                  {loading ? "..." : stats.sentEmails}
                </h3>
              </div>

              <div className="rounded-2xl bg-white p-6 border border-slate-100 shadow-sm">
                <div className="flex justify-between">
                  <p className="text-slate-500">Queued Emails</p>
                  <Clock className="text-amber-600" />
                </div>

                <h3 className="text-3xl font-bold mt-5">
                  {loading ? "..." : stats.queuedEmails}
                </h3>
              </div>
            </div>

            {/* CREATE CAMPAIGN FORM */}

            <div className="mt-8 max-w-4xl bg-white rounded-2xl border border-slate-100 shadow-sm p-6 md:p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-xl bg-indigo-50">
                  <Megaphone className="text-indigo-600" size={24} />
                </div>

                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    Create Bulk Campaign
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Send one email to all your imported leads.
                  </p>
                </div>
              </div>

              <div className="mb-6 rounded-xl bg-indigo-50 border border-indigo-100 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-indigo-900">
                    Campaign Recipients
                  </p>
                  <p className="text-xs text-indigo-700 mt-1">
                    All uploaded leads will receive this email.
                  </p>
                </div>

                <span className="text-2xl font-bold text-indigo-700">
                  {leadsLoading ? "..." : leads.length}
                </span>
              </div>

              <form onSubmit={handleBulkCampaign} className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Email Subject
                  </label>

                  <input
                    type="text"
                    value={campaignSubject}
                    onChange={(e) => setCampaignSubject(e.target.value)}
                    placeholder="e.g. Welcome to PulseMail"
                    maxLength={200}
                    required
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Email Message
                  </label>

                  <textarea
                    value={campaignBody}
                    onChange={(e) => setCampaignBody(e.target.value)}
                    placeholder="Write your campaign email message..."
                    rows={7}
                    required
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none resize-y focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                {campaignError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
                    {campaignError}
                  </div>
                )}

                {campaignMessage && (
                  <div className="rounded-xl bg-green-50 border border-green-200 p-4 text-sm text-green-700">
                    <div className="flex items-center gap-2 font-semibold">
                      <Check size={18} />
                      {campaignMessage}
                    </div>

                    {campaignResult && (
                      <div className="mt-3 space-y-1 text-sm">
                        <p>Total recipients: {campaignResult.totalLeads}</p>
                        <p>Queued: {campaignResult.queuedCount}</p>
                        <p>Failed: {campaignResult.failedCount}</p>
                        <p className="break-all">
                          Campaign ID: {campaignResult.campaignId}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    campaignLoading ||
                    leadsLoading ||
                    leads.length === 0
                  }
                  className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {campaignLoading ? (
                    <>
                      <Loader2 size={19} className="animate-spin" />
                      Creating Campaign...
                    </>
                  ) : (
                    <>
                      <Send size={19} />
                      Send to All {leads.length} Leads
                    </>
                  )}
                </button>

                {leads.length === 0 && !leadsLoading && (
                  <p className="text-sm text-amber-600">
                    Upload leads from the Leads section before creating a campaign.
                  </p>
                )}
              </form>
            </div>

            {/* ======================================
                CAMPAIGN HISTORY
            ====================================== */}

            <div className="mt-8 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-indigo-50 p-3">
                    <History className="text-indigo-600" size={23} />
                  </div>

                  <div>
                    <h3 className="text-xl font-bold text-slate-900">
                      Campaign History
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">
                      View all your previously created campaigns.
                    </p>
                  </div>
                </div>

                <button
                  onClick={fetchCampaigns}
                  disabled={campaignsLoading}
                  className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={campaignsLoading ? "animate-spin" : ""}
                  />
                  Refresh History
                </button>
              </div>

              {campaignsError && (
                <div className="mt-5 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-center justify-between gap-3">
                  <span>{campaignsError}</span>

                  <button onClick={fetchCampaigns}>
                    <RefreshCw size={17} />
                  </button>
                </div>
              )}

              {campaignsLoading ? (
                <div className="py-16 text-center text-slate-500">
                  <Loader2
                    size={30}
                    className="mx-auto mb-3 animate-spin text-indigo-600"
                  />
                  Loading campaign history...
                </div>
              ) : campaigns.length === 0 ? (
                <div className="py-16 text-center">
                  <History
                    size={42}
                    className="mx-auto text-slate-300"
                  />

                  <h4 className="font-semibold text-slate-700 mt-4">
                    No campaigns found
                  </h4>

                  <p className="text-sm text-slate-400 mt-2">
                    Create your first bulk campaign to see it here.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-slate-500">
                      Total campaigns:{" "}
                      <span className="font-semibold text-slate-800">
                        {campaigns.length}
                      </span>
                    </p>
                  </div>

                  <div className="overflow-x-auto mt-4">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-sm text-slate-500 border-b">
                          <th className="py-4 pr-4">Campaign</th>
                          <th className="py-4 pr-4">Recipients</th>
                          <th className="py-4 pr-4">Sent</th>
                          <th className="py-4 pr-4">Failed</th>
                          <th className="py-4 pr-4">Queued</th>
                          <th className="py-4 pr-4">Status</th>
                          <th className="py-4 pr-4">Created At</th>
                        </tr>
                      </thead>

                      <tbody>
                        {campaigns.map((campaign) => (
                          <tr
                            key={campaign.id}
                            className="border-b last:border-0 hover:bg-slate-50"
                          >
                            <td className="py-4 pr-4">
                              <p className="text-sm font-semibold text-slate-800">
                                {campaign.subject}
                              </p>

                              <p className="text-xs text-slate-400 mt-1 break-all">
                                ID: {campaign.id}
                              </p>
                            </td>

                            <td className="py-4 pr-4 text-sm text-slate-700">
                              {campaign.totalEmails ?? 0}
                            </td>

                            <td className="py-4 pr-4 text-sm font-semibold text-green-600">
                              {campaign.sentCount ?? 0}
                            </td>

                            <td className="py-4 pr-4 text-sm font-semibold text-red-600">
                              {campaign.failedCount ?? 0}
                            </td>

                            <td className="py-4 pr-4 text-sm font-semibold text-amber-600">
                              {campaign.queuedCount ?? 0}
                            </td>

                            <td className="py-4 pr-4">
                              <span
                                className={`inline-block px-3 py-1 rounded-full text-xs font-semibold capitalize ${getStatusStyle(
                                  campaign.status
                                )}`}
                              >
                                {campaign.status.replace("_", " ")}
                              </span>
                            </td>

                            <td className="py-4 pr-4 text-sm text-slate-500 whitespace-nowrap">
                              {formatDate(campaign.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default Dashboard;

