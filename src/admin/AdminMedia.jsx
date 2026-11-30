
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";


function uploadToCloudinary(url, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("POST", url);

    xhr.upload.onprogress = event => {
      if (event.lengthComputable) {
        onProgress(event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      let response;

      try {
        response = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error("Invalid response from Cloudinary."));
        return;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(response);
      } else {
        reject(
          new Error(
            response.error?.message || `Cloudinary error: ${xhr.status}`
          )
        );
      }
    };

    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.onabort = () => reject(new Error("Upload was cancelled."));

    xhr.send(formData);
  });
}


export default function AdminMedia() {
  const [posts, setPosts] = useState([]);
  const [media, setMedia] = useState([]);
  const [postId, setPostId] = useState("");
  const [mediaType, setMediaType] = useState("image");
  const [files, setFiles] = useState([]);
  const [altText, setAltText] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploadProgress, setUploadProgress] = useState([]);
  const [overallProgress, setOverallProgress] = useState({
  loaded: 0,
  total: 0,
  percent: 0,
  currentFile: "",
  status: ""
  });
  const [previewItem, setPreviewItem] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    const { data: postData, error: postError } = await supabase
      .from("posts")
      .select("id, title, year, language, status")
      .order("year", { ascending: false });

    if (postError) {
      setError(postError.message);
      setLoading(false);
      return;
    }

    const { data: mediaData, error: mediaError } = await supabase
      .from("media")
      .select("*")
      .order("sort_order", { ascending: true });

    if (mediaError) {
      setError(mediaError.message);
    } else {
      setMedia(mediaData || []);
    }

    setPosts(postData || []);

    if (postData?.length) {
      setPostId(previous =>
        previous || postData[0].id
      );
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const selectedPost = posts.find(post => post.id === postId);

  
  async function uploadMedia(e) {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!selectedPost) {
      setError("Please select a celebration story.");
      return;
    }

    if (!files.length) {
      setError("Please select at least one file.");
      return;
    }

    const year = Number(selectedPost.year);

    if (!Number.isInteger(year) || year < 2018 || year > 2100) {
      setError("The selected story has an invalid celebration year.");
      return;
    }

    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

    setUploading(true);

    setOverallProgress({
      loaded: 0,
      total: totalBytes,
      percent: 0,
      currentFile: "",
      status: "Preparing upload..."
    });

    setUploadProgress(
      files.map(file => ({
        name: file.name,
        loaded: 0,
        total: file.size,
        percent: 0,
        status: "Waiting"
      }))
    );

    let successful = 0;
    let completedBytes = 0;
    const failures = [];

    for (let index = 0; index < files.length; index++) {
      const file = files[index];

      try {
        setUploadProgress(previous =>
          previous.map((item, i) =>
            i === index ? { ...item, status: "Generating signature..." } : item
          )
        );

        setOverallProgress(previous => ({
          ...previous,
          currentFile: file.name,
          status: "Preparing Cloudinary upload..."
        }));

        // Request a fresh signature for each file.
        const { data: signatureData, error: signatureError } =
          await supabase.functions.invoke("cloudinary-signature", {
            body: {
              year,
              resourceType: mediaType
            }
          });

        if (signatureError) {
          throw new Error(signatureError.message);
        }

        if (!signatureData?.signature) {
          throw new Error(
            signatureData?.error || "Could not generate upload signature."
          );
        }

        // Prepare Cloudinary upload.
        const formData = new FormData();

        formData.append("file", file);
        formData.append("api_key", signatureData.apiKey);
        formData.append("timestamp", String(signatureData.timestamp));
        formData.append("signature", signatureData.signature);
        formData.append("folder", signatureData.folder);

        const uploadUrl =
          `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/${mediaType}/upload`;

        setUploadProgress(previous =>
          previous.map((item, i) =>
            i === index ? { ...item, status: "Uploading..." } : item
          )
        );

        setOverallProgress(previous => ({
          ...previous,
          currentFile: file.name,
          status: "Uploading to Cloudinary..."
        }));

        // Upload with real-time progress tracking.
        const cloudinaryData = await uploadToCloudinary(
          uploadUrl,
          formData,
          (loaded, total) => {
            const filePercent = Math.round((loaded / total) * 100);
            const overallLoaded = completedBytes + loaded;

            setUploadProgress(previous =>
              previous.map((item, i) =>
                i === index
                  ? {
                      ...item,
                      loaded,
                      total,
                      percent: filePercent,
                      status: "Uploading..."
                    }
                  : item
              )
            );

            setOverallProgress({
              loaded: overallLoaded,
              total: totalBytes,
              percent: Math.round((overallLoaded / totalBytes) * 100),
              currentFile: file.name,
              status: "Uploading to Cloudinary..."
            });
          }
        );

        // Mark the transferred file as 100%.
        completedBytes += file.size;

        setUploadProgress(previous =>
          previous.map((item, i) =>
            i === index
              ? {
                  ...item,
                  loaded: file.size,
                  percent: 100,
                  status: "Saving to database..."
                }
              : item
          )
        );

        setOverallProgress({
          loaded: completedBytes,
          total: totalBytes,
          percent: Math.round((completedBytes / totalBytes) * 100),
          currentFile: file.name,
          status: "Saving media record to Supabase..."
        });

        // Save the uploaded media URL in Supabase.
        const { error: databaseError } = await supabase
          .from("media")
          .insert({
            post_id: selectedPost.id,
            media_type: mediaType,
            url: cloudinaryData.secure_url,
            alt_text: altText.trim() || file.name,
            sort_order: media.length + successful,
            bytes: cloudinaryData.bytes || 0
          });

        if (databaseError) {
          throw new Error(
            `Uploaded to Cloudinary, but database save failed: ${databaseError.message}. URL: ${cloudinaryData.secure_url}`
          );
        }

        successful++;

        setUploadProgress(previous =>
          previous.map((item, i) =>
            i === index
              ? { ...item, status: "Completed ✓" }
              : item
          )
        );

      } catch (uploadError) {
        failures.push(`${file.name}: ${uploadError.message}`);

        setUploadProgress(previous =>
          previous.map((item, i) =>
            i === index
              ? { ...item, status: "Failed ✕" }
              : item
          )
        );
      }
    }

    setUploading(false);

    setOverallProgress(previous => ({
      ...previous,
      percent: 100,
      currentFile: "",
      status: "Upload process finished."
    }));

    setFiles([]);
    setAltText("");

    if (successful) {
      setMessage(`${successful} file(s) uploaded and saved successfully.`);
    }

    if (failures.length) {
      setError(failures.join("\n"));
    }

    await loadData();
  }


  async function saveCaption(item) {
    setError("");
    setMessage("");

    const { error: updateError } = await supabase
      .from("media")
      .update({ alt_text: editingText.trim() })
      .eq("id", item.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMedia(previous =>
      previous.map(mediaItem =>
        mediaItem.id === item.id
          ? { ...mediaItem, alt_text: editingText.trim() }
          : mediaItem
      )
    );

    setEditingId(null);
    setEditingText("");
    setMessage("Caption updated successfully.");
  }

  
  async function moveMedia(item, direction) {
    setError("");
    setMessage("");

    const group = media
      .filter(
        mediaItem =>
          mediaItem.post_id === item.post_id &&
          mediaItem.media_type === item.media_type
      )
      .sort((a, b) => a.sort_order - b.sort_order);

    const currentIndex = group.findIndex(
      mediaItem => mediaItem.id === item.id
    );

    const targetIndex = currentIndex + direction;

    if (targetIndex < 0 || targetIndex >= group.length) {
      return;
    }

    const currentItem = group[currentIndex];
    const targetItem = group[targetIndex];

    const currentOrder = currentItem.sort_order;
    const targetOrder = targetItem.sort_order;

    // Use a temporary order to safely swap the two records.
    const temporaryOrder =
      Math.min(...media.map(m => Number(m.sort_order) || 0)) - 1;

    const firstUpdate = await supabase
      .from("media")
      .update({ sort_order: temporaryOrder })
      .eq("id", currentItem.id);

    if (firstUpdate.error) {
      setError(firstUpdate.error.message);
      return;
    }

    const secondUpdate = await supabase
      .from("media")
      .update({ sort_order: currentOrder })
      .eq("id", targetItem.id);

    if (secondUpdate.error) {
      await supabase
        .from("media")
        .update({ sort_order: currentOrder })
        .eq("id", currentItem.id);

      setError(secondUpdate.error.message);
      await loadData();
      return;
    }

    const thirdUpdate = await supabase
      .from("media")
      .update({ sort_order: targetOrder })
      .eq("id", currentItem.id);

    if (thirdUpdate.error) {
      setError(thirdUpdate.error.message);
      await loadData();
      return;
    }

    setMessage("Media order updated successfully.");
    await loadData();
  }


  async function deleteMedia(item) {
    const confirmed = window.confirm(
      "Remove this media record from the Dola Yatra archive?"
    );

    if (!confirmed) return;

    const { error: deleteError } = await supabase
      .from("media")
      .delete()
      .eq("id", item.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage(
      "Media record removed. The original Cloudinary file has not been deleted."
    );

    await loadData();
  }

  return (
    <div className="admin-dashboard admin-media">
      <header>
        <h1>📸 Media Manager</h1>
        <div className="admin-header-actions">
          <Link to="/admin">Dashboard</Link>
        </div>
      </header>

      <main>
        <section className="story-editor">
          <h2>Upload celebration media</h2>
          <p>
            Organise original Dola Yatra photographs and videos by year.
          </p>

          <form onSubmit={uploadMedia}>
            <label>Select celebration story</label>

            <select
              value={postId}
              onChange={e => setPostId(e.target.value)}
              required
            >
              <option value="">Choose a story</option>
              {posts.map(post => (
                <option key={post.id} value={post.id}>
                  {post.year} — {post.title} ({post.language}, {post.status})
                </option>
              ))}
            </select>

            <label>Media type</label>

            <select
              value={mediaType}
              onChange={e => {
                setMediaType(e.target.value);
                setFiles([]);
              }}
            >
              <option value="image">Photographs</option>
              <option value="video">Videos</option>
            </select>

            <label>
              {mediaType === "image" ? "Choose photographs" : "Choose videos"}
            </label>

            <input
              type="file"
              accept={mediaType === "image" ? "image/*" : "video/*"}
              multiple
              onChange={e => setFiles(Array.from(e.target.files || []))}
              required
            />

            <label>Caption / description (optional)</label>

            <input
              value={altText}
              onChange={e => setAltText(e.target.value)}
              placeholder="Example: Dola Yatra celebration"
            />


            {uploadProgress.length > 0 && (
                <div className="upload-monitor">
                  <h3>📤 Upload Progress</h3>

                  <div className="upload-progress-summary">
                    <strong>{overallProgress.percent}%</strong>
                    <span>{overallProgress.status}</span>
                  </div>

                  <div className="upload-progress-track">
                    <div
                      className="upload-progress-fill"
                      style={{ width: `${overallProgress.percent}%` }}
                    />
                  </div>

                  <p>
                    Uploaded: {(overallProgress.loaded / (1024 * 1024)).toFixed(2)} MB
                    {" / "}
                    {(overallProgress.total / (1024 * 1024)).toFixed(2)} MB
                  </p>

                  <p>
                    Remaining: {(
                      Math.max(0, overallProgress.total - overallProgress.loaded) /
                      (1024 * 1024)
                    ).toFixed(2)} MB
                  </p>

                  {overallProgress.currentFile && (
                    <p>Current file: {overallProgress.currentFile}</p>
                  )}

                  <div className="upload-file-list">
                    {uploadProgress.map((item, index) => (
                      <div className="upload-file-item" key={`${item.name}-${index}`}>
                        <div className="upload-file-heading">
                          <strong>{item.name}</strong>
                          <span>{item.percent}%</span>
                        </div>

                        <div className="upload-progress-track">
                          <div
                            className="upload-progress-fill"
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>

                        <small>
                          {(item.loaded / (1024 * 1024)).toFixed(2)} MB /
                          {" "}
                          {(item.total / (1024 * 1024)).toFixed(2)} MB
                          {" · "}
                          {item.status}
                        </small>
                      </div>
                    ))}
                  </div>
                </div>
            )}


            {error && <div className="admin-error">{error}</div>}
            {message && <div className="admin-success">{message}</div>}

            <button type="submit" disabled={uploading || !selectedPost}>
              {uploading
                ? "Uploading..."
                : `Upload ${files.length || ""} ${mediaType === "image" ? "photograph(s)" : "video(s)"}`}
            </button>
          </form>
        </section>

        <section className="story-list">
          <h2>Existing media ({media.length})</h2>

          {loading && <p>Loading media...</p>}

          {!loading && media.length === 0 && (
            <p>No media uploaded yet.</p>
          )}

          
          {media.map(item => {
              const post = posts.find(p => p.id === item.post_id);

              const group = media
                .filter(
                  m =>
                    m.post_id === item.post_id &&
                    m.media_type === item.media_type
                )
                .sort((a, b) => a.sort_order - b.sort_order);

              const position = group.findIndex(m => m.id === item.id);

              return (
                <article className="story-list-item" key={item.id}>
                  <div>
                    <span>
                      {post?.year || "Unknown year"} · {item.media_type}
                    </span>

                    {editingId === item.id ? (
                      <div className="media-caption-editor">
                        <input
                          value={editingText}
                          onChange={e => setEditingText(e.target.value)}
                          placeholder="Enter media caption"
                        />

                        <button onClick={() => saveCaption(item)}>
                          Save caption
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <h3>{item.alt_text || "Untitled media"}</h3>
                    )}

                    {item.media_type === "image" ? (
                      <img
                        src={item.url}
                        alt={item.alt_text || ""}
                        onClick={() => setPreviewItem(item)}
                        style={{
                          width: 140,
                          marginTop: 10,
                          cursor: "pointer",
                          borderRadius: 8
                        }}
                      />
                    ) : (
                      <video
                        src={item.url}
                        controls
                        style={{
                          width: 180,
                          marginTop: 10,
                          borderRadius: 8
                        }}
                      />
                    )}

                    <div className="media-management-actions">
                      <button
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingText(item.alt_text || "");
                        }}
                      >
                        ✏️ Edit caption
                      </button>

                      <button
                        disabled={position === 0}
                        onClick={() => moveMedia(item, -1)}
                      >
                        ⬆ Move up
                      </button>

                      <button
                        disabled={position === group.length - 1}
                        onClick={() => moveMedia(item, 1)}
                      >
                        ⬇ Move down
                      </button>
                    </div>
                  </div>

                  <div className="story-item-actions">
                    <a href={item.url} target="_blank" rel="noreferrer">
                      Open
                    </a>

                    <button
                      className="admin-delete-button"
                      onClick={() => deleteMedia(item)}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              );
          })}
        </section>

        {previewItem && (
            <div
              className="media-preview-overlay"
              onClick={() => setPreviewItem(null)}
            >
              <div
                className="media-preview-content"
                onClick={e => e.stopPropagation()}
              >
                <button
                  className="media-preview-close"
                  onClick={() => setPreviewItem(null)}
                >
                  ✕
                </button>

                <h3>{previewItem.alt_text || "Media preview"}</h3>

                {previewItem.media_type === "image" ? (
                  <img
                    src={previewItem.url}
                    alt={previewItem.alt_text || ""}
                  />
                ) : (
                  <video
                    src={previewItem.url}
                    controls
                    autoPlay
                  />
                )}
              </div>
            </div>
        )}

      </main>
    </div>
  );
}
