import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import Papa from "papaparse";
import TopBar from "./TopBar";
import CandidateViewer from "./CandidateViewer";
import ClassificationPanel from "./ClassificationPanel";
import PulsarMatches from "./PulsarMatches";
import CandidateSummary from "./CandidateSummary";
import PlotPanel from "./PlotPanel";
import ImageViewer from "./ImageViewer";
import "../styles/review.css";

export default function ReviewScreen({
  reviewItems,
  setReviewItems,
  pulsars,
  index,
  setIndex,
  isDarkMode,
  setIsDarkMode
}) {
  const [showZoom, setShowZoom] = useState(false);
  const [filter, setFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortKey, setSortKey] = useState("");
  const [sortOrder, setSortOrder] = useState("asc");

  const filteredItems = useMemo(() => {
    const query = searchTerm.toLowerCase();
    if (filter === "All" && !query && !sortKey) return reviewItems;

    const items = reviewItems.filter(({ candidate }) =>
      (filter === "All" || (candidate.classification || "Unclassified") === filter) &&
      (!query || candidate.png_file.toLowerCase().includes(query))
    );
    return sortKey ? items.sort(compareCandidates(sortKey, sortOrder)) : items;
  }, [reviewItems, filter, searchTerm, sortKey, sortOrder]);

  const total = filteredItems.length;
  const safeIndex = Math.max(0, Math.min(index, total - 1));
  const item = filteredItems[safeIndex];
  const allCandidates = useMemo(() => reviewItems.map(it => it.candidate), [reviewItems]);
  const filteredCandidates = useMemo(() => filteredItems.map(it => it.candidate), [filteredItems]);

  const goNext = () => setIndex(Math.min(safeIndex + 1, Math.max(0, total - 1)));
  const goPrev = () => setIndex(Math.max(safeIndex - 1, 0));

  const handleSetFilter = (newFilter) => {
    setFilter(newFilter);
    setIndex(0); // Reset index when filter changes
  };

  const handleReset = () => {
    if (window.confirm("Are you sure you want to remove all classifications and start from scratch?")) {
      setReviewItems(prev => prev.map(item => ({
        ...item,
        candidate: {
          ...item.candidate,
          classification: "Unclassified"
        }
      })));
      setIndex(0);
    }
  };

  const setClass = label => {
    if (!item) return;
    const changesLabel = item.candidate.classification !== label;
    const leavesFilter = filter !== "All" && filter !== label;
    const nextIndex = leavesFilter
      ? Math.max(0, Math.min(safeIndex, total - 2))
      : Math.min(safeIndex + 1, total - 1);

    // Commit the label and selection together before accepting another input.
    flushSync(() => {
      if (changesLabel) {
        const originalIndex = reviewItems.indexOf(item);
        setReviewItems(prev => {
          const updated = prev.slice();
          updated[originalIndex] = {
            ...item,
            candidate: { ...item.candidate, classification: label },
          };
          return updated;
        });
      }
      setIndex(nextIndex);
    });
  };

  const handleSave = () => {
    // Export modified version of original CSV
    const dataToSave = reviewItems.map(item => {
      // Use _originalRow to ensure all columns are preserved
      const originalRow = item.candidate._originalRow || item.candidate;
      return {
        ...originalRow,
        classification: item.candidate.classification || "Unclassified"
      };
    });

    const csv = Papa.unparse(dataToSave);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "classifications_modified.csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleKeyDown = useEffectEvent(e => {
    if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;

    if (showZoom) {
      if (e.key === "Escape") {
        setShowZoom(false);
        e.preventDefault();
      }
      return;
    }

    const key = e.key.toLowerCase();
    if (key === "arrowright") goNext();
    else if (key === "arrowleft") goPrev();
    else if (key === "p") setClass("Known Pulsar");
    else if (key === "1") setClass("Tier 1");
    else if (key === "2") setClass("Tier 2");
    else if (key === "n") setClass("Noise");
    else if (key === "r") setClass("RFI");
    else if (key === "z") setShowZoom(prev => !prev);
    else return;

    e.preventDefault();
    if (key !== "arrowright" && key !== "arrowleft") e.stopPropagation();
  });

  useEffect(() => {
    const handler = event => handleKeyDown(event);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleSelectCandidate = (cand) => {
    // A plot point can still refer to the previous version of a classified row.
    const matchesRow = ({ candidate }) => candidate === cand ||
      (cand._originalRow && candidate._originalRow === cand._originalRow);
    const filteredIdx = filteredItems.findIndex(matchesRow);
    if (filteredIdx !== -1) {
      setIndex(filteredIdx);
    } else {
      const selected = reviewItems.find(matchesRow);
      if (selected) {
        const allItems = sortKey
          ? reviewItems.slice().sort(compareCandidates(sortKey, sortOrder))
          : reviewItems;
        setFilter("All");
        setSearchTerm("");
        setIndex(allItems.indexOf(selected));
      }
    }
  };

  const sortOptions = [
    { label: "FFT DM", column: "dm_old" },
    { label: "Optimised DM", column: "dm_new" },
    { label: "FFT Spin Frequency", column: "f0_old" },
    { label: "Optimised Spin Frequency", column: "f0_new" },
    { label: "FTT S/N", column: "S/N_old" },
    { label: "Folded S/N", column: "S/N_new" },
    { label: "Filename", column: "png_file" }
  ];

  if (!reviewItems || reviewItems.length === 0) {
    return <div className="review-grid"><p>No data loaded</p></div>;
  }

  return (
    <div className="review-grid">
      <TopBar
        index={total > 0 ? safeIndex : 0}
        setIndex={setIndex}
        total={total}
        onSave={handleSave}
        onZoom={() => total > 0 && setShowZoom(true)}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        onReset={handleReset}
        allCandidates={allCandidates}
        onSelectCandidate={handleSelectCandidate}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
      />
      <div className="main">
        <div className="left-column">
          {total > 0 ? (
            <>
              <CandidateViewer
                image={item.image}
                nextImage={filteredItems[safeIndex + 1]?.image}
                followingImage={filteredItems[safeIndex + 2]?.image}
                onZoom={() => setShowZoom(true)}
              />
              <CandidateSummary candidate={item.candidate} />
            </>
          ) : (
            <div className="no-matches-message">
              <p>No candidates match the current filter.</p>
            </div>
          )}
        </div>
        <div className="right-column">
          <ClassificationPanel
            candidate={item?.candidate}
            onClassify={setClass}
          />

          <div className="side-controls">
            <div className="filter-group-horizontal">
              <h3 className="section-title-small">Sort</h3>
              <div className="filter-controls">
                <select
                  value={sortKey}
                  onChange={e => setSortKey(e.target.value)}
                  className="side-select"
                >
                  <option value="">None</option>
                  {sortOptions.map(opt => (
                    <option key={opt.column} value={opt.column}>{opt.label}</option>
                  ))}
                </select>
                <select
                  value={sortOrder}
                  onChange={e => setSortOrder(e.target.value)}
                  className="side-select order-select"
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </div>
            </div>

            <div className="filter-group-horizontal">
              <h3 className="section-title-small">Filter</h3>
              <select
                value={filter}
                onChange={e => handleSetFilter(e.target.value)}
                className="side-select full-width"
              >
                <option value="All">All Candidates</option>
                <option value="Unclassified">Unclassified</option>
                <option value="Known Pulsar">Known Pulsar</option>
                <option value="Tier 1">Tier 1</option>
                <option value="Tier 2">Tier 2</option>
                <option value="Noise">Noise</option>
                <option value="RFI">RFI</option>
              </select>
            </div>
          </div>

          <PulsarMatches
            candidate={item ? item.candidate : null}
            pulsars={pulsars}
          />

          <PlotPanel
            allCandidates={allCandidates}
            filteredCandidates={filteredCandidates}
            currentCandidate={item ? item.candidate : null}
            onSelectCandidate={handleSelectCandidate}
          />
        </div>
      </div>

      {showZoom && item && (
        <ImageViewer
          image={item.image}
          onClose={() => setShowZoom(false)}
        />
      )}
    </div>
  );
}

function compareCandidates(sortKey, sortOrder) {
  return (a, b) => {
    let valA = a.candidate[sortKey];
    let valB = b.candidate[sortKey];
    const numA = parseFloat(valA);
    const numB = parseFloat(valB);
    if (!isNaN(numA) && !isNaN(numB)) {
      valA = numA;
      valB = numB;
    }

    if (valA < valB) return sortOrder === "asc" ? -1 : 1;
    if (valA > valB) return sortOrder === "asc" ? 1 : -1;
    return 0;
  };
}
