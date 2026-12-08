import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import AncientGenealogy from "./AncientGenealogy";

const NODE_WIDTH = 190;
const NODE_HEIGHT = 90;
const PARTNER_GAP = 24;
const HORIZONTAL_GAP = 55;
const VERTICAL_GAP = 175;
const DATABASE_START_Y = 100;

// Each marriage is a separate unit. A person may appear in more than one
// marriage unit, but the profile always opens the same database member.
function buildFamilyLayout(members, relationships, unions, unionChildren) {
  const memberMap = new Map(members.map((member) => [member.id, member]));
  const units = [];
  const unitMap = new Map();
  const memberUnits = new Map();

  unions.forEach((union) => {
    const first = memberMap.get(union.partner_1_id);
    const second = union.partner_2_id ? memberMap.get(union.partner_2_id) : null;
    if (!first) return;

    const unit = {
      id: `union-${union.id}`,
      unionId: union.id,
      unionType: union.union_type || "marriage",
      startDate: union.start_date,
      endDate: union.end_date,
      notes: union.notes,
      members: second ? [first, second] : [first],
      generation: Math.min(Number(first.generation_no || 1), Number(second?.generation_no || first.generation_no || 1)),
      children: [],
    };
    units.push(unit);
    unitMap.set(unit.id, unit);
    unit.members.forEach((person) => {
      if (!memberUnits.has(person.id)) memberUnits.set(person.id, []);
      memberUnits.get(person.id).push(unit.id);
    });
  });

  // People without a recorded union still need a visible individual node.
  members.forEach((member) => {
    if (memberUnits.has(member.id)) return;
    const unit = {
      id: `person-${member.id}`,
      unionId: null,
      unionType: null,
      members: [member],
      generation: Number(member.generation_no || 1),
      children: [],
    };
    units.push(unit);
    unitMap.set(unit.id, unit);
    memberUnits.set(member.id, [unit.id]);
  });

  // A child belongs beneath the exact marriage selected in the admin panel.
  const assignedChildren = new Set();
  unionChildren.forEach((item) => {
    const parentUnitId = `union-${item.union_id}`;
    const childUnits = memberUnits.get(item.child_id);
    if (!unitMap.has(parentUnitId) || !childUnits?.length) return;
    const childUnitId = childUnits[0];
    if (parentUnitId === childUnitId) return;
    const parentUnit = unitMap.get(parentUnitId);
    if (!parentUnit.children.includes(childUnitId)) parentUnit.children.push(childUnitId);
    assignedChildren.add(item.child_id);
  });

  // Backward compatibility: use old parent links only for children not already
  // assigned to a union. If the parent has multiple marriages, do not guess which
  // marriage the child belongs to; leave that child unconnected until assigned.
  const parentRelationships = relationships.filter((r) =>
    r.relationship_type === "parent" && memberMap.has(r.member_id) && memberMap.has(r.related_member_id)
  );
  parentRelationships.forEach((relationship) => {
    const childId = relationship.related_member_id;
    if (assignedChildren.has(childId)) return;
    const parentId = relationship.member_id;
    const parentUnitIds = memberUnits.get(parentId) || [];
    const childUnitIds = memberUnits.get(childId) || [];
    if (parentUnitIds.length !== 1 || childUnitIds.length === 0) return;
    const parentUnit = unitMap.get(parentUnitIds[0]);
    const childUnitId = childUnitIds[0];
    if (parentUnit && parentUnit.id !== childUnitId && !parentUnit.children.includes(childUnitId)) {
      parentUnit.children.push(childUnitId);
    }
  });

  // Sort siblings using the manually entered birth_order value.
  units.forEach((unit) => {
    function childMember(childUnitId) {
      const childUnit = unitMap.get(childUnitId);
      if (!childUnit) return null;
      // Prefer the child in the union-child record; otherwise use the first member.
      const unionChild = unionChildren.find((item) =>
        item.union_id === unit.unionId && childUnit.members.some((m) => m.id === item.child_id)
      );
      return unionChild
        ? memberMap.get(unionChild.child_id)
        : childUnit.members[0];
    }
    unit.children.sort((a, b) => {
      const first = childMember(a);
      const second = childMember(b);
      const firstOrder = first?.birth_order;
      const secondOrder = second?.birth_order;
      if (firstOrder != null && secondOrder == null) return -1;
      if (firstOrder == null && secondOrder != null) return 1;
      if (firstOrder != null && secondOrder != null && Number(firstOrder) !== Number(secondOrder)) {
        return Number(firstOrder) - Number(secondOrder);
      }
      return (first?.full_name || "").localeCompare(second?.full_name || "");
    });
  });

  const unitWidth = (unit) => unit.members.length * NODE_WIDTH + Math.max(0, unit.members.length - 1) * PARTNER_GAP;
  const subtreeWidths = new Map();
  function measureSubtree(unitId, path = new Set()) {
    if (subtreeWidths.has(unitId)) return subtreeWidths.get(unitId);
    if (path.has(unitId)) return NODE_WIDTH;
    const nextPath = new Set(path);
    nextPath.add(unitId);
    const unit = unitMap.get(unitId);
    if (!unit) return NODE_WIDTH;
    const childWidths = unit.children.map((childId) => measureSubtree(childId, nextPath));
    const childrenWidth = childWidths.reduce((sum, width) => sum + width, 0) + HORIZONTAL_GAP * Math.max(0, childWidths.length - 1);
    const width = Math.max(unitWidth(unit), childrenWidth);
    subtreeWidths.set(unitId, width);
    return width;
  }

  const childUnitIds = new Set(units.flatMap((unit) => unit.children));
  const roots = units.filter((unit) => !childUnitIds.has(unit.id)).map((unit) => unit.id);
  if (!roots.length && units.length) roots.push(units[0].id);
  roots.forEach((id) => measureSubtree(id));

  const nodes = [];
  const unitPositions = new Map();
  const placed = new Set();
  const minimumGeneration = Math.min(1, ...members.map((m) => Number(m.generation_no || 1)));

  function placeSubtree(unitId, left) {
    if (placed.has(unitId)) return;
    const unit = unitMap.get(unitId);
    if (!unit) return;
    placed.add(unitId);
    const width = measureSubtree(unitId);
    const ownWidth = unitWidth(unit);
    const unitLeft = left + (width - ownWidth) / 2;
    const y = DATABASE_START_Y + (unit.generation - minimumGeneration) * VERTICAL_GAP;
    unit.members.forEach((member, index) => {
      nodes.push({
        ...member,
        nodeId: `${unit.id}-${member.id}`,
        unitId: unit.id,
        x: unitLeft + index * (NODE_WIDTH + PARTNER_GAP),
        y,
        unionType: unit.unionType,
        unionStartDate: unit.startDate,
        unionEndDate: unit.endDate,
      });
    });
    unitPositions.set(unitId, { x: unitLeft, y, width: ownWidth, centerX: unitLeft + ownWidth / 2 });
    const childWidths = unit.children.map((id) => measureSubtree(id));
    const totalWidth = childWidths.reduce((sum, value) => sum + value, 0) + HORIZONTAL_GAP * Math.max(0, childWidths.length - 1);
    let childLeft = left + (width - totalWidth) / 2;
    unit.children.forEach((childId, index) => {
      placeSubtree(childId, childLeft);
      childLeft += childWidths[index] + HORIZONTAL_GAP;
    });
  }

  let rootLeft = 50;
  roots.forEach((rootId) => {
    const width = measureSubtree(rootId);
    placeSubtree(rootId, rootLeft);
    rootLeft += width + HORIZONTAL_GAP * 2;
  });
  units.forEach((unit) => {
    if (!placed.has(unit.id)) {
      const width = measureSubtree(unit.id);
      placeSubtree(unit.id, rootLeft);
      rootLeft += width + HORIZONTAL_GAP * 2;
    }
  });

  const parentChildLines = [];
  units.forEach((unit) => {
    if (!unit.children.length) return;
    const parent = unitPositions.get(unit.id);
    if (!parent) return;
    const childCenters = unit.children.map((id) => unitPositions.get(id)).filter(Boolean);
    if (!childCenters.length) return;
    const parentBottom = parent.y + NODE_HEIGHT;
    const branchY = parentBottom + (childCenters[0].y - parentBottom) / 2;
    const leftX = Math.min(...childCenters.map((child) => child.centerX));
    const rightX = Math.max(...childCenters.map((child) => child.centerX));
    parentChildLines.push({
      id: unit.id,
      path: `M ${parent.centerX} ${parentBottom} V ${branchY} M ${leftX} ${branchY} H ${rightX} ${childCenters.map((child) => `M ${child.centerX} ${branchY} V ${child.y}`).join(" ")}`,
    });
  });

  const coupleLines = [];
  units.forEach((unit) => {
    if (unit.members.length < 2) return;
    const first = nodes.find((node) => node.unitId === unit.id && node.id === unit.members[0].id);
    const second = nodes.find((node) => node.unitId === unit.id && node.id === unit.members[1].id);
    if (!first || !second) return;
    coupleLines.push({ id: unit.id, x1: first.x + NODE_WIDTH, y1: first.y + NODE_HEIGHT / 2, x2: second.x, y2: second.y + NODE_HEIGHT / 2 });
  });

  const treeWidth = Math.max(1200, rootLeft + 50);
  const treeHeight = Math.max(750, ...nodes.map((node) => node.y + NODE_HEIGHT + 100));
  return { nodes, parentChildLines, coupleLines, treeWidth, treeHeight, roots };
}

function FamilyTree() {
  const [members, setMembers] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [unions, setUnions] = useState([]);
  const [unionChildren, setUnionChildren] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMember, setSelectedMember] = useState(null);
  const [zoom, setZoom] = useState(0.8);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef(null);
  const canvasRef = useRef(null);

  async function loadFamilyData() {
    setLoading(true);
    setError("");
    const [membersResult, relationshipsResult, unionsResult, childrenResult] = await Promise.all([
      supabase.from("family_members").select("*").order("generation_no", { ascending: true }).order("full_name", { ascending: true }),
      supabase.from("family_relationships").select("*"),
      supabase.from("family_unions").select("*"),
      supabase.from("family_union_children").select("*"),
    ]);
    const failed = [membersResult, relationshipsResult, unionsResult, childrenResult].find((result) => result.error);
    if (failed) {
      setError(failed.error.message || "Unable to load family records.");
    } else {
      setMembers(membersResult.data || []);
      setRelationships(relationshipsResult.data || []);
      setUnions(unionsResult.data || []);
      setUnionChildren(childrenResult.data || []);
    }
    setLoading(false);
  }

  useEffect(() => { loadFamilyData(); }, []);

  const familyLayout = useMemo(
    () => buildFamilyLayout(members, relationships, unions, unionChildren),
    [members, relationships, unions, unionChildren]
  );
  const canvasHeight = familyLayout.treeHeight;

  useEffect(() => {
    if (!loading && canvasRef.current) {
      const width = canvasRef.current.clientWidth;
      setPosition({ x: (width - familyLayout.treeWidth * zoom) / 2, y: 0 });
    }
  }, [loading, familyLayout.treeWidth]);

  function zoomIn() { setZoom((current) => Math.min(2, current + 0.15)); }
  function zoomOut() { setZoom((current) => Math.max(0.35, current - 0.15)); }
  function resetView() {
    const width = canvasRef.current?.clientWidth || 0;
    const nextZoom = 0.8;
    setZoom(nextZoom);
    setPosition({ x: (width - familyLayout.treeWidth * nextZoom) / 2, y: 0 });
  }
  function handleWheel(event) {
    event.preventDefault();
    setZoom((current) => Math.min(2, Math.max(0.35, current + (event.deltaY < 0 ? 0.08 : -0.08))));
  }
  function handlePointerDown(event) {
    if (event.target.closest(".family-tree-node")) return;
    setDragging(true);
    dragStart.current = { pointerX: event.clientX, pointerY: event.clientY, startX: position.x, startY: position.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function handlePointerMove(event) {
    if (!dragging || !dragStart.current) return;
    setPosition({ x: dragStart.current.startX + event.clientX - dragStart.current.pointerX, y: dragStart.current.startY + event.clientY - dragStart.current.pointerY });
  }
  function stopDragging() { setDragging(false); dragStart.current = null; }

  function renderNode(member) {
    return (
      <button
        key={member.nodeId}
        className="family-tree-node database-node"
        style={{ left: member.x, top: member.y, width: NODE_WIDTH, minHeight: NODE_HEIGHT }}
        onClick={() => setSelectedMember(member)}
      >
        <span className="family-node-flower">❀</span>
        <strong>{member.full_name || member.name}</strong>
        <small>{`Generation ${member.generation_no ?? "Not specified"}`}</small>
        {member.unionType && <small>{member.unionType === "marriage" ? "Marriage" : member.unionType}</small>}
      </button>
    );
  }

  return (
    <main className="family-tree-page">
      <section className="family-hero">
        <div className="family-hero-decoration family-decoration-one">✿</div>
        <div className="family-hero-decoration family-decoration-two">❀</div>
        <div className="family-hero-content">
          <span className="eyebrow">OUR FAMILY HERITAGE</span>
          <h1>Khilar Family<em>Genealogy</em></h1>
          <p>A record of our documented family members, marriages, and descendants across generations.</p>
          <div className="family-hero-ornament">✦ <span>❀</span> ✦</div>
        </div>
      </section>

      <AncientGenealogy />

      <section className="family-stats">
        <div className="family-stat-card"><span className="family-stat-icon">👨‍👩‍👧‍👦</span><strong>{members.length}</strong><span>FAMILY MEMBERS</span></div>
        <div className="family-stat-card"><span className="family-stat-icon">💍</span><strong>{unions.length}</strong><span>MARRIAGES / UNIONS</span></div>
        <div className="family-stat-card"><span className="family-stat-icon">🌳</span><strong>{new Set(members.map((member) => member.generation_no)).size}</strong><span>DATABASE GENERATIONS</span></div>
      </section>

      <section className="family-content">
        <div className="family-section-heading">
          <span className="eyebrow">KHILAR FAMILY HISTORY</span>
          <h2>Our Family <em>Genealogy</em></h2>
          <p>Explore documented family relationships. Drag to move around, use the controls to zoom, and select a person to view their details.</p>
        </div>
        <div className="family-tree-toolbar">
          <span>🌳 Khilar Family Tree</span>
          <div className="family-tree-controls">
            <button onClick={zoomOut} aria-label="Zoom out">−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button onClick={zoomIn} aria-label="Zoom in">+</button>
            <button onClick={resetView}>Reset view</button>
          </div>
        </div>

        {loading && <div className="family-message"><span className="family-loading-flower">✿</span><p>Gathering our family history...</p></div>}
        {!loading && error && <div className="family-message family-error"><h3>Unable to load family records</h3><p>{error}</p><button onClick={loadFamilyData}>Try again</button></div>}

        {!loading && !error && (
          <>
            <div className={`family-tree-viewport ${dragging ? "is-dragging" : ""}`} ref={canvasRef} onWheel={handleWheel} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={stopDragging} onPointerCancel={stopDragging}>
              <div className="family-tree-canvas" style={{ width: familyLayout.treeWidth, height: canvasHeight, transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})` }}>
                <svg className="family-tree-lines" width={familyLayout.treeWidth} height={canvasHeight} viewBox={`0 0 ${familyLayout.treeWidth} ${canvasHeight}`}>
                  {familyLayout.parentChildLines.map((line) => <path key={line.id} d={line.path} className="database-line" />)}
                  {familyLayout.coupleLines.map((line) => <line key={line.id} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} className="spouse-line" />)}
                </svg>
                <div className="family-tree-label" style={{ left: 40, top: 20 }}>KHILAR FAMILY GENEALOGY</div>
                {familyLayout.nodes.map(renderNode)}
              </div>
            </div>
            <div className="family-tree-legend">
              <span><i className="legend-database" />Parent–child / family lineage</span>
              <span><i className="legend-traditional" />Marriage / spouse</span>
            </div>
            {members.length === 0 && <p className="family-tree-hint">Family records will appear here after they are added and verified.</p>}
          </>
        )}

        <div className="family-note"><span>❀</span><p>Our Khilar family history is a shared legacy. Let us preserve it for the generations to come.</p></div>
      </section>

      {selectedMember && (
        <div className="family-profile-overlay" onClick={() => setSelectedMember(null)}>
          <section className="family-profile-card" onClick={(event) => event.stopPropagation()}>
            <button className="family-profile-close" onClick={() => setSelectedMember(null)} aria-label="Close profile">×</button>
            {selectedMember.photo_url && <img className="family-profile-photo" src={selectedMember.photo_url} alt={selectedMember.full_name || selectedMember.name} />}
            <span className="eyebrow">FAMILY PROFILE</span>
            <h2>{selectedMember.full_name || selectedMember.name}</h2>
            {selectedMember.generation_no != null && <p>Generation: {selectedMember.generation_no}</p>}
            {selectedMember.branch_name && <p>Branch: {selectedMember.branch_name}</p>}
            {selectedMember.birth_order != null && <p>Birth order among siblings: {selectedMember.birth_order}</p>}
            {selectedMember.birth_date && <p>Born: {selectedMember.birth_date}</p>}
            {selectedMember.death_date && <p>Died: {selectedMember.death_date}</p>}
            {selectedMember.biography && <div className="family-profile-biography">{selectedMember.biography}</div>}
            {selectedMember.unionType && <p>Marriage / union: {selectedMember.unionType}</p>}
            {selectedMember.unionStartDate && <p>Union start date: {selectedMember.unionStartDate}</p>}
            {selectedMember.unionEndDate && <p>Union end date: {selectedMember.unionEndDate}</p>}
          </section>
        </div>
      )}
    </main>
  );
}

export default FamilyTree;
