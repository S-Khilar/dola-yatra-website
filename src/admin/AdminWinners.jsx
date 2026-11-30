
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

// Upload a file to Cloudinary with progress tracking.
function uploadToCloudinary(url, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("POST", url);

    xhr.upload.onprogress = event => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let response;

      try {
        response = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error("Invalid Cloudinary response."));
        return;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(response);
      } else {
        reject(new Error(
          response.error?.message || "Cloudinary upload failed."
        ));
      }
    };

    xhr.onerror = () => reject(new Error("Network error."));
    xhr.send(formData);
  });
}

// Generate a secure upload signature through Supabase.
async function uploadFile(file, year, resourceType, setProgress) {
  const { data, error } = await supabase.functions.invoke(
    "cloudinary-signature",
    {
      body: {
        year: Number(year),
        resourceType
      }
    }
  );

  if (error) throw new Error(error.message);
  if (!data?.signature) {
    throw new Error(data?.error || "Could not generate upload signature.");
  }

  const formData = new FormData();

  formData.append("file", file);
  formData.append("api_key", data.apiKey);
  formData.append("timestamp", String(data.timestamp));
  formData.append("signature", data.signature);
  formData.append("folder", data.folder);

  const uploadUrl =
    `https://api.cloudinary.com/v1_1/${data.cloudName}/${resourceType}/upload`;

  return uploadToCloudinary(uploadUrl, formData, setProgress);
}

export default function AdminWinners() {
  const [winners, setWinners] = useState([]);
  const [papers, setPapers] = useState([]);

  const [year, setYear] = useState("2026");
  const [competition, setCompetition] = useState("Quiz Competition");
  const [winnerCategory, setWinnerCategory] = useState("Senior");
  const [winnerName, setWinnerName] = useState("");
  const [details, setDetails] = useState("");
  const [winnerPhoto, setWinnerPhoto] = useState(null);

  const [paperTitle, setPaperTitle] = useState("");
  const [paperCategory, setPaperCategory] = useState("Junior");
  const [paperFile, setPaperFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    const [winnerResult, paperResult] = await Promise.all([
      supabase
        .from("winners")
        .select("*")
        .order("year", { ascending: false }),

      supabase
        .from("quiz_papers")
        .select("*")
        .order("year", { ascending: false })
    ]);

    if (winnerResult.error) {
      setError(winnerResult.error.message);
    } else {
      setWinners(winnerResult.data || []);
    }

    if (paperResult.error) {
      setError(previous =>
        previous
          ? `${previous}\n${paperResult.error.message}`
          : paperResult.error.message
      );
    } else {
      setPapers(paperResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  // Add a competition winner.
  async function addWinner(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!winnerName.trim()) {
      setError("Please enter the winner's name.");
      return;
    }

    // Allow only one first-place winner in each category per competition/year.
    const { data: existingWinner, error: checkWinnerError } = await supabase
      .from("winners")
      .select("id")
      .eq("year", Number(year))
      .eq("competition_name", competition)
      .eq("category", winnerCategory)
      .maybeSingle();

    if (checkWinnerError) {
      setError(checkWinnerError.message);
      return;
    }

    if (existingWinner) {
      setError(`A ${winnerCategory} ${competition} winner is already saved for ${year}. Delete the old record before replacing it.`);
      return;
    }

    if (!winnerPhoto) {
      setError("Please select the winner's photograph.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(
      winnerPhoto.type
    )) {
      setError("Winner photo must be JPG, PNG or WebP.");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const uploadedPhoto = await uploadFile(
        winnerPhoto,
        year,
        "image",
        setProgress
      );

      const { error: databaseError } = await supabase
        .from("winners")
        .insert({
          year: Number(year),
          competition_name: competition,
          category: winnerCategory,
          winner_name: winnerName.trim(),
          position: "First Place",
          photo_url: uploadedPhoto.secure_url,
          details: details.trim() || null
        });

      if (databaseError) throw databaseError;

      setMessage("Winner added successfully! 🏆");
      setWinnerName("");
      setDetails("");
      setWinnerPhoto(null);

      await loadData();
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
    }
  }

  // Upload a quiz question paper.
  async function addPaper(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const { data: existingPaper, error: checkError } = await supabase
    .from("quiz_papers")
    .select("id")
    .eq("year", Number(year))
    .eq("category", paperCategory)
    .maybeSingle();

    if (checkError) {
        setError(checkError.message);
        return;
    }

    if (existingPaper) {
        setError(`${paperCategory} question paper already exists for ${year}.`);
        return;
    }

    
    if (!paperFile) {
      setError("Please select a question paper.");
      return;
    }

    const isPDF = paperFile.type === "application/pdf";
    const isImage = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ].includes(paperFile.type);

    if (!isPDF && !isImage) {
      setError("Only PDF, JPG, PNG and WebP files are supported.");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      // Use raw for both PDF and image question papers.
      const uploadedFile = await uploadFile(
        paperFile,
        year,
        "raw",
        setProgress
      );

      const { error: databaseError } = await supabase
        .from("quiz_papers")
        .insert({
          year: Number(year),
          category: paperCategory,
          title: paperTitle.trim(),
          file_url: uploadedFile.secure_url,
          file_type: isPDF ? "pdf" : "image",
          original_filename: paperFile.name
        });

      if (databaseError) throw databaseError;

      setMessage("Quiz question paper uploaded successfully! 📚");
      setPaperTitle("");
      setPaperFile(null);

      await loadData();
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
    }
  }

  // Delete a winner record.
  async function deleteWinner(item) {
    if (!window.confirm(`Delete ${item.winner_name}?`)) return;

    const { error: deleteError } = await supabase
      .from("winners")
      .delete()
      .eq("id", item.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Winner record deleted.");
    await loadData();
  }

  // Delete a question paper record.
  async function deletePaper(item) {
    if (!window.confirm(`Delete ${item.title}?`)) return;

    const { error: deleteError } = await supabase
      .from("quiz_papers")
      .delete()
      .eq("id", item.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Question paper record deleted.");
    await loadData();
  }

  return (
    <div className="admin-dashboard">
      <header>
        <h1>🏆 Winners Manager</h1>
        <div className="admin-header-actions">
          <Link to="/admin">Dashboard</Link>
          <Link to="/winners">View Winners Page</Link>
        </div>
      </header>

      <main>
        <section className="story-editor">
          <h2>🏆 Add Competition Winner</h2>

          <form onSubmit={addWinner}>
            <label>Celebration year</label>
            <input
              type="number"
              min="2018"
              max="2100"
              value={year}
              onChange={e => setYear(e.target.value)}
              required
            />

            <label>Competition</label>
            <select
              value={competition}
              onChange={e => setCompetition(e.target.value)}
            >
              <option value="Quiz Competition">Quiz Competition</option>
              <option value="Drawing Competition">Drawing Competition</option>
            </select>

            <label>Winner category</label>
            <select
              value={winnerCategory}
              onChange={e => setWinnerCategory(e.target.value)}
              required
            >
              <option value="Senior">Senior</option>
              <option value="Junior">Junior</option>
            </select>

            <p>Each combination has one First Place winner per year.</p>

            <label>Winner name</label>
            <input
              value={winnerName}
              onChange={e => setWinnerName(e.target.value)}
              placeholder="Enter winner's name"
              required
            />

            <label>Winner photograph (JPG, PNG or WebP)</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={e =>
                setWinnerPhoto(e.target.files?.[0] || null)
              }
              required
            />

            <label>Achievement details (optional)</label>
            <textarea
              value={details}
              onChange={e => setDetails(e.target.value)}
              placeholder="Add achievement details"
            />

            <button type="submit" disabled={uploading}>
              {uploading ? "Uploading..." : "Add Winner"}
            </button>
          </form>
        </section>

        <section className="story-editor">
          <h2>📚 Upload Quiz Question Paper</h2>
          <p>Upload one Junior and one Senior question paper for each celebration year.</p>

          <form onSubmit={addPaper}>
            <label>Celebration year</label>
            <input
              type="number"
              min="2018"
              max="2100"
              value={year}
              onChange={e => setYear(e.target.value)}
              required
            />

            <label>Question paper category</label>
            <select
              value={paperCategory}
              onChange={e => setPaperCategory(e.target.value)}
              required
            >
              <option value="Junior">Junior</option>
              <option value="Senior">Senior</option>
            </select>

            <label>Question paper title</label>
            <input
              value={paperTitle}
              onChange={e => setPaperTitle(e.target.value)}
              placeholder="Example: Dola Yatra Quiz 2025"
              required
            />

            <label>Select question paper (PDF or image)</label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={e =>
                setPaperFile(e.target.files?.[0] || null)
              }
              required
            />

            <button type="submit" disabled={uploading}>
              {uploading ? "Uploading..." : "Upload Question Paper"}
            </button>
          </form>
        </section>

        {uploading && (
          <section className="story-editor">
            <h3>Upload progress: {progress}%</h3>
            <progress value={progress} max="100" />
          </section>
        )}

        {error && <div className="admin-error">{error}</div>}
        {message && <div className="admin-success">{message}</div>}

        <section className="story-list">
          <h2>Existing Winners ({winners.length})</h2>

          {loading && <p>Loading winners...</p>}

          {!loading && winners.map(item => (
            <article className="story-list-item" key={item.id}>
              <div>
                <strong>{item.year} · {item.category || "Category not set"} · {item.competition_name}</strong>
                <h3>🥇 {item.winner_name}</h3>
                {item.photo_url && (
                  <img
                    src={item.photo_url}
                    alt={item.winner_name}
                    style={{ width: 110, borderRadius: 8 }}
                  />
                )}
                {item.details && <p>{item.details}</p>}
              </div>

              <button
                className="admin-delete-button"
                onClick={() => deleteWinner(item)}
              >
                Delete
              </button>
            </article>
          ))}
        </section>

        <section className="story-list">
          <h2>Quiz Question Papers ({papers.length})</h2>

          {!loading && papers.map(item => (
            <article className="story-list-item" key={item.id}>
              <div>
                <strong>{item.year} · {item.category || "Category not set"} · {item.file_type.toUpperCase()}</strong>
                <h3>{item.title}</h3>
                <p>{item.original_filename}</p>
                <div className="admin-header-actions">
                  <a href={item.file_url} target="_blank" rel="noreferrer">
                    View paper ↗
                  </a>
                  <a
                    href={item.file_url.replace("/upload/", "/upload/fl_attachment/")}
                    target="_blank"
                    rel="noreferrer"
                    download={item.original_filename}
                  >
                    Download paper ↓
                  </a>
                </div>
              </div>

              <button
                className="admin-delete-button"
                onClick={() => deletePaper(item)}
              >
                Delete
              </button>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
