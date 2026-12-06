
import React, { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";

// Convert a title into a URL-friendly slug
function makeSlug(title, year, language) {
  const text = `${year}-${language}-${title}`;

  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Safely convert plain text into HTML paragraphs
function textToHtml(text) {
  return text
    .split(/\n\s*\n/)
    .map(paragraph =>
      `<p>${paragraph
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br />")}</p>`
    )
    .join("");
}

// ADMIN LOGIN
export function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { error: loginError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (loginError) {
      setError(loginError.message);
      setLoading(false);
      return;
    }

    const { data, error: adminError } =
      await supabase.rpc("is_admin");

    if (adminError || !data) {
      await supabase.auth.signOut();
      setError("You are not authorised to access the admin panel.");
      setLoading(false);
      return;
    }

    navigate("/admin", { replace: true });
  }

  return (
    <div className="admin-page">
      <div className="admin-card">
        <div className="admin-logo">✿</div>
        <h1>Dola Yatra</h1>
        <p>Private Administrator Login</p>

        <form onSubmit={handleLogin}>
          <label>Email address</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />

          <label>Password</label>
          <div style={{ position: "relative" }}>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              style={{ paddingRight: "76px" }}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(previous => !previous)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              style={{
                position: "absolute",
                right: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "auto",
                padding: "5px 8px",
                margin: 0,
                background: "transparent",
                color: "#6b5265",
                border: "none",
                boxShadow: "none",
                cursor: "pointer",
                fontSize: "13px"
              }}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          <div style={{ textAlign: "right", margin: "8px 0 14px" }}>
            <Link to="/admin/forgot-password">Forgot Password?</Link>
          </div>

          {error && <div className="admin-error">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? "Checking..." : "Sign in"}
          </button>
        </form>

        <Link to="/">← Return to Our Heritage website</Link>
      </div>
    </div>
  );
}

// REQUEST A PASSWORD RESET EMAIL
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleResetRequest(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const redirectTo = `${window.location.origin}/admin/reset-password`;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email,
      { redirectTo }
    );

    if (resetError) {
      setError(resetError.message);
    } else {
      setMessage("If an account exists for this email, a password-reset link has been sent. Please check your inbox and spam folder.");
    }

    setLoading(false);
  }

  return (
    <div className="admin-page">
      <div className="admin-card">
        <div className="admin-logo">✿</div>
        <h1>Reset Password</h1>
        <p>Enter the email address linked to your administrator account.</p>

        <form onSubmit={handleResetRequest}>
          <label>Email address</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Enter your admin email"
            required
          />

          {error && <div className="admin-error">{error}</div>}
          {message && <div className="admin-success">{message}</div>}

          <button type="submit" disabled={loading}>
            {loading ? "Sending..." : "Send reset link"}
          </button>
        </form>

        <Link to="/admin/login">← Back to admin login</Link>
      </div>
    </div>
  );
}

// SET A NEW PASSWORD AFTER OPENING THE EMAIL LINK
export function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function checkRecoverySession() {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!active) return;

      if (sessionError || !data.session) {
        setError("This password-reset link is invalid or has expired. Please request a new one.");
        setLoading(false);
        return;
      }

      setReady(true);
      setLoading(false);
    }

    checkRecoverySession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;
        if (event === "PASSWORD_RECOVERY" && session) {
          setReady(true);
          setLoading(false);
          setError("");
        }
      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handlePasswordUpdate(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Please use at least 8 characters for your new password.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({
      password
    });

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    setMessage("Your password has been updated. You can now sign in with your new password.");
    setSaving(false);
    setTimeout(() => navigate("/admin/login", { replace: true }), 1800);
  }

  return (
    <div className="admin-page">
      <div className="admin-card">
        <div className="admin-logo">✿</div>
        <h1>Set New Password</h1>
        {loading ? (
          <p>Verifying your password-reset link...</p>
        ) : ready ? (
          <form onSubmit={handlePasswordUpdate}>
            <label>New password</label>
            <div style={{ position: "relative" }}>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                autoComplete="new-password"
                style={{ paddingRight: "76px" }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(previous => !previous)}
                aria-label={showPassword ? "Hide new password" : "Show new password"}
                aria-pressed={showPassword}
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "auto",
                  padding: "5px 8px",
                  margin: 0,
                  background: "transparent",
                  color: "#6b5265",
                  border: "none",
                  boxShadow: "none",
                  cursor: "pointer",
                  fontSize: "13px"
                }}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <label>Confirm new password</label>
            <div style={{ position: "relative" }}>
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Enter the new password again"
                minLength={8}
                autoComplete="new-password"
                style={{ paddingRight: "76px" }}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(previous => !previous)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                aria-pressed={showConfirmPassword}
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "auto",
                  padding: "5px 8px",
                  margin: 0,
                  background: "transparent",
                  color: "#6b5265",
                  border: "none",
                  boxShadow: "none",
                  cursor: "pointer",
                  fontSize: "13px"
                }}
              >
                {showConfirmPassword ? "Hide" : "Show"}
              </button>
            </div>

            {error && <div className="admin-error">{error}</div>}
            {message && <div className="admin-success">{message}</div>}

            <button type="submit" disabled={saving}>
              {saving ? "Updating..." : "Update password"}
            </button>
          </form>
        ) : (
          <>
            {error && <div className="admin-error">{error}</div>}
            <Link to="/admin/forgot-password">Request another reset link</Link>
          </>
        )}
        <p><Link to="/admin/login">← Back to admin login</Link></p>
      </div>
    </div>
  );
}

// PROTECTED ADMIN ROUTE
export function AdminGate({ children }) {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;

    async function checkAdmin(session) {
      if (!session) {
        if (active) setStatus("denied");
        return;
      }

      const { data, error } = await supabase.rpc("is_admin");

      if (active) {
        setStatus(!error && data === true ? "allowed" : "denied");
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      checkAdmin(data.session);
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        checkAdmin(session);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (status === "loading") {
    return <div className="admin-loading">Checking administrator access...</div>;
  }

  if (status === "denied") {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

// ADMIN DASHBOARD


export function AdminDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    photos: 0,
    videos: 0,
    published: 0,
    drafts: 0,
    totalStories: 0,
    archiveYears: 0,
    storageBytes: 0
  });

  const [yearStats, setYearStats] = useState([]);
  const [recentUploads, setRecentUploads] = useState([]);
  const [selectedYear, setSelectedYear] = useState("all");
  const [loadingStats, setLoadingStats] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  async function loadDashboardStats() {
    setLoadingStats(true);
    setDashboardError("");

    const { data: postsData, error: postsError } = await supabase
      .from("posts")
      .select("id, title, year, status");

    if (postsError) {
      setDashboardError(postsError.message);
      setLoadingStats(false);
      return;
    }

    const { data: mediaData, error: mediaError } = await supabase
      .from("media")
      .select("id, post_id, media_type, alt_text, created_at, url, bytes")
      .order("created_at", { ascending: false });

    if (mediaError) {
      setDashboardError(mediaError.message);
      setLoadingStats(false);
      return;
    }

    const posts = postsData || [];
    const media = mediaData || [];

    const postMap = new Map(posts.map(post => [post.id, post]));

    const yearMap = {};

    media.forEach(item => {
      const post = postMap.get(item.post_id);
      if (!post?.year) return;

      const year = String(post.year);

      if (!yearMap[year]) {
        yearMap[year] = {
          year,
          photos: 0,
          videos: 0,
          storageBytes: 0
        };
      }

      if (item.media_type === "image") {
        yearMap[year].photos++;
      }

      if (item.media_type === "video") {
        yearMap[year].videos++;
      }

      yearMap[year].storageBytes += Number(item.bytes) || 0;
    });

    const years = Object.values(yearMap).sort(
      (a, b) => Number(b.year) - Number(a.year)
    );

    const published = posts.filter(
      post => post.status === "published"
    ).length;

    const drafts = posts.filter(
      post => post.status === "draft"
    ).length;

    const latest = media.slice(0, 5).map(item => {
      const post = postMap.get(item.post_id);

      return {
        ...item,
        year: post?.year || "Unknown",
        storyTitle: post?.title || "Unknown story"
      };
    });

    setStats({
      photos: media.filter(item => item.media_type === "image").length,
      videos: media.filter(item => item.media_type === "video").length,
      published,
      drafts,
      totalStories: posts.length,
      archiveYears: years.length,
      storageBytes: media.reduce(
        (sum, item) => sum + (Number(item.bytes) || 0),
        0
      )
    });

    setYearStats(years);
    setRecentUploads(latest);
    setLoadingStats(false);
  }

  useEffect(() => {
    loadDashboardStats();
  }, []);

  const filteredMediaStats = selectedYear === "all"
    ? stats
    : yearStats.find(item => item.year === selectedYear) || {
        photos: 0,
        videos: 0,
        storageBytes: 0
      };

  const totalFilteredMedia =
    filteredMediaStats.photos + filteredMediaStats.videos;

  const photoPercentage = totalFilteredMedia
    ? (filteredMediaStats.photos / totalFilteredMedia) * 100
    : 0;

  const videoPercentage = totalFilteredMedia
    ? (filteredMediaStats.videos / totalFilteredMedia) * 100
    : 0;

  const maxYearTotal = Math.max(
    1,
    ...yearStats.map(item => item.photos + item.videos)
  );

  const formatBytes = bytes => {
    const value = Number(bytes) || 0;

    if (value === 0) return "0 MB";

    const gb = value / (1024 ** 3);

    if (gb >= 1) return `${gb.toFixed(2)} GB`;

    return `${(value / (1024 ** 2)).toFixed(2)} MB`;
  };

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="admin-dashboard">
      <header>
        <h1>✿ Dola Yatra Admin</h1>

        <div className="admin-header-actions">
          <button onClick={loadDashboardStats} disabled={loadingStats}>
            🔄 Refresh
          </button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <main>
        <h2>Welcome to your Admin Dashboard!</h2>
        <p>Your Dola Yatra archive analytics centre.</p>

        {dashboardError && (
          <div className="admin-error">{dashboardError}</div>
        )}

        {loadingStats ? (
          <p>Loading analytics...</p>
        ) : (
          <>
            <section className="dashboard-analytics">
              <h2>📊 Archive Overview</h2>

              <div className="dashboard-stats-grid">
                <div className="dashboard-stat-card">
                  <span>📸</span>
                  <h3>{stats.photos}</h3>
                  <p>Total Photographs</p>
                </div>

                <div className="dashboard-stat-card">
                  <span>🎥</span>
                  <h3>{stats.videos}</h3>
                  <p>Total Videos</p>
                </div>

                <div className="dashboard-stat-card">
                  <span>📝</span>
                  <h3>{stats.published}</h3>
                  <p>Published Stories</p>
                </div>

                <div className="dashboard-stat-card">
                  <span>📄</span>
                  <h3>{stats.drafts}</h3>
                  <p>Draft Stories</p>
                </div>

                <div className="dashboard-stat-card">
                  <span>📚</span>
                  <h3>{stats.totalStories}</h3>
                  <p>Total Stories</p>
                </div>

                <div className="dashboard-stat-card">
                  <span>📅</span>
                  <h3>{stats.archiveYears}</h3>
                  <p>Years with Media</p>
                </div>
              </div>
            </section>

            <section className="dashboard-analytics">
              <div className="analytics-heading">
                <div>
                  <h2>📈 Visual Media Analytics</h2>
                  <p>Explore your archive by celebration year.</p>
                </div>

                <select
                  value={selectedYear}
                  onChange={e => setSelectedYear(e.target.value)}
                  aria-label="Filter analytics by year"
                >
                  <option value="all">All years</option>
                  {yearStats.map(item => (
                    <option key={item.year} value={item.year}>
                      {item.year}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dashboard-chart-grid">
                <div className="dashboard-chart-card">
                  <h3>
                    {selectedYear === "all"
                      ? "Media Distribution — All Years"
                      : `Media Distribution — ${selectedYear}`}
                  </h3>

                  {totalFilteredMedia === 0 ? (
                    <p>No media available for this selection.</p>
                  ) : (
                    <>
                      <div
                        className="dashboard-pie-chart"
                        style={{
                          background: `conic-gradient(
                            #24945d 0% ${photoPercentage}%,
                            #e9a23b ${photoPercentage}% 100%
                          )`
                        }}
                      >
                        <div className="dashboard-pie-hole">
                          <strong>{totalFilteredMedia}</strong>
                          <span>Media files</span>
                        </div>
                      </div>

                      <div className="dashboard-chart-legend">
                        <span>
                          <i className="legend-photo" />
                          Photographs: {filteredMediaStats.photos}
                        </span>
                        <span>
                          <i className="legend-video" />
                          Videos: {filteredMediaStats.videos}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="dashboard-chart-card">
                  <h3>📅 Year-wise Media Comparison</h3>

                  {yearStats.length === 0 ? (
                    <p>No year-wise data available.</p>
                  ) : (
                    <div className="year-chart-list">
                      {yearStats.map(item => {
                        const total = item.photos + item.videos;

                        return (
                          <div className="year-chart-row" key={item.year}>
                            <strong>{item.year}</strong>

                            <div className="year-chart-bars">
                              <div
                                className="year-chart-photos"
                                style={{
                                  width: `${(item.photos / maxYearTotal) * 100}%`
                                }}
                                title={`${item.photos} photographs`}
                              />

                              <div
                                className="year-chart-videos"
                                style={{
                                  width: `${(item.videos / maxYearTotal) * 100}%`
                                }}
                                title={`${item.videos} videos`}
                              />
                            </div>

                            <span>{total}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="dashboard-chart-legend">
                    <span>
                      <i className="legend-photo" />
                      Photographs
                    </span>
                    <span>
                      <i className="legend-video" />
                      Videos
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="dashboard-analytics">
              <h2>💾 Cloudinary Storage Usage</h2>

              <div className="dashboard-storage-card">
                <span>Recorded media size</span>
                <strong>
                  {formatBytes(
                    selectedYear === "all"
                      ? stats.storageBytes
                      : filteredMediaStats.storageBytes
                  )}
                </strong>
                <p>
                  {selectedYear === "all"
                    ? "Across all archive years"
                    : `For the ${selectedYear} archive`}
                </p>
                <small>
                  Storage totals include only files whose byte sizes have
                  been saved in the database.
                </small>
              </div>
            </section>

            <section className="dashboard-analytics">
              <h2>📅 Year-wise Media Statistics</h2>

              {yearStats.length === 0 ? (
                <p>No media statistics available yet.</p>
              ) : (
                <div className="dashboard-table-wrapper">
                  <table className="dashboard-table">
                    <thead>
                      <tr>
                        <th>Year</th>
                        <th>📸 Photos</th>
                        <th>🎥 Videos</th>
                        <th>Total</th>
                        <th>Storage</th>
                        <th>Manage</th>
                      </tr>
                    </thead>

                    <tbody>
                      {yearStats.map(item => (
                        <tr key={item.year}>
                          <td>{item.year}</td>
                          <td>{item.photos}</td>
                          <td>{item.videos}</td>
                          <td>{item.photos + item.videos}</td>
                          <td>{formatBytes(item.storageBytes)}</td>
                          <td>
                            <Link to={`/gallery/${item.year}`}>
                              View Gallery
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="dashboard-analytics">
              <h2>🕒 Recent Uploads</h2>

              {recentUploads.length === 0 ? (
                <p>No media uploaded yet.</p>
              ) : (
                <div className="dashboard-recent-list">
                  {recentUploads.map(item => (
                    <div className="dashboard-recent-item" key={item.id}>
                      <div>
                        <strong>
                          {item.media_type === "image" ? "📸" : "🎥"}{" "}
                          {item.alt_text || "Untitled media"}
                        </strong>
                        <p>{item.storyTitle} · {item.year}</p>
                        <small>
                          {item.created_at
                            ? new Date(item.created_at).toLocaleString()
                            : "Date unavailable"}
                        </small>
                      </div>

                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <section>
          <h2>⚙️ Manage Your Archive</h2>

          <div className="admin-dashboard-grid">
            <Link to="/admin/stories" className="admin-feature">
              <h3>📝 Stories</h3>
              <p>Create, edit and publish celebration stories.</p>
              <strong>Manage stories →</strong>
            </Link>

            <Link to="/admin/media" className="admin-feature">
              <h3>📸 Photographs & Videos</h3>
              <p>Upload and manage your yearly celebration media.</p>
              <strong>Manage media →</strong>
            </Link>

            <Link to="/admin/winners" className="admin-feature">
              <h3>🏆 Winners & Achievements</h3>
              <p>Manage quiz and drawing competition winners.</p>
              <strong>Manage winners →</strong>
            </Link>

            <Link to="/admin/family" className="admin-feature">
              <h3>🌳 Khilar Family Genealogy</h3>
              <p>Add family members, connect parents and preserve ancestral records.</p>
              <strong>Manage family tree →</strong>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}



function StoryRichEditor({ value, onChange }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Highlight,
      TextStyle,
      Color,
    ],
    content: value || "",
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: "story-rich-editor-content",
        spellcheck: "true",
      },
    },
  });

  useEffect(() => {
    if (editor && editor.getHTML() !== (value || "")) {
      editor.commands.setContent(value || "", {
        emitUpdate: false,
      });
    }
  }, [value, editor]);

  if (!editor) return <p>Loading editor...</p>;

  const tools = [
    {
      label: "H1",
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      active: editor.isActive("heading", { level: 1 }),
    },
    {
      label: "H2",
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      active: editor.isActive("heading", { level: 2 }),
    },
    {
      label: "H3",
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      active: editor.isActive("heading", { level: 3 }),
    },
    {
      label: "B",
      action: () => editor.chain().focus().toggleBold().run(),
      active: editor.isActive("bold"),
    },
    {
      label: "I",
      action: () => editor.chain().focus().toggleItalic().run(),
      active: editor.isActive("italic"),
    },
    {
      label: "U",
      action: () => editor.chain().focus().toggleUnderline().run(),
      active: editor.isActive("underline"),
    },
    {
      label: "• List",
      action: () => editor.chain().focus().toggleBulletList().run(),
      active: editor.isActive("bulletList"),
    },
    {
      label: "1. List",
      action: () => editor.chain().focus().toggleOrderedList().run(),
      active: editor.isActive("orderedList"),
    },
    {
      label: "Quote",
      action: () => editor.chain().focus().toggleBlockquote().run(),
      active: editor.isActive("blockquote"),
    },
    {
      label: "Highlight",
      action: () => editor.chain().focus().toggleHighlight().run(),
      active: editor.isActive("highlight"),
    },
  ];

  return (
    <div className="story-rich-editor">
      <div className="story-editor-toolbar">
        {tools.map(tool => (
          <button
            key={tool.label}
            type="button"
            className={tool.active ? "active" : ""}
            onClick={tool.action}
            title={tool.label}
          >
            {tool.label}
          </button>
        ))}

        <label className="story-color-picker" title="Text colour">
          <span>A</span>
          <input
            type="color"
            defaultValue="#8e3c75"
            onChange={e =>
              editor.chain().focus().setColor(e.target.value).run()
            }
          />
        </label>

        <button
          type="button"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          Clear format
        </button>
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}



// STORY MANAGER
export function AdminStories() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const emptyForm = {
    id: null,
    title: "",
    year: new Date().getFullYear(),
    language: "english",
    content: "",
    status: "draft"
  };

  const [form, setForm] = useState(emptyForm);

  async function loadPosts() {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setPosts(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadPosts();
  }, []);

  function updateField(field, value) {
    setForm(previous => ({ ...previous, [field]: value }));
  }

  function startNewPost() {
    setForm(emptyForm);
    setError("");
    setMessage("");
    window.scrollTo(0, 0);
  }

  function editPost(post) {
    setForm({
      id: post.id,
      title: post.title || "",
      year: post.year || new Date().getFullYear(),
      language: post.language || "english",
      content: post.content_html || "",
      status: post.status || "draft"
    });

    setError("");
    setMessage("");
    window.scrollTo(0, 0);
  }

  async function savePost(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    const slug = makeSlug(form.title, form.year, form.language);

    const postData = {
      title: form.title.trim(),
      slug,
      year: Number(form.year),
      language: form.language,
      kind: "story",
      content_html: form.content,
      status: form.status,
      published_at:
        form.status === "published"
          ? new Date().toISOString()
          : null,
      updated_at: new Date().toISOString()
    };

    let result;

    if (form.id) {
      result = await supabase
        .from("posts")
        .update(postData)
        .eq("id", form.id);
    } else {
      result = await supabase
        .from("posts")
        .insert(postData);
    }

    if (result.error) {
      setError(result.error.message);
    } else {
      setMessage(
        form.status === "published"
          ? "Story published successfully!"
          : "Draft saved successfully!"
      );

      setForm(emptyForm);
      await loadPosts();
    }

    setSaving(false);
  }

  async function deletePost(post) {
    const confirmed = window.confirm(
      `Delete "${post.title}" permanently?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("posts")
      .delete()
      .eq("id", post.id);

    if (error) {
      setError(error.message);
    } else {
      setMessage("Story deleted successfully.");
      await loadPosts();
    }
  }

  return (
    <div className="admin-dashboard admin-stories">
      <header>
        <h1>✿ Story Manager</h1>
        <div className="admin-header-actions">
          <Link to="/admin">Dashboard</Link>
          <button onClick={startNewPost}>+ New story</button>
        </div>
      </header>

      <main>
        <section className="story-editor">
          <h2>{form.id ? "Edit story" : "Create a new story"}</h2>
          <p>Preserve your Dola Yatra celebrations, year by year.</p>

          <form onSubmit={savePost}>
            <label>Story title</label>
            <input
              value={form.title}
              onChange={e => updateField("title", e.target.value)}
              placeholder="Example: Dola Yatra 2027"
              required
            />

            <div className="story-form-row">
              <div>
                <label>Celebration year</label>
                <input
                  type="number"
                  min="2018"
                  max="2100"
                  value={form.year}
                  onChange={e => updateField("year", e.target.value)}
                  required
                />
              </div>

              <div>
                <label>Language</label>
                <select
                  value={form.language}
                  onChange={e => updateField("language", e.target.value)}
                >
                  <option value="english">English</option>
                  <option value="odia">Odia (ଓଡ଼ିଆ)</option>
                </select>
              </div>
            </div>

            <label>Celebration memories</label>

            <StoryRichEditor
              value={form.content}
              onChange={value => updateField("content", value)}
            />

            <label>Publishing status</label>
            <select
              value={form.status}
              onChange={e => updateField("status", e.target.value)}
            >
              <option value="draft">Save as draft</option>
              <option value="published">Publish story</option>
            </select>

            {error && <div className="admin-error">{error}</div>}
            {message && <div className="admin-success">{message}</div>}

            <div className="story-form-actions">
              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : form.status === "published"
                    ? "Publish story"
                    : "Save draft"}
              </button>

              <button
                type="button"
                className="admin-secondary-button"
                onClick={startNewPost}
              >
                Clear form
              </button>
            </div>
          </form>
        </section>

        <section className="story-list">
          <h2>Existing stories ({posts.length})</h2>

          {loading && <p>Loading stories...</p>}

          {!loading && posts.length === 0 && (
            <p>No stories have been added yet.</p>
          )}

          {posts.map(post => (
            <article className="story-list-item" key={post.id}>
              <div>
                <span>
                  {post.year || "No year"} · {post.language} · {post.status}
                </span>
                <h3>{post.title}</h3>
              </div>

              <div className="story-item-actions">
                <button onClick={() => editPost(post)}>Edit</button>
                <button
                  className="admin-delete-button"
                  onClick={() => deletePost(post)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
