
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

function FamilyMembers() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editingMemberId, setEditingMemberId] = useState(null);

  // Marriage / family-union management
  const [familyUnions, setFamilyUnions] = useState([]);
  const [unionPartner1, setUnionPartner1] = useState("");
  const [unionPartner2, setUnionPartner2] = useState("");
  const [unionType, setUnionType] = useState("marriage");
  const [unionStartDate, setUnionStartDate] = useState("");
  const [unionEndDate, setUnionEndDate] = useState("");
  const [unionNotes, setUnionNotes] = useState("");
  const [unionChildren, setUnionChildren] = useState([]);
  const [unionSaving, setUnionSaving] = useState(false);
  const [unionError, setUnionError] = useState("");
  const [unionSuccess, setUnionSuccess] = useState("");

  const [form, setForm] = useState({
    full_name: "",
    gender: "Unknown",
    birth_date: "",
    death_date: "",
    branch_name: "Khilar",
    biography: "",
    related_member_id: "",
    relationship_type: "",
    generation_no: "1",
    birth_order: "",
    photo_url: "",
 });

  async function loadMembers() {
    setLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("family_members")
      .select("*")
      .order("generation_no", { ascending: true })
      .order("full_name", { ascending: true });

    if (loadError) {
      setError(loadError.message);
    } else {
      setMembers(data || []);
    }

    setLoading(false);
  }

  async function loadFamilyUnions() {
    const { data: unions, error: unionsError } = await supabase
      .from("family_unions")
      .select("*")
      .order("created_at", { ascending: false });

    if (unionsError) {
      setUnionError(unionsError.message);
      return;
    }

    const { data: children, error: childrenError } = await supabase
      .from("family_union_children")
      .select("*");

    if (childrenError) {
      setUnionError(childrenError.message);
      return;
    }

    const unionsWithChildren = (unions || []).map((union) => ({
      ...union,
      children: (children || []).filter((item) => item.union_id === union.id),
    }));

    setFamilyUnions(unionsWithChildren);
  }

  useEffect(() => {
    loadMembers();
    loadFamilyUnions();
  }, []);

  function updateField(event) {
  const { name, value } = event.target;

  setForm((current) => {
    const updated = { ...current, [name]: value };

    if (name === "related_member_id" || name === "relationship_type") {
      const relatedId =
        name === "related_member_id" ? value : current.related_member_id;

      const relation =
        name === "relationship_type" ? value : current.relationship_type;

      const related = members.find((member) => member.id === relatedId);

      if (related && relation) {
        const generation = Number(related.generation_no || 1);

        if (relation === "parent") {
          updated.generation_no = String(generation + 1);
        } else if (relation === "child") {
          updated.generation_no = String(Math.max(1, generation - 1));
        } else {
          updated.generation_no = String(generation);
        }
      }
    }

    return updated;
   });
 }

  async function handleSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    const cleanName = form.full_name.trim();

    if (!cleanName) {
      setError("Please enter the family member's name.");
      setSaving(false);
      return;
    }

    const memberData = {
      full_name: cleanName,
      gender: form.gender,
      birth_date: form.birth_date || null,
      death_date: form.death_date || null,
      branch_name: form.branch_name.trim() || null,
      biography: form.biography.trim() || null,
      generation_no: Number(form.generation_no),
      birth_order: form.birth_order === "" ? null : Number(form.birth_order),
      photo_url: form.photo_url.trim() || null,
    };

    // EDIT: update the selected record. Names are not unique in a family tree.
    if (editingMemberId) {
      const { error: updateError } = await supabase
        .from("family_members")
        .update(memberData)
        .eq("id", editingMemberId);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }

      setSuccess(`${cleanName} has been updated successfully.`);
      cancelEdit();
      await loadMembers();
      setSaving(false);
      return;
    }

    // ADD: intentionally do not check for duplicate names.
    // Different family members can have the same name; UUIDs identify records.

    let relationshipRows = [];

    if (form.related_member_id && form.relationship_type) {
      const relatedMember = members.find(
        (member) => member.id === form.related_member_id
      );

      if (!relatedMember) {
        setError("Please select a valid family member.");
        setSaving(false);
        return;
      }

      if (form.relationship_type === "parent") {
        relationshipRows.push({
          member_id: relatedMember.id,
          relationship_type: "parent",
        });
      }

      if (form.relationship_type === "child") {
        relationshipRows.push({
          related_member_id: relatedMember.id,
          relationship_type: "parent",
        });
      }

      if (form.relationship_type === "spouse") {
        relationshipRows.push({
          member_id: relatedMember.id,
          relationship_type: "spouse",
        });
      }

      if (form.relationship_type === "sibling") {
        const { data: parentLinks, error: parentError } = await supabase
          .from("family_relationships")
          .select("member_id")
          .eq("related_member_id", relatedMember.id)
          .eq("relationship_type", "parent");

        if (parentError) {
          setError(parentError.message);
          setSaving(false);
          return;
        }

        if (!parentLinks || parentLinks.length === 0) {
          setError(
            "This person has no recorded parents. Add their parent information before connecting a sibling."
          );
          setSaving(false);
          return;
        }

        relationshipRows = parentLinks.map((link) => ({
          member_id: link.member_id,
          relationship_type: "parent",
        }));
      }
    }

    const { data: insertedMember, error: insertError } = await supabase
      .from("family_members")
      .insert(memberData)
      .select()
      .single();

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    if (relationshipRows.length > 0) {
      const rowsToInsert = relationshipRows.map((relationship) => ({
        member_id: relationship.member_id || insertedMember.id,
        related_member_id:
          relationship.related_member_id || insertedMember.id,
        relationship_type: relationship.relationship_type,
      }));

      const { error: relationshipError } = await supabase
        .from("family_relationships")
        .insert(rowsToInsert);

      if (relationshipError) {
        setError(
          `The member was created, but the relationship could not be saved: ${relationshipError.message}. Do not add the member again.`
        );
        await loadMembers();
        setSaving(false);
        return;
      }
    }

    setSuccess(`${cleanName} has been added successfully!`);
    resetForm();
    await loadMembers();
    setSaving(false);
  }

  function toggleUnionChild(childId) {
    setUnionChildren((current) =>
      current.includes(childId)
        ? current.filter((id) => id !== childId)
        : [...current, childId]
    );
  }

  async function handleUnionSubmit(event) {
    event.preventDefault();
    setUnionSaving(true);
    setUnionError("");
    setUnionSuccess("");

    if (!unionPartner1) {
      setUnionError("Please select the first partner.");
      setUnionSaving(false);
      return;
    }

    if (unionPartner2 && unionPartner1 === unionPartner2) {
      setUnionError("A person cannot be selected as both partners.");
      setUnionSaving(false);
      return;
    }

    const { data: insertedUnion, error: insertUnionError } = await supabase
      .from("family_unions")
      .insert({
        partner_1_id: unionPartner1,
        partner_2_id: unionPartner2 || null,
        union_type: unionType,
        start_date: unionStartDate || null,
        end_date: unionEndDate || null,
        notes: unionNotes.trim() || null,
      })
      .select()
      .single();

    if (insertUnionError) {
      setUnionError(insertUnionError.message);
      setUnionSaving(false);
      return;
    }

    if (unionChildren.length > 0) {
      const childRows = unionChildren.map((childId) => ({
        union_id: insertedUnion.id,
        child_id: childId,
        relationship_kind: "unknown",
      }));

      const { error: childInsertError } = await supabase
        .from("family_union_children")
        .insert(childRows);

      if (childInsertError) {
        setUnionError(
          `The marriage was saved, but child assignments could not be saved: ${childInsertError.message}. Do not create the marriage again.`
        );
        await loadFamilyUnions();
        setUnionSaving(false);
        return;
      }
    }

    setUnionSuccess("Family union saved successfully.");
    setUnionPartner1("");
    setUnionPartner2("");
    setUnionType("marriage");
    setUnionStartDate("");
    setUnionEndDate("");
    setUnionNotes("");
    setUnionChildren([]);
    await loadFamilyUnions();
    setUnionSaving(false);
  }

  async function deleteFamilyUnion(union) {
    const firstName =
      members.find((member) => member.id === union.partner_1_id)?.full_name || "Unknown";
    const secondName =
      members.find((member) => member.id === union.partner_2_id)?.full_name || "Unknown";

    const confirmed = window.confirm(
      `Delete this union between ${firstName} and ${secondName}? Its child-to-union assignments will also be deleted. Family member records and parent relationships will remain.`
    );

    if (!confirmed) return;

    setUnionError("");
    setUnionSuccess("");
    setUnionSaving(true);

    const { error: deleteError } = await supabase
      .from("family_unions")
      .delete()
      .eq("id", union.id);

    if (deleteError) {
      setUnionError(deleteError.message);
    } else {
      setUnionSuccess("Family union deleted.");
      await loadFamilyUnions();
    }

    setUnionSaving(false);
  }

  function resetForm() {
    setForm({
      full_name: "",
      gender: "Unknown",
      birth_date: "",
      death_date: "",
      branch_name: "Khilar",
      biography: "",
      related_member_id: "",
      relationship_type: "",
      generation_no: "1",
      birth_order: "",
      photo_url: "",
    });
    setEditingMemberId(null);
  }

  function startEdit(member) {
    setEditingMemberId(member.id);
    setError("");
    setSuccess("");
    setForm({
      full_name: member.full_name || "",
      gender: member.gender || "Unknown",
      birth_date: member.birth_date || "",
      death_date: member.death_date || "",
      branch_name: member.branch_name || "",
      biography: member.biography || "",
      related_member_id: "",
      relationship_type: "",
      generation_no: String(member.generation_no || 1),
      birth_order: member.birth_order == null ? "" : String(member.birth_order),
      photo_url: member.photo_url || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    resetForm();
  }

  async function deleteMember(member) {
    const confirmed = window.confirm(
      `Delete ${member.full_name} (Generation ${member.generation_no})? This will remove this person's relationship links too. Other family members will not be deleted.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setSaving(true);

    // Remove only links connected to this member, then remove the member.
    const { error: relationshipDeleteError } = await supabase
      .from("family_relationships")
      .delete()
      .or(`member_id.eq.${member.id},related_member_id.eq.${member.id}`);

    if (relationshipDeleteError) {
      setError(
        `Could not remove this person's relationship links: ${relationshipDeleteError.message}`
      );
      setSaving(false);
      return;
    }

    const { error: memberDeleteError } = await supabase
      .from("family_members")
      .delete()
      .eq("id", member.id);

    if (memberDeleteError) {
      setError(
        `Relationship links were removed, but the member could not be deleted: ${memberDeleteError.message}`
      );
      setSaving(false);
      await loadMembers();
      return;
    }

    if (editingMemberId === member.id) {
      resetForm();
    }

    setSuccess(`${member.full_name} has been deleted.`);
    await loadMembers();
    setSaving(false);
  }

  return (
    <div className="family-admin-page">

      <header className="family-admin-header">
        <div>
          <span className="eyebrow">FAMILY HERITAGE MANAGEMENT</span>
          <h1>Khilar Family Manager</h1>
          <p>Add and organise your ancestral family records.</p>
        </div>

        <div className="family-admin-header-actions">
          <Link to="/admin">← Dashboard</Link>
          <Link to="/family-tree">View Family Tree ↗</Link>
        </div>
      </header>

      <main className="family-admin-main">

        <section className="family-admin-summary">
          <div>
            <span>👨‍👩‍👧‍👦</span>
            <strong>{members.length}</strong>
            <small>REGISTERED FAMILY MEMBERS</small>
          </div>

          <button
            type="button"
            onClick={loadMembers}
            disabled={loading}
          >
            ↻ Refresh records
          </button>
        </section>

        <section className="family-admin-card">
          <div className="family-admin-card-heading">
            <span className="eyebrow">NEW FAMILY RECORD</span>
            <h2>{editingMemberId ? "Edit Family Member" : "Add a Family Member"}</h2>
            <p>
              {editingMemberId
                ? "Update this person\u2019s details below. Family relationships are not changed by this edit."
                : "Enter the person\u2019s details and optionally connect them to an existing family member."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="family-admin-form">

            <div className="family-admin-field">
              <label htmlFor="family-full-name">Full name *</label>
              <input
                id="family-full-name"
                name="full_name"
                value={form.full_name}
                onChange={updateField}
                placeholder="e.g. Ramesh Khilar"
                required
              />
            </div>

            <div className="family-admin-form-grid">

              <div className="family-admin-field">
                <label htmlFor="family-gender">Gender</label>
                <select
                  id="family-gender"
                  name="gender"
                  value={form.gender}
                  onChange={updateField}
                >
                  <option value="Unknown">Unknown</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="family-admin-field">
                <label htmlFor="family-branch">Family branch</label>
                <input
                  id="family-branch"
                  name="branch_name"
                  value={form.branch_name}
                  onChange={updateField}
                  placeholder="e.g. Khilar"
                />
              </div>

              <div className="family-admin-field">
                <label htmlFor="family-birth-date">Birth date</label>
                <input
                  id="family-birth-date"
                  type="date"
                  name="birth_date"
                  value={form.birth_date}
                  onChange={updateField}
                />
              </div>

              <div className="family-admin-field">
                <label htmlFor="family-death-date">Death date</label>
                <input
                  id="family-death-date"
                  type="date"
                  name="death_date"
                  value={form.death_date}
                  onChange={updateField}
                />
              </div>

            </div>

            {!editingMemberId && (
            <>
            <div className="family-admin-form-grid">
                <div className="family-admin-field">
                    <label htmlFor="family-relationship">Relationship type</label>
                    
                    <select
                      id="family-relationship"
                      name="relationship_type"
                      value={form.relationship_type}
                      onChange={updateField}
                    >
                        <option value="">Select relationship</option>
                        <option value="parent">Son / Daughter of this person</option>
                        <option value="child">Father / Mother of this person</option>
                        <option value="sibling">Brother / Sister</option>
                        <option value="spouse">Husband / Wife</option>
                    </select>
                </div>

                <div className="family-admin-field">
                    <label htmlFor="family-related-member">Related family member</label>
                    
                    <select
                        id="family-related-member"
                        name="related_member_id"
                        value={form.related_member_id}
                        onChange={updateField}
                        >
                        <option value="">Select a family member</option>

                        {members.map((member) => (
                            <option key={member.id} value={member.id}>
                            {member.full_name} — Generation {member.generation_no}
                            </option>
                        ))}
                    </select>
                </div>

            </div>

            <small className="family-relationship-help">
                Select how the new person is related to an existing family member.
                Siblings are connected through their shared recorded parents. Add marriages in the Family Marriages section below.
            </small>
            </>
            )}

            <div className="family-admin-field">
              <label htmlFor="family-generation">Generation number</label>
              <input
                id="family-generation"
                type="number"
                min="1"
                name="generation_no"
                value={form.generation_no}
                onChange={updateField}
                required
              />
            </div>

            <div className="family-admin-field">
              <label htmlFor="family-birth-order">Birth order among siblings</label>
              <input
                id="family-birth-order"
                type="number"
                min="1"
                step="1"
                name="birth_order"
                value={form.birth_order}
                onChange={updateField}
                placeholder="e.g. 1 = eldest, 2 = second"
              />
              <small>Enter 1 for the eldest, 2 for the next, and so on. Leave blank if unknown.</small>
            </div>

            <div className="family-admin-field">
              <label htmlFor="family-photo">Photograph URL</label>
              <input
                id="family-photo"
                type="url"
                name="photo_url"
                value={form.photo_url}
                onChange={updateField}
                placeholder="https://..."
              />
            </div>

            <div className="family-admin-field">
              <label htmlFor="family-biography">Biography / family history</label>
              <textarea
                id="family-biography"
                name="biography"
                value={form.biography}
                onChange={updateField}
                rows="4"
                placeholder="Write this person's family history..."
              />
            </div>

            {error && (
              <div className="family-admin-alert family-admin-alert-error">
                {error}
              </div>
            )}

            {success && (
              <div className="family-admin-alert family-admin-alert-success">
                {success}
              </div>
            )}

            <button
              className="family-admin-submit"
              type="submit"
              disabled={saving}
            >
              {saving ? "Saving family record..." : editingMemberId ? "Save Changes" : "✿ Add Family Member"}
            </button>

            {editingMemberId && (
              <button
                type="button"
                className="family-admin-cancel"
                onClick={cancelEdit}
                disabled={saving}
              >
                Cancel Editing
              </button>
            )}

          </form>
        </section>

        <section className="family-admin-card">
          <div className="family-admin-card-heading">
            <span className="eyebrow">MARRIAGES & FAMILY UNIONS</span>
            <h2>Manage Marriages</h2>
            <p>
              Record each marriage separately. You can add multiple marriages for
              the same person and assign children to the correct union.
            </p>
          </div>

          <form onSubmit={handleUnionSubmit} className="family-admin-form">
            <div className="family-admin-form-grid">
              <div className="family-admin-field">
                <label htmlFor="union-partner-one">Partner 1 *</label>
                <select
                  id="union-partner-one"
                  value={unionPartner1}
                  onChange={(event) => setUnionPartner1(event.target.value)}
                  required
                >
                  <option value="">Select first partner</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.full_name} — Gen. {member.generation_no} · {member.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="family-admin-field">
                <label htmlFor="union-partner-two">Partner 2</label>
                <select
                  id="union-partner-two"
                  value={unionPartner2}
                  onChange={(event) => setUnionPartner2(event.target.value)}
                >
                  <option value="">Unknown / not recorded</option>
                  {members
                    .filter((member) => member.id !== unionPartner1)
                    .map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.full_name} — Gen. {member.generation_no} · {member.id.slice(0, 8)}
                      </option>
                    ))}
                </select>
              </div>

              <div className="family-admin-field">
                <label htmlFor="union-type">Union type</label>
                <select
                  id="union-type"
                  value={unionType}
                  onChange={(event) => setUnionType(event.target.value)}
                >
                  <option value="marriage">Marriage</option>
                  <option value="partnership">Partnership</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="family-admin-field">
                <label htmlFor="union-start-date">Start date</label>
                <input
                  id="union-start-date"
                  type="date"
                  value={unionStartDate}
                  onChange={(event) => setUnionStartDate(event.target.value)}
                />
              </div>

              <div className="family-admin-field">
                <label htmlFor="union-end-date">End date (if applicable)</label>
                <input
                  id="union-end-date"
                  type="date"
                  value={unionEndDate}
                  onChange={(event) => setUnionEndDate(event.target.value)}
                />
              </div>
            </div>

            <div className="family-admin-field">
              <label>Children belonging to this union</label>
              {members.length === 0 ? (
                <small>Add family members first.</small>
              ) : (
                <div
                  className="family-union-child-picker"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "10px",
                    maxHeight: "240px",
                    overflowY: "auto",
                    padding: "12px",
                    border: "1px solid #e5d7df",
                    borderRadius: "10px",
                  }}
                >
                  {members
                    .filter((member) =>
                      member.id !== unionPartner1 && member.id !== unionPartner2
                    )
                    .map((member) => (
                      <label
                        key={member.id}
                        className="family-union-child-option"
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "9px",
                          padding: "8px",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={unionChildren.includes(member.id)}
                          onChange={() => toggleUnionChild(member.id)}
                        />
                        <span>
                          {member.full_name}
                          <small style={{ display: "block", opacity: 0.7 }}>
                            Generation {member.generation_no} · {member.id.slice(0, 8)}
                          </small>
                        </span>
                      </label>
                    ))}
                </div>
              )}
              <small>
                Select only children known to belong to this particular marriage.
                Leave unselected if the information is unknown.
              </small>
            </div>

            <div className="family-admin-field">
              <label htmlFor="union-notes">Marriage / union notes</label>
              <textarea
                id="union-notes"
                rows="3"
                value={unionNotes}
                onChange={(event) => setUnionNotes(event.target.value)}
                placeholder="Add historical details or source notes..."
              />
            </div>

            {unionError && (
              <div className="family-admin-alert family-admin-alert-error">
                {unionError}
              </div>
            )}
            {unionSuccess && (
              <div className="family-admin-alert family-admin-alert-success">
                {unionSuccess}
              </div>
            )}

            <button
              className="family-admin-submit"
              type="submit"
              disabled={unionSaving || members.length === 0}
            >
              {unionSaving ? "Saving marriage..." : "✿ Save Family Union"}
            </button>
          </form>

          <div className="family-admin-card-heading" style={{ marginTop: "28px" }}>
            <h3>Recorded Marriages</h3>
            <p>Each entry represents one separate marriage or family union.</p>
          </div>

          {familyUnions.length === 0 ? (
            <p>No marriages have been recorded yet.</p>
          ) : (
            <div className="family-admin-member-list">
              {familyUnions.map((union) => {
                const firstPartner = members.find(
                  (member) => member.id === union.partner_1_id
                );
                const secondPartner = members.find(
                  (member) => member.id === union.partner_2_id
                );
                const childNames = (union.children || []).map((item) =>
                  members.find((member) => member.id === item.child_id)
                ).filter(Boolean);

                return (
                  <article className="family-admin-member" key={union.id}>
                    <div className="family-admin-member-details">
                      <strong>
                        {firstPartner?.full_name || "Unknown person"}
                        {secondPartner ? ` + ${secondPartner.full_name}` : " + Unknown partner"}
                      </strong>
                      <p>
                        {union.union_type}
                        {union.start_date ? ` · From ${union.start_date}` : ""}
                        {union.end_date ? ` · Until ${union.end_date}` : ""}
                      </p>
                      <small>
                        Children: {childNames.length > 0
                          ? childNames.map((child) => child.full_name).join(", ")
                          : "Not recorded"}
                      </small>
                      {union.notes && <small>{union.notes}</small>}
                    </div>
                    <div className="family-admin-member-actions">
                      <button
                        type="button"
                        className="family-admin-delete"
                        onClick={() => deleteFamilyUnion(union)}
                        disabled={unionSaving}
                      >
                        Delete union
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="family-admin-card">
          <div className="family-admin-card-heading">
            <span className="eyebrow">EXISTING RECORDS</span>
            <h2>Registered Family Members</h2>
            <p>Members currently stored in the family database.</p>
          </div>

          {loading ? (
            <p>Loading family members...</p>
          ) : members.length === 0 ? (
            <p>No family members have been registered yet.</p>
          ) : (
            <div className="family-admin-member-list">
              {members.map((member) => (
                <article
                  className="family-admin-member"
                  key={member.id}
                >
                  <div className="family-admin-member-avatar">
                    {member.photo_url ? (
                      <img src={member.photo_url} alt={member.full_name} />
                    ) : (
                      member.full_name.charAt(0).toUpperCase()
                    )}
                  </div>

                  <div className="family-admin-member-details">
                    <strong>{member.full_name}</strong>
                    <p>
                      Generation {member.generation_no ?? "Unknown"}
                      {member.birth_order != null
                        ? ` · Birth order ${member.birth_order}`
                        : ""}
                      {member.branch_name
                        ? ` · ${member.branch_name} Branch`
                        : ""}
                    </p>
                    <small className="family-admin-member-id">
                      Record ID: {member.id.slice(0, 8)}
                    </small>
                  </div>

                  <div className="family-admin-member-actions">
                    <button
                      type="button"
                      onClick={() => startEdit(member)}
                      disabled={saving}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMember(member)}
                      disabled={saving}
                      className="family-admin-delete"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

export default FamilyMembers;
