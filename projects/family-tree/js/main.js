/* main.js
   ----------
   Orchestrates the app:
   - D3 rendering & auto-center
   - Node dragging
   - Context menu actions
   - Toolbar (Add, Export, Import)
   - Initialization (initApp)
*/

document.addEventListener("DOMContentLoaded", initApp);

let zoom; // D3 zoom behavior
let currentContextMember = null; // also stored in window.currentContextMember
let familyAtlasMap = null;
let familyAtlasMarkers = null;
let familyAtlasPlayback = null;
let familyAtlasBusy = false;
let familyAtlasRefreshing = false;
let familyAtlasReturnFocus = null;

function drawRelationshipLines(linesGroup) {
  const membersById = new Map(familyMembers.map((member) => [member.id, member]));
  const parentLinks = getParentChildRelationships();
  const parentIdsByChild = new Map();

  parentLinks.forEach((relationship) => {
    if (!parentIdsByChild.has(relationship.to)) parentIdsByChild.set(relationship.to, new Set());
    parentIdsByChild.get(relationship.to).add(relationship.from);
  });

  const childrenByParentSet = new Map();
  parentIdsByChild.forEach((parentIds, childId) => {
    const key = [...parentIds].sort((a, b) => a - b).join(":");
    if (!childrenByParentSet.has(key)) childrenByParentSet.set(key, { parentIds: [...parentIds], childIds: [] });
    childrenByParentSet.get(key).childIds.push(childId);
  });

  function haveSameParents(firstId, secondId) {
    const firstParents = parentIdsByChild.get(firstId);
    const secondParents = parentIdsByChild.get(secondId);
    return firstParents?.size > 0 && firstParents.size === secondParents?.size &&
      [...firstParents].every((parentId) => secondParents.has(parentId));
  }

  relationships.filter((relationship) => !isParentChildRelationship(relationship)).forEach((relationship) => {
    if (relationship.type === "sibling" && haveSameParents(relationship.from, relationship.to)) return;
    const from = membersById.get(relationship.from);
    const to = membersById.get(relationship.to);
    if (!from || !to) return;
    linesGroup.append("line")
      .attr("x1", from.x)
      .attr("y1", from.y)
      .attr("x2", to.x)
      .attr("y2", to.y)
      .attr("stroke", "#999")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", relationship.type === "spouse" ? "4,2" : null);
  });

  const forkedChildren = new Set();
  childrenByParentSet.forEach(({ parentIds, childIds }) => {
    if (parentIds.length !== 2) return;
    const [firstParentId, secondParentId] = parentIds;
    const spouseRelationship = relationships.find((relationship) =>
      relationship.type === "spouse" &&
      ((relationship.from === firstParentId && relationship.to === secondParentId) ||
        (relationship.from === secondParentId && relationship.to === firstParentId))
    );
    if (!spouseRelationship) return;

    const spouseFrom = membersById.get(spouseRelationship.from);
    const spouseTo = membersById.get(spouseRelationship.to);
    const children = childIds.map((id) => membersById.get(id)).filter(Boolean);
    if (!spouseFrom || !spouseTo || !children.length) return;

    const midpointX = (spouseFrom.x + spouseTo.x) / 2;
    const midpointY = (spouseFrom.y + spouseTo.y) / 2;
    const childY = children.reduce((total, child) => total + child.y, 0) / children.length;
    const direction = childY >= midpointY ? 1 : -1;
    const branchY = childY - direction * 40;
    const minChildX = Math.min(...children.map((child) => child.x));
    const maxChildX = Math.max(...children.map((child) => child.x));
    const trunkJoinX = Math.max(minChildX, Math.min(midpointX, maxChildX));

    linesGroup.append("path")
      .attr("d", `M ${midpointX} ${midpointY} V ${branchY} H ${trunkJoinX} M ${minChildX} ${branchY} H ${maxChildX}`)
      .attr("fill", "none")
      .attr("stroke", "#999")
      .attr("stroke-width", 2);

    children.forEach((child) => {
      linesGroup.append("path")
        .attr("d", `M ${child.x} ${branchY} V ${child.y - direction * 30}`)
        .attr("fill", "none")
        .attr("stroke", "#999")
        .attr("stroke-width", 2);
      forkedChildren.add(child.id);
    });
  });

  parentLinks.forEach((relationship) => {
    if (forkedChildren.has(relationship.to)) return;
    const from = membersById.get(relationship.from);
    const to = membersById.get(relationship.to);
    if (!from || !to) return;
    linesGroup.append("line")
      .attr("x1", from.x)
      .attr("y1", from.y)
      .attr("x2", to.x)
      .attr("y2", to.y)
      .attr("stroke", "#999")
      .attr("stroke-width", 2);
  });
}

function initApp() {
  setupUI();
  setupZoom();
  adjustTreeContainer();
  render(); // Initial render

  window.addEventListener("resize", () => {
    adjustTreeContainer();
    render();
  });
}

/** Adjust the tree container to fill the browser */
function adjustTreeContainer() {
  const treeContainer = document.getElementById("tree-container");
  const header = document.querySelector("header");
  const toolbar = document.querySelector(".toolbar");
  const totalHeaderHeight = header.offsetHeight + toolbar.offsetHeight;
  
  treeContainer.style.height = `${window.innerHeight - totalHeaderHeight}px`;
  
  // Force SVG to match container size
  const svg = document.getElementById("tree-svg");
  svg.setAttribute("width", treeContainer.offsetWidth);
  svg.setAttribute("height", treeContainer.offsetHeight);
}

/* ---------- Rendering with D3 ---------- */
function render() {
  const svg = d3.select("#tree-svg");
  svg.selectAll("*").remove();

  const linesGroup = svg.append("g").attr("id", "lines-group");
  const nodesGroup = svg.append("g").attr("id", "nodes-group");

  drawRelationshipLines(linesGroup);

  // Draw nodes
  const nodes = nodesGroup.selectAll(".person-node")
    .data(familyMembers, d => d.id);

  // Remove old nodes
  nodes.exit().remove();

  // Create new nodes
  const nodeEnter = nodes.enter()
    .append("g")
    .attr("class", d => `person-node ${d.gender || ''}`)
    .attr("transform", d => `translate(${d.x},${d.y})`);

  // Add circle (bottom layer)
  nodeEnter.append("circle")
    .attr("r", 30)
    .attr("fill", d => d.gender === "female" ? "#e84393" : "#3498db");

  // Add white background with border (middle layer)
  nodeEnter.append("rect")
    .attr("x", -60)
    .attr("y", 35)
    .attr("width", 120)
    .attr("height", 30)
    .attr("fill", "white")
    .attr("stroke", "#2980b9")
    .attr("stroke-width", 2)
    .attr("rx", 4);

  // Add name text (top layer)
  const nameLabels = nodeEnter.append("text")
    .attr("x", 0)
    .attr("y", 50)  // Adjusted to be vertically centered
    .attr("dominant-baseline", "middle")  // Add this for vertical centering
    .attr("text-anchor", "middle")
    .attr("fill", "#2c3e50")
    .attr("font-weight", "bold");

  // Handle text wrapping for names
  nameLabels.each(function(d) {
    const text = d3.select(this);
    const words = d.name.split(' ');
    
    if (words.length > 1) {
      // Split on last name
      const lastName = words.pop();
      const firstNames = words.join(' ');
      
      text.append("tspan")
        .attr("x", 0)
        .attr("dy", "-0.5em")  // Adjusted spacing
        .text(firstNames);
      
      text.append("tspan")
        .attr("x", 0)
        .attr("dy", "1.2em")
        .text(lastName);
    } else {
      // Single word name - centered vertically
      text.text(d.name);
    }
  });

  // Update existing nodes
  nodes.attr("transform", d => `translate(${d.x},${d.y})`);

  // Add drag behavior
  nodeEnter.call(d3.drag()
    .on("start", dragStarted)
    .on("drag", dragged)
    .on("end", dragEnded)
  );

  // Add right-click behavior
  nodeEnter.on("contextmenu", (event, d) => {
    event.preventDefault();
    event.stopPropagation();
    showContextMenu(event, d);
  });

  // Center the view
  centerNodes();
  if (familyAtlasMap && document.getElementById("family-atlas").classList.contains("visible")) {
    initializeFamilyAtlas();
  }
}

// Text wrapping function
function wrapText(text, width) {
  text.each(function() {
    const text = d3.select(this);
    const words = text.text().split(/\s+/);
    const lines = [];
    let line = [];
    
    words.forEach(word => {
      line.push(word);
      if (line.join(' ').length > 10) {
        lines.push(line.join(' '));
        line = [];
      }
    });
    if (line.length) lines.push(line.join(' '));
    
    text.text(null);
    lines.forEach((line, i) => {
      text.append("tspan")
        .attr("x", 0)
        .attr("dy", i ? "1.1em" : 0)
        .text(line);
    });
  });
}

// Generate timeline view
function renderTimeline() {
  const timelineContent = document.querySelector(".timeline-content");
  timelineContent.innerHTML = "";

  // Create timeline scale
  const dates = familyMembers
    .map(m => new Date(m.birth))
    .filter(d => !isNaN(d.getTime()));

  if (dates.length === 0) return;

  const minDate = new Date(Math.min(...dates));
  const maxDate = new Date(Math.max(...dates));
  
  const timeScale = d3.scaleTime()
    .domain([minDate, maxDate])
    .range([50, window.innerWidth - 50]);

  // Add timeline items
  familyMembers.forEach(member => {
    if (!member.birth) return;
    
    const birthDate = new Date(member.birth);
    const item = document.createElement("div");
    item.className = "timeline-item";
    item.style.left = `${timeScale(birthDate)}px`;
    item.innerHTML = `
      <strong>${member.name}</strong><br>
      ${member.birth}${member.death ? ` - ${member.death}` : ''}
    `;
    
    item.onclick = () => {
      window.currentContextMember = member;
      showInfoModal(member);
    };
    
    timelineContent.appendChild(item);
  });
}

// Quick navigation to relatives
function setupQuickNav() {
  const nav = d3.select(".quick-nav");
  
  nav.selectAll("button")
    .data([
      { icon: "👆", action: "parents" },
      { icon: "👇", action: "children" },
      { icon: "👫", action: "siblings" },
      { icon: "💑", action: "spouse" }
    ])
    .enter()
    .append("button")
    .html(d => d.icon)
    .on("click", (e, d) => navigateToRelatives(d.action));
}

function navigateToRelatives(type) {
  if (!window.currentContextMember) return;
  
  const member = window.currentContextMember;
  const relatives = findRelatives(member, type);
  
  if (relatives.length) {
    highlightNodes(relatives);
    centerOnNodes(relatives);
  }
}

// Auto-arrange layout
function autoArrangeLayout() {
  const generations = groupByGeneration();
  const levelHeight = 150;
  
  generations.forEach((members, level) => {
    const levelWidth = window.innerWidth / (members.length + 1);
    members.forEach((member, i) => {
      member.x = levelWidth * (i + 1);
      member.y = level * levelHeight + 100;
    });
  });
  
  saveData();
  render();
}

/* ---------- Zoom & Pan ---------- */
function setupZoom() {
  const svg = d3.select("#tree-svg").attr("width", "100%").attr("height", "100%");
  zoom = d3
    .zoom()
    .scaleExtent([0.1, 3]) // Change from default [0.5, 2] to allow more zoom out
    .on("zoom", (event) => {
      svg.select("#lines-group").attr("transform", event.transform);
      svg.select("#nodes-group").attr("transform", event.transform);
    });
  svg.call(zoom);
}

/* Auto-center nodes by bounding box */
function centerNodes() {
  if (!familyMembers.length) return;
  const container = document.getElementById("tree-container");
  const width = container.clientWidth;
  const height = container.clientHeight;

  const minX = d3.min(familyMembers, (d) => d.x);
  const maxX = d3.max(familyMembers, (d) => d.x);
  const minY = d3.min(familyMembers, (d) => d.y);
  const maxY = d3.max(familyMembers, (d) => d.y);

  const nodesWidth = maxX - minX;
  const nodesHeight = maxY - minY;
  const margin = 100;
  const scale = Math.min(
    width / (nodesWidth + margin),
    height / (nodesHeight + margin)
  );
  const finalScale = isFinite(scale) && scale > 0 ? scale : 1;
  const offsetX = (width - nodesWidth * finalScale) / 2;
  const offsetY = (height - nodesHeight * finalScale) / 2;

  const transform = d3.zoomIdentity
    .translate(offsetX - minX * finalScale, offsetY - minY * finalScale)
    .scale(finalScale);

  d3.select("#tree-svg").call(zoom.transform, transform);
}

function sortByGeneration() {
  const componentParent = new Map(familyMembers.map((member) => [member.id, member.id]));
  function findComponent(memberId) {
    const parentId = componentParent.get(memberId);
    if (parentId !== memberId) componentParent.set(memberId, findComponent(parentId));
    return componentParent.get(memberId);
  }

  function joinComponents(firstId, secondId) {
    const first = findComponent(firstId);
    const second = findComponent(secondId);
    if (first !== second) componentParent.set(second, first);
  }

  relationships.filter((relationship) => ["spouse", "sibling"].includes(relationship.type))
    .forEach((relationship) => {
      if (componentParent.has(relationship.from) && componentParent.has(relationship.to)) {
        joinComponents(relationship.from, relationship.to);
      }
    });

  const parentIdsByChild = new Map();
  getParentChildRelationships().forEach((relationship) => {
    if (!parentIdsByChild.has(relationship.to)) parentIdsByChild.set(relationship.to, new Set());
    parentIdsByChild.get(relationship.to).add(relationship.from);
  });
  parentIdsByChild.forEach((parentIds) => {
    const parents = [...parentIds];
    for (let index = 1; index < parents.length; index++) {
      joinComponents(parents[0], parents[index]);
    }
  });

  const parentIdsByMember = new Map();
  getParentChildRelationships().forEach((relationship) => {
    if (!parentIdsByMember.has(relationship.to)) parentIdsByMember.set(relationship.to, []);
    parentIdsByMember.get(relationship.to).push(relationship.from);
  });
  const spouseIdsByMember = new Map();
  relationships.filter((relationship) => relationship.type === "spouse").forEach((relationship) => {
    if (!spouseIdsByMember.has(relationship.from)) spouseIdsByMember.set(relationship.from, []);
    if (!spouseIdsByMember.has(relationship.to)) spouseIdsByMember.set(relationship.to, []);
    spouseIdsByMember.get(relationship.from).push(relationship.to);
    spouseIdsByMember.get(relationship.to).push(relationship.from);
  });

  function getMemberParentComponents(memberId) {
    const ownParents = parentIdsByMember.get(memberId) || [];
    const parentIds = ownParents.length
      ? ownParents
      : (spouseIdsByMember.get(memberId) || []).flatMap((spouseId) => parentIdsByMember.get(spouseId) || []);
    return [...new Set(parentIds.map(findComponent))].sort((a, b) => a - b);
  }

  const membersByComponent = new Map();
  familyMembers.forEach((member) => {
    const componentId = findComponent(member.id);
    if (!membersByComponent.has(componentId)) membersByComponent.set(componentId, []);
    membersByComponent.get(componentId).push(member);
  });

  const parentsByComponent = new Map();
  getParentChildRelationships().forEach((relationship) => {
    const parentComponent = findComponent(relationship.from);
    const childComponent = findComponent(relationship.to);
    if (parentComponent === childComponent) return;
    if (!parentsByComponent.has(childComponent)) parentsByComponent.set(childComponent, new Set());
    parentsByComponent.get(childComponent).add(parentComponent);
  });

  const generationGroupByComponent = new Map(
    [...membersByComponent.keys()].map((componentId) => [componentId, componentId])
  );
  function findGenerationGroup(componentId) {
    const parentId = generationGroupByComponent.get(componentId);
    if (parentId !== componentId) {
      generationGroupByComponent.set(componentId, findGenerationGroup(parentId));
    }
    return generationGroupByComponent.get(componentId);
  }

  function joinGenerationGroups(firstId, secondId) {
    const first = findGenerationGroup(firstId);
    const second = findGenerationGroup(secondId);
    if (first !== second) generationGroupByComponent.set(second, first);
  }

  relationships.filter((relationship) => relationship.type === "spouse").forEach((relationship) => {
    const firstParentGroups = (parentIdsByMember.get(relationship.from) || [])
      .map(findComponent);
    const secondParentGroups = (parentIdsByMember.get(relationship.to) || [])
      .map(findComponent);
    const spouseParentGroups = [...new Set([...firstParentGroups, ...secondParentGroups])];
    for (let index = 1; index < spouseParentGroups.length; index++) {
      joinGenerationGroups(spouseParentGroups[0], spouseParentGroups[index]);
    }
  });

  const parentGroupsByGenerationGroup = new Map();
  parentsByComponent.forEach((parentComponentIds, childComponentId) => {
    const childGroupId = findGenerationGroup(childComponentId);
    parentComponentIds.forEach((parentComponentId) => {
      const parentGroupId = findGenerationGroup(parentComponentId);
      if (parentGroupId === childGroupId) return;
      if (!parentGroupsByGenerationGroup.has(childGroupId)) {
        parentGroupsByGenerationGroup.set(childGroupId, new Set());
      }
      parentGroupsByGenerationGroup.get(childGroupId).add(parentGroupId);
    });
  });

  const generationByGroup = new Map();
  const visiting = new Set();
  function getGeneration(groupId) {
    if (generationByGroup.has(groupId)) return generationByGroup.get(groupId);
    if (visiting.has(groupId)) return 0;
    visiting.add(groupId);
    const parentIds = [...(parentGroupsByGenerationGroup.get(groupId) || [])];
    const generation = parentIds.length
      ? Math.max(...parentIds.map((parentId) => getGeneration(parentId) + 1))
      : 0;
    visiting.delete(groupId);
    generationByGroup.set(groupId, generation);
    return generation;
  }

  const componentsByGeneration = new Map();
  membersByComponent.forEach((members, componentId) => {
    const generation = getGeneration(findGenerationGroup(componentId));
    if (!componentsByGeneration.has(generation)) componentsByGeneration.set(generation, []);
    componentsByGeneration.get(generation).push(componentId);
  });

  const memberGap = 150;
  const familyGap = 70;
  const componentCenters = new Map();

  function getSpouseGroups(members) {
    const memberIds = new Set(members.map((member) => member.id));
    const spouseGroupParent = new Map(members.map((member) => [member.id, member.id]));

    function findSpouseGroup(memberId) {
      const parentId = spouseGroupParent.get(memberId);
      if (parentId !== memberId) {
        spouseGroupParent.set(memberId, findSpouseGroup(parentId));
      }
      return spouseGroupParent.get(memberId);
    }

    relationships.filter((relationship) =>
      relationship.type === "spouse" && memberIds.has(relationship.from) && memberIds.has(relationship.to)
    ).forEach((relationship) => {
      const firstGroup = findSpouseGroup(relationship.from);
      const secondGroup = findSpouseGroup(relationship.to);
      if (firstGroup !== secondGroup) spouseGroupParent.set(secondGroup, firstGroup);
    });

    const groupsByRoot = new Map();
    members.forEach((member) => {
      const root = findSpouseGroup(member.id);
      if (!groupsByRoot.has(root)) groupsByRoot.set(root, []);
      groupsByRoot.get(root).push(member);
    });

    return [...groupsByRoot.values()].map((groupMembers) => {
      const anchors = groupMembers.flatMap((member) => getMemberParentComponents(member.id))
        .map((parentId) => componentCenters.get(parentId))
        .filter(Number.isFinite);
      return {
        members: groupMembers,
        anchorX: anchors.length
          ? anchors.reduce((sum, x) => sum + x, 0) / anchors.length
          : groupMembers.reduce((sum, member) => sum + member.x, 0) / groupMembers.length,
        currentX: groupMembers.reduce((sum, member) => sum + member.x, 0) / groupMembers.length
      };
    }).sort((a, b) => a.anchorX - b.anchorX || a.currentX - b.currentX);
  }

  [...componentsByGeneration.keys()].sort((a, b) => a - b).forEach((generation) => {
    const blocksByParents = new Map();
    (componentsByGeneration.get(generation) || []).forEach((componentId) => {
      const parentComponentIds = [...(parentsByComponent.get(componentId) || [])]
        .sort((a, b) => a - b);
      const key = parentComponentIds.length
        ? `parents:${parentComponentIds.join(":")}`
        : `component:${componentId}`;
      if (!blocksByParents.has(key)) {
        blocksByParents.set(key, { parentComponentIds, componentIds: [] });
      }
      blocksByParents.get(key).componentIds.push(componentId);
    });

    const blocks = [...blocksByParents.values()].map((block) => {
      block.units = block.componentIds.map((componentId) => {
        const members = membersByComponent.get(componentId);
        const spouseGroups = getSpouseGroups(members);
        return {
          componentId,
          members,
          spouseGroups,
          width: spouseGroups.reduce((sum, group) => sum + group.members.length * memberGap, 0) +
            Math.max(0, spouseGroups.length - 1) * familyGap,
          anchorX: spouseGroups.reduce((sum, group) => sum + group.anchorX, 0) / spouseGroups.length
        };
      }).sort((a, b) => a.anchorX - b.anchorX);

      const parentCenters = block.parentComponentIds
        .map((componentId) => componentCenters.get(componentId))
        .filter(Number.isFinite);
      block.anchorX = parentCenters.length
        ? parentCenters.reduce((sum, x) => sum + x, 0) / parentCenters.length
        : block.units.reduce((sum, unit) => sum + unit.anchorX, 0) / block.units.length;
      block.width = block.units.reduce((sum, unit) => sum + unit.width, 0) +
        Math.max(0, block.units.length - 1) * familyGap;
      return block;
    }).sort((a, b) => a.anchorX - b.anchorX);

    let rightEdge = -Infinity;
    blocks.forEach((block) => {
      const minimumCenter = rightEdge === -Infinity
        ? -Infinity
        : rightEdge + familyGap + block.width / 2;
      const blockCenter = Math.max(block.anchorX, minimumCenter);
      let unitLeft = blockCenter - block.width / 2;

      block.units.forEach((unit) => {
        let groupLeft = unitLeft;
        unit.spouseGroups.forEach((group) => {
          const groupWidth = group.members.length * memberGap;
          const groupCenter = groupLeft + groupWidth / 2;
          group.members.sort((first, second) => {
            const firstAnchors = getMemberParentComponents(first.id)
              .map((parentId) => componentCenters.get(parentId))
              .filter(Number.isFinite);
            const secondAnchors = getMemberParentComponents(second.id)
              .map((parentId) => componentCenters.get(parentId))
              .filter(Number.isFinite);
            const firstAnchor = firstAnchors.length
              ? firstAnchors.reduce((sum, x) => sum + x, 0) / firstAnchors.length
              : first.x;
            const secondAnchor = secondAnchors.length
              ? secondAnchors.reduce((sum, x) => sum + x, 0) / secondAnchors.length
              : second.x;
            return firstAnchor - secondAnchor || first.x - second.x;
          });

          group.members.forEach((member, index) => {
            member.x = groupCenter + (index - (group.members.length - 1) / 2) * memberGap;
            member.y = 120 + generation * 280;
          });
          groupLeft += groupWidth + familyGap;
        });
        componentCenters.set(
          unit.componentId,
          unit.members.reduce((sum, member) => sum + member.x, 0) / unit.members.length
        );
        unitLeft += unit.width + familyGap;
      });

      rightEdge = blockCenter + block.width / 2;
    });
  });

  saveData();
  render();
}

/* ---------- Dragging Nodes ---------- */
function dragStarted(event, d) {
  d3.select(this).raise().classed("active", true);
}

function dragged(event, d) {
  d.x = event.x;
  d.y = event.y;
  d3.select(this).attr("transform", `translate(${d.x},${d.y})`);
  updateLines();
}

function dragEnded(event, d) {
  d3.select(this).classed("active", false);
  saveData();
  updateLines();
}

function updateLines() {
  const linesGroup = d3.select("#lines-group");
  linesGroup.selectAll("*").remove();
  drawRelationshipLines(linesGroup);
}

/* ---------- Toolbar & UI ---------- */
function setupUI() {
  // Add Member
  document.getElementById("add-member-btn").onclick = () => {
    showEditModal(null);
  };
  // Export
  document.getElementById("export-btn").onclick = exportData;
  // Import
  document.getElementById("import-file").onchange = importData;
  document.getElementById("sort-generations-btn").onclick = sortByGeneration;
  // Search
  document.getElementById("search-input").addEventListener("input", function(e) {
    const searchTerm = e.target.value.toLowerCase();
    const nodes = d3.selectAll(".person-node");
    
    nodes.style("opacity", d => 
      d.name.toLowerCase().includes(searchTerm) ? 1 : 0.3
    );
  });

  // Add Analytics tab
  const analyticsBtn = document.createElement("button");
  analyticsBtn.textContent = "Analytics";
  analyticsBtn.onclick = showAnalyticsModal;
  document.querySelector(".toolbar").appendChild(analyticsBtn);

  // Add Timeline toggle
  const timelineBtn = document.createElement("button");
  timelineBtn.textContent = "Timeline";
  timelineBtn.onclick = toggleTimeline;
  document.querySelector(".toolbar").appendChild(timelineBtn);

  const atlasBtn = document.createElement("button");
  atlasBtn.id = "family-atlas-btn";
  atlasBtn.textContent = "Family Atlas";
  atlasBtn.setAttribute("aria-controls", "family-atlas");
  atlasBtn.setAttribute("aria-expanded", "false");
  atlasBtn.onclick = toggleFamilyAtlas;
  document.querySelector(".toolbar").appendChild(atlasBtn);

  document.getElementById("atlas-close-btn").onclick = closeFamilyAtlas;
  document.getElementById("atlas-fit-btn").onclick = fitFamilyAtlasPlaces;
  document.getElementById("atlas-decade-slider").addEventListener("input", updateFamilyAtlas);
  document.getElementById("atlas-play-btn").onclick = toggleFamilyAtlasPlayback;
  document.getElementById("atlas-locate-btn").onclick = locateFamilyPlaces;
  document.getElementById("atlas-refresh-btn").onclick = refreshFamilyAtlas;
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.getElementById("family-atlas").classList.contains("visible")) {
      closeFamilyAtlas();
    }
  });

  // Add Reset button handler
  document.getElementById("reset-btn").onclick = () => {
    if (confirm("Are you sure you want to reset the family tree? This will remove all members and cannot be undone.")) {
      familyMembers = [];
      relationships = [];
      saveData();
      render();
    }
  };

  // Close modals
  document.getElementById("info-close").onclick = () => closeModal("info-modal");
  document.getElementById("edit-close").onclick = () => closeModal("edit-modal");
  document.getElementById("rel-close").onclick = () => closeModal("rel-modal");
  document.getElementById("manage-rel-close").onclick = () =>
    closeModal("manage-rel-modal");

  // Hide context menu if clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#context-menu")) hideContextMenu();
  });
  // Hide context menu if right-click outside a node
  document
    .getElementById("tree-container")
    .addEventListener("contextmenu", (e) => {
      if (!e.target.closest(".person-node")) hideContextMenu();
    });

  setupContextMenuActions();
}

function setupContextMenuActions() {
  document.getElementById("ctx-view-info").onclick = () => {
    hideContextMenu();
    if (window.currentContextMember) showInfoModal(window.currentContextMember);
  };
  document.getElementById("ctx-edit-member").onclick = () => {
    hideContextMenu();
    if (window.currentContextMember) showEditModal(window.currentContextMember);
  };
  document.getElementById("ctx-add-relationship").onclick = () => {
    hideContextMenu();
    if (window.currentContextMember) {
      showRelationshipModal(window.currentContextMember);
    }
  };
  document.getElementById("ctx-manage-relationships").onclick = () => {
    hideContextMenu();
    if (window.currentContextMember) {
      showManageRelationshipsModal(window.currentContextMember);
    }
  };
  document.getElementById("ctx-delete-member").onclick = () => {
    hideContextMenu();
    if (window.currentContextMember && confirm("Delete this member?")) {
      familyMembers = familyMembers.filter(
        (m) => m.id !== window.currentContextMember.id
      );
      relationships = relationships.filter(
        (r) =>
          r.from !== window.currentContextMember.id &&
          r.to !== window.currentContextMember.id
      );
      saveData();
      render();
    }
  };
}

function getAnalytics() {
  return {
    totalMembers: familyMembers.length,
    averageAge: calculateAverageAge(),
    generations: calculateGenerations(),
    relationshipTypes: countRelationshipTypes(),
    birthsByDecade: groupBirthsByDecade(),
    livingMembers: familyMembers.filter(m => !m.death).length,
    genderDistribution: calculateGenderDistribution(),
    oldestMember: findOldestMember(),
    youngestMember: findYoungestMember(),
    commonBirthPlaces: findCommonBirthPlaces(),
    averageLifespan: calculateAverageLifespan(),
    familyLongevity: calculateFamilyLongevity(),
    siblingStats: calculateSiblingStats(),
    monthlyBirths: calculateMonthlyBirths()
  };
}

// Add these new analytics functions
function calculateGenderDistribution() {
  return familyMembers.reduce((acc, member) => {
    acc[member.gender || 'unspecified'] = (acc[member.gender || 'unspecified'] || 0) + 1;
    return acc;
  }, {});
}

function findOldestMember() {
  return familyMembers
    .filter(m => m.birth)
    .sort((a, b) => new Date(a.birth) - new Date(b.birth))[0];
}

function findYoungestMember() {
  return familyMembers
    .filter(m => m.birth)
    .sort((a, b) => new Date(b.birth) - new Date(a.birth))[0];
}

function findCommonBirthPlaces() {
  return familyMembers
    .filter(m => m.birthPlace)
    .reduce((acc, member) => {
      acc[member.birthPlace] = (acc[member.birthPlace] || 0) + 1;
      return acc;
    }, {});
}

function calculateAverageLifespan() {
  const deceased = familyMembers.filter(m => m.birth && m.death);
  if (!deceased.length) return 0;
  
  const lifespans = deceased.map(m => {
    const birth = new Date(m.birth);
    const death = new Date(m.death);
    return (death - birth) / (1000 * 60 * 60 * 24 * 365.25);
  });
  
  return (lifespans.reduce((a, b) => a + b, 0) / lifespans.length).toFixed(1);
}

function calculateFamilyLongevity() {
  const dates = familyMembers
    .map(m => m.birth)
    .filter(d => d)
    .map(d => new Date(d));
  
  if (!dates.length) return 0;
  
  const earliest = new Date(Math.min(...dates));
  const latest = new Date();
  return Math.floor((latest - earliest) / (1000 * 60 * 60 * 24 * 365.25));
}

function calculateSiblingStats() {
  const siblingGroups = new Map();
  
  getParentChildRelationships()
    .forEach(r => {
      const siblings = getParentChildRelationships()
        .filter(r2 => r2.from === r.from)
        .map(r2 => r2.to);
      
      siblings.forEach(s => siblingGroups.set(s, siblings.length));
    });
  
  const sizes = Array.from(siblingGroups.values());
  return {
    averageSiblings: sizes.length ? 
      (sizes.reduce((a, b) => a + b, 0) / sizes.length).toFixed(1) : 0,
    maxSiblings: sizes.length ? Math.max(...sizes) : 0
  };
}

function calculateMonthlyBirths() {
  return familyMembers
    .filter(m => m.birth)
    .reduce((acc, member) => {
      const month = new Date(member.birth).getMonth();
      acc[month] = (acc[month] || 0) + 1;
      return acc;
    }, {});
}

/* ---------- Import/Export ---------- */
function exportData() {
  const data = { familyMembers, relationships };
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "family_tree.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = JSON.parse(reader.result);
      familyMembers = obj.familyMembers || [];
      relationships = obj.relationships || [];
      saveData();
      // If you want zero popups, remove alerts
      // alert("Imported successfully!");
      render();
    } catch (err) {
      // alert("Invalid JSON file");
      // For no popups, just ignore or console.error
      console.error("Invalid JSON file:", err);
    }
  };
  reader.readAsText(file);
}

function toggleTimeline() {
  const timeline = document.querySelector(".timeline-panel");
  timeline.classList.toggle("visible");
  if (timeline.classList.contains("visible")) {
    renderTimeline();
  }
}

function toggleFamilyAtlas() {
  const panel = document.getElementById("family-atlas");
  if (panel.classList.contains("visible")) {
    closeFamilyAtlas();
    return;
  }

  familyAtlasReturnFocus = document.activeElement;
  panel.classList.add("visible");
  panel.setAttribute("aria-hidden", "false");
  document.getElementById("family-atlas-btn").setAttribute("aria-expanded", "true");
  document.getElementById("atlas-close-btn").focus();
  initializeFamilyAtlas();
}

function closeFamilyAtlas() {
  const panel = document.getElementById("family-atlas");
  panel.classList.remove("visible");
  panel.setAttribute("aria-hidden", "true");
  document.getElementById("family-atlas-btn").setAttribute("aria-expanded", "false");
  stopFamilyAtlasPlayback();
  if (familyAtlasReturnFocus && typeof familyAtlasReturnFocus.focus === "function") {
    familyAtlasReturnFocus.focus();
  }
}

function initializeFamilyAtlas() {
  const status = document.getElementById("atlas-status");
  if (!window.L) {
    status.textContent = "The map library could not load. Check your internet connection and reopen the atlas.";
    return;
  }

  if (!familyAtlasMap) {
    familyAtlasMap = L.map("family-map", { worldCopyJump: true }).setView([25, 0], 2);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(familyAtlasMap);
    familyAtlasMarkers = L.layerGroup().addTo(familyAtlasMap);
  }

  const years = getFamilyAtlasEvents().map((event) => event.year);
  const slider = document.getElementById("atlas-decade-slider");
  if (years.length) {
    const firstDecade = Math.floor(Math.min(...years) / 10) * 10;
    const lastDecade = Math.floor(Math.max(...years) / 10) * 10;
    const previousDecade = Number(slider.value);
    const wasInitialized = slider.dataset.initialized === "true";
    slider.min = String(firstDecade);
    slider.max = String(Math.max(firstDecade, lastDecade));
    slider.value = String(wasInitialized
      ? Math.min(lastDecade, Math.max(firstDecade, previousDecade))
      : lastDecade);
    slider.dataset.initialized = "true";
    slider.disabled = false;
  } else {
    slider.min = "0";
    slider.max = "0";
    slider.value = "0";
    slider.disabled = true;
  }

  updateFamilyAtlas();
  requestAnimationFrame(() => familyAtlasMap.invalidateSize());
}

function getFamilyAtlasEvents() {
  const events = [];
  familyMembers.forEach((member) => {
    [
      { type: "birth", date: member.birth, place: member.birthPlace },
      { type: "death", date: member.death, place: member.deathPlace }
    ].forEach(({ type, date, place }) => {
      if (!date || !place || !String(place).trim()) return;
      const parsedDate = new Date(date);
      if (Number.isNaN(parsedDate.getTime())) return;
      const location = member[`${type}Location`];
      const matchingPlace = normalizeMapPlace(place);
      const coordinates = location && normalizeMapPlace(location.place) === matchingPlace
        ? { lat: Number(location.lat), lon: Number(location.lon) }
        : null;
      const validCoordinates = coordinates && Number.isFinite(coordinates.lat) && Number.isFinite(coordinates.lon) &&
        Math.abs(coordinates.lat) <= 90 && Math.abs(coordinates.lon) <= 180;
      events.push({
        member,
        type,
        date,
        year: parsedDate.getFullYear(),
        place: String(place).trim(),
        coordinates: validCoordinates ? coordinates : null
      });
    });
  });
  return events;
}

function normalizeMapPlace(place) {
  return String(place || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function updateFamilyAtlas() {
  if (!familyAtlasMap || !familyAtlasMarkers) return;
  familyAtlasMarkers.clearLayers();

  const decade = Number(document.getElementById("atlas-decade-slider").value);
  const events = getFamilyAtlasEvents().filter((event) => event.year >= decade && event.year < decade + 10);
  const mappedEvents = events.filter((event) => event.coordinates);
  const groups = new Map();
  mappedEvents.forEach((event) => {
    const { lat, lon } = event.coordinates;
    const key = `${lat.toFixed(4)}:${lon.toFixed(4)}`;
    if (!groups.has(key)) groups.set(key, { lat, lon, events: [] });
    groups.get(key).events.push(event);
  });

  groups.forEach((group) => {
    const births = group.events.filter((event) => event.type === "birth").length;
    const deaths = group.events.length - births;
    const color = births && deaths ? "#c98a37" : births ? "#27765b" : "#c65e4d";
    const marker = L.circleMarker([group.lat, group.lon], {
      radius: Math.min(28, 10 + Math.sqrt(group.events.length) * 4),
      color: "#ffffff",
      weight: 2,
      fillColor: color,
      fillOpacity: 0.84
    });
    marker.bindTooltip(String(group.events.length), { direction: "top", className: "atlas-marker-tooltip" });
    marker.bindPopup(createFamilyAtlasPopup(group.events));
    familyAtlasMarkers.addLayer(marker);
  });

  const decadeLabel = decade === 0 && !events.length ? "No dates" : `${decade}s`;
  document.getElementById("atlas-decade").textContent = decadeLabel;
  const allEvents = getFamilyAtlasEvents();
  const allMapped = allEvents.filter((event) => event.coordinates).length;
  const missingPlaces = new Set(allEvents.filter((event) => !event.coordinates).map((event) => normalizeMapPlace(event.place)));
  document.getElementById("atlas-summary").textContent = events.length
    ? `${events.length} recorded event${events.length === 1 ? "" : "s"} · ${mappedEvents.length} mapped · ${groups.size} hotspot${groups.size === 1 ? "" : "s"}`
    : allEvents.length ? `No recorded events in the ${decadeLabel} decade.` : "Add birth/death dates and places to see family hotspots.";

  const locateButton = document.getElementById("atlas-locate-btn");
  locateButton.disabled = familyAtlasBusy || missingPlaces.size === 0;
  locateButton.textContent = familyAtlasBusy ? "Locating..." : missingPlaces.size ? `Locate ${missingPlaces.size} place${missingPlaces.size === 1 ? "" : "s"}` : "All places located";
  const refreshButton = document.getElementById("atlas-refresh-btn");
  refreshButton.disabled = familyAtlasBusy || allEvents.length === 0;
  refreshButton.textContent = familyAtlasBusy && familyAtlasRefreshing ? "Refreshing..." : "Refresh places";
  if (!familyAtlasBusy) {
    document.getElementById("atlas-status").textContent = allEvents.length
      ? `${allMapped} of ${allEvents.length} dated events have map coordinates. Place names are sent to OpenStreetMap only when you choose Locate places.`
      : "Place names are sent to OpenStreetMap only when you choose Locate places. Results are saved with this family tree.";
  }
  document.getElementById("atlas-play-btn").disabled = document.getElementById("atlas-decade-slider").disabled;
}

function createFamilyAtlasPopup(events) {
  const popup = document.createElement("div");
  popup.className = "atlas-popup";
  const heading = document.createElement("strong");
  heading.textContent = events[0].place;
  popup.appendChild(heading);

  events.forEach((event) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "atlas-popup-event";
    row.textContent = `${event.member.name} · ${event.type === "birth" ? "Born" : "Died"} ${event.year}`;
    row.addEventListener("click", () => {
      window.currentContextMember = event.member;
      closeFamilyAtlas();
      showInfoModal(event.member);
    });
    popup.appendChild(row);
  });
  return popup;
}

function fitFamilyAtlasPlaces() {
  if (!familyAtlasMap) return;
  const points = getFamilyAtlasEvents()
    .filter((event) => event.coordinates)
    .map((event) => [event.coordinates.lat, event.coordinates.lon]);
  if (points.length === 1) familyAtlasMap.setView(points[0], 6);
  else if (points.length) familyAtlasMap.fitBounds(L.latLngBounds(points).pad(0.18), { maxZoom: 7 });
}

function toggleFamilyAtlasPlayback() {
  if (familyAtlasPlayback) {
    stopFamilyAtlasPlayback();
    return;
  }

  const slider = document.getElementById("atlas-decade-slider");
  const button = document.getElementById("atlas-play-btn");
  if (slider.disabled || Number(slider.value) >= Number(slider.max)) return;
  button.textContent = "Pause";
  button.setAttribute("aria-label", "Pause timeline");
  familyAtlasPlayback = window.setInterval(() => {
    const nextDecade = Number(slider.value) + 10;
    if (nextDecade > Number(slider.max)) {
      stopFamilyAtlasPlayback();
      return;
    }
    slider.value = String(nextDecade);
    updateFamilyAtlas();
  }, 900);
}

function stopFamilyAtlasPlayback() {
  if (familyAtlasPlayback) window.clearInterval(familyAtlasPlayback);
  familyAtlasPlayback = null;
  const button = document.getElementById("atlas-play-btn");
  if (button) {
    button.textContent = "Play";
    button.setAttribute("aria-label", "Play timeline");
  }
}

function refreshFamilyAtlas() {
  if (familyAtlasBusy) return;
  initializeFamilyAtlas();
  locateFamilyPlaces(true);
}

async function locateFamilyPlaces(refreshExisting = false) {
  if (familyAtlasBusy) return;
  const events = getFamilyAtlasEvents();
  const places = [...new Set(events.filter((event) => refreshExisting || !event.coordinates).map((event) => event.place))];
  if (!places.length) return;

  familyAtlasBusy = true;
  familyAtlasRefreshing = refreshExisting;
  updateFamilyAtlas();
  let located = 0;
  let notFound = 0;
  const locationsByPlace = new Map();
  try {
    for (let index = 0; index < places.length; index++) {
      if (index > 0) await new Promise((resolve) => window.setTimeout(resolve, 1100));
      const place = places[index];
      try {
        const query = new URLSearchParams({ q: place, format: "jsonv2", limit: "1" });
        const response = await fetch(`https://nominatim.openstreetmap.org/search?${query}`, {
          headers: { Accept: "application/json" }
        });
        if (!response.ok) throw new Error(`Geocoder returned ${response.status}`);
        const results = await response.json();
        const result = results[0];
        if (!result) {
          notFound++;
          continue;
        }
        const coordinates = { lat: Number(result.lat), lon: Number(result.lon) };
        if (!Number.isFinite(coordinates.lat) || !Number.isFinite(coordinates.lon)) {
          notFound++;
          continue;
        }
        locationsByPlace.set(normalizeMapPlace(place), { place, ...coordinates });
        located++;
      } catch (error) {
        console.warn(`Could not locate ${place}:`, error);
        notFound++;
      }
    }

    familyMembers.forEach((member) => {
      ["birth", "death"].forEach((type) => {
        const place = member[`${type}Place`];
        const location = locationsByPlace.get(normalizeMapPlace(place));
        if (location) member[`${type}Location`] = location;
      });
    });
    saveData();
  } finally {
    familyAtlasBusy = false;
    familyAtlasRefreshing = false;
    updateFamilyAtlas();
    document.getElementById("atlas-status").textContent =
      `${refreshExisting ? "Refreshed" : "Located"} ${located} place${located === 1 ? "" : "s"}${notFound ? `; ${notFound} could not be matched` : ""}. Coordinates are saved with this family tree.`;
    fitFamilyAtlasPlaces();
  }
}
