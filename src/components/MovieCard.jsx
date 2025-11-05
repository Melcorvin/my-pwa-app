import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const DETAILS_URL = (id, apiKey) => `https://www.omdbapi.com/?i=${id}&apikey=${apiKey}&plot=full`;

function extractYouTubeID(urlOrId) {
  if (!urlOrId) return null;
  const idRegex = /^[a-zA-Z0-9_-]{11}$/;
  const maybe = (urlOrId || "").trim();
  if (idRegex.test(maybe)) return maybe;
  try {
    const url = new URL(maybe);
    if (url.hostname.includes("youtu.be")) return url.pathname.slice(1);
    if (url.searchParams && url.searchParams.get("v")) return url.searchParams.get("v");
    const parts = url.pathname.split("/").filter(Boolean);
    return parts.length ? parts[parts.length - 1] : null;
  } catch (e) {
    return idRegex.test(maybe) ? maybe : null;
  }
}

function MovieCard({ movie, isFavorite = false, onAddFavorite, onRemoveFavorite, apiKey }) {
  const API_KEY = apiKey || import.meta.env.VITE_OMDB_KEY;
  const TMDB_KEY = import.meta.env.VITE_TMDB_KEY || null;
  const YT_KEY = import.meta.env.VITE_YT_API_KEY || null;

  const [showModal, setShowModal] = useState(false);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [trailerKeys, setTrailerKeys] = useState([]); // {key,name,source}
  const [currentTrailerIndex, setCurrentTrailerIndex] = useState(0);
  const [trailerInputCard, setTrailerInputCard] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setShowModal(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!showModal) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev || ""; };
  }, [showModal]);

  const openDetails = async () => {
    setShowModal(true);
    if (details) {
      // if already have details but no trailers, try fetching trailers
      if ((trailerKeys.length === 0) && (YT_KEY || TMDB_KEY)) {
        fetchTrailers(details);
      }
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(DETAILS_URL(movie.imdbID, API_KEY));
      const data = res.data;
      if (data && data.Response === "True") {
        setDetails(data);
        if (YT_KEY || TMDB_KEY) fetchTrailers(data);
      } else {
        setError(data?.Error || "Details not available");
      }
    } catch (err) {
      setError("Failed to fetch details");
    } finally {
      setLoading(false);
    }
  };

  async function fetchTrailers(omdbDetails) {
    // try YouTube API first if available
    if (YT_KEY) {
      try {
        const q = encodeURIComponent(`${omdbDetails.Title} official trailer`);
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${q}&key=${YT_KEY}&type=video&maxResults=3`;
        const r = await fetch(url);
        if (r.ok) {
          const j = await r.json();
          if (j.items && j.items.length) {
            const mapped = j.items.map(i => ({ key: i.id.videoId, name: i.snippet.title, source: "youtube" }));
            if (mapped.length) {
              setTrailerKeys(mapped);
              setCurrentTrailerIndex(0);
              return;
            }
          }
        }
      } catch (e) {
        // ignore, fallback to TMDB
      }
    }

    // then try TMDB
    if (TMDB_KEY) {
      try {
        const title = omdbDetails.Title || "";
        const yearMatch = (omdbDetails.Year || "").match(/\d{4}/);
        const year = yearMatch ? yearMatch[0] : "";
        const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(title)}${year ? `&year=${year}` : ""}`;
        const s = await fetch(searchUrl);
        if (s.ok) {
          const sdata = await s.json();
          if (sdata && sdata.results && sdata.results.length > 0) {
            const tmdbId = sdata.results[0].id;
            const videosUrl = `https://api.themoviedb.org/3/movie/${tmdbId}/videos?api_key=${TMDB_KEY}`;
            const v = await fetch(videosUrl);
            if (v.ok) {
              const vdata = await v.json();
              if (vdata && vdata.results && vdata.results.length > 0) {
                const mapped = vdata.results.filter(vid => vid.site === "YouTube" && vid.key).map(vid => ({ key: vid.key, name: vid.name || vid.type, source: "tmdb" }));
                if (mapped.length) {
                  setTrailerKeys(mapped);
                  setCurrentTrailerIndex(0);
                  return;
                }
              }
            }
          }
        }
      } catch (e) {
        // ignore
      }
    }

    // otherwise leave trailerKeys empty; UI will allow manual add
  }

  const posterSrc = (movie?.Poster && movie.Poster !== "N/A") ? movie.Poster : "/fallback-poster.png";

  return (
    <div className="bg-white/5 rounded-lg p-2 text-center transform hover:scale-105 transition">
      <button onClick={() => navigate(`/movie/${movie.imdbID}`)} aria-label={`Open ${movie.Title}`} className="block w-full">
        <img src={posterSrc} alt={movie.Title} className="w-full h-56 sm:h-64 object-cover rounded-md" onError={e => { e.target.onerror=null; e.target.src="/fallback-poster.png"; }} />
      </button>

      <h3 className="font-semibold mt-2">{movie.Title}</h3>
      <p className="text-sm text-gray-400">{movie.Year}</p>

      <div className="mt-3 flex justify-center gap-2">
        <button onClick={openDetails} className="bg-indigo-600 px-3 py-1 rounded-md text-sm" aria-haspopup="dialog">Quick view</button>

        <button onClick={() => {
          if (isFavorite) { if (typeof onRemoveFavorite === "function") onRemoveFavorite(movie.imdbID); }
          else { if (typeof onAddFavorite === "function") onAddFavorite(movie); }
        }} className={`px-3 py-1 rounded-md text-sm ${isFavorite ? 'bg-white/10' : 'bg-yellow-500 text-black'}`} aria-pressed={isFavorite}>
          {isFavorite ? 'Remove' : 'Favorite'}
        </button>
      </div>

      {showModal && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70" onClick={() => setShowModal(false)} />

          <div className="relative bg-[#0b0f1a] text-white rounded-lg shadow-xl max-w-3xl w-full mx-2 overflow-auto max-h-[90vh]">
            <div className="p-4 border-b border-white/5 flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold">{movie.Title} <span className="text-sm text-gray-400">({movie.Year})</span></h3>
                <p className="text-sm text-gray-400">{movie.Type}</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-gray-300">✕</button>
            </div>

            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1">
                <img src={posterSrc} alt={movie.Title} className="w-full rounded-md object-cover" onError={e => { e.target.onerror=null; e.target.src="/fallback-poster.png"; }} />
              </div>

              <div className="md:col-span-2">
                {loading && <p className="text-sm text-gray-400">Loading details…</p>}
                {error && <p className="text-sm text-red-400">{error}</p>}

                {details && (
                  <>
                    {trailerKeys && trailerKeys.length > 0 ? (
                      <div className="mb-4">
                        <h4 className="font-semibold">Trailers</h4>
                        <div className="mt-2 bg-black rounded overflow-hidden">
                          <div className="aspect-video">
                            <iframe title="Quick Trailer" src={`https://www.youtube.com/embed/${trailerKeys[currentTrailerIndex].key}`} allowFullScreen className="w-full h-full" />
                          </div>

                          <div className="flex items-center justify-between p-2 bg-white/5">
                            <button onClick={() => setCurrentTrailerIndex(i => (i - 1 + trailerKeys.length) % trailerKeys.length)} className="px-2 py-1 rounded bg-white/10">Prev</button>
                            <div className="text-sm">{trailerKeys[currentTrailerIndex].name || `Trailer ${currentTrailerIndex+1}`} ({currentTrailerIndex+1}/{trailerKeys.length})</div>
                            <button onClick={() => setCurrentTrailerIndex(i => (i + 1) % trailerKeys.length)} className="px-2 py-1 rounded bg-white/10">Next</button>
                          </div>

                          
                        </div>
                      </div>
                    ) : (
                      <div className="mb-4">
                        <h4 className="font-semibold">Trailers</h4>
                        <p className="text-sm text-gray-400 mt-2">No trailers found automatically.</p>

                        <div className="mt-3 flex gap-2 items-center">
                          <input placeholder="YouTube URL or ID" value={trailerInputCard} onChange={e=>setTrailerInputCard(e.target.value)} className="flex-1 px-2 py-1 bg-white/5 rounded text-sm" />
                          <button onClick={() => {
                            const id = extractYouTubeID(trailerInputCard.trim());
                            if (!id) { alert("Invalid YouTube URL or ID"); return; }
                            setTrailerKeys([{ key:id, name:"Custom", source:"manual" }]); setCurrentTrailerIndex(0); setTrailerInputCard("");
                          }} className="px-3 py-1 rounded bg-white/10">Add</button>
                        </div>

                        <div className="mt-2">
                          {(YT_KEY || TMDB_KEY) ? (
                            <div className="flex gap-2">
                              {YT_KEY && <button onClick={async () => {
                                try {
                                  const q = encodeURIComponent(`${details.Title} official trailer`);
                                  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${q}&key=${YT_KEY}&type=video&maxResults=3`;
                                  const r = await fetch(url);
                                  if (r.ok) {
                                    const j = await r.json();
                                    if (j.items && j.items.length) {
                                      setTrailerKeys(j.items.map(i => ({ key: i.id.videoId, name: i.snippet.title, source:"youtube" })));
                                      setCurrentTrailerIndex(0);
                                      return;
                                    }
                                  }
                                  alert("No YouTube results found.");
                                } catch (e) {
                                  alert("YouTube search failed.");
                                }
                              }} className="px-3 py-1 rounded bg-indigo-600 text-white">Try YouTube API</button>}
                              {TMDB_KEY && <button onClick={async () => {
                                try {
                                  const title = details.Title || "";
                                  const yearMatch = (details.Year || "").match(/\d{4}/);
                                  const year = yearMatch ? yearMatch[0] : "";
                                  const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(title)}${year ? `&year=${year}` : ""}`;
                                  const s = await fetch(searchUrl);
                                  if (s.ok) {
                                    const sdata = await s.json();
                                    if (sdata && sdata.results && sdata.results.length > 0) {
                                      const tmdbId = sdata.results[0].id;
                                      const videosUrl = `https://api.themoviedb.org/3/movie/${tmdbId}/videos?api_key=${TMDB_KEY}`;
                                      const v = await fetch(videosUrl);
                                      if (v.ok) {
                                        const vdata = await v.json();
                                        if (vdata && vdata.results && vdata.results.length > 0) {
                                          const mapped = vdata.results.filter(vid => vid.site === "YouTube" && vid.key).map(vid => ({ key: vid.key, name: vid.name || vid.type, source:"tmdb" }));
                                          if (mapped.length) { setTrailerKeys(mapped); setCurrentTrailerIndex(0); return; }
                                        }
                                      }
                                    }
                                  }
                                  alert("No trailers found on TMDB for this title.");
                                } catch (err) {
                                  alert("TMDB search failed.");
                                }
                              }} className="px-3 py-1 rounded bg-indigo-700 text-white">Try TMDB</button>}
                            </div>
                          ) : (
                            <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(details.Title + " official trailer")}`} target="_blank" rel="noreferrer" className="px-3 py-1 rounded bg-indigo-600 text-white inline-block">Search on YouTube</a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* details content */}
                    <div className="space-y-2 text-sm">
                      <p><strong>Plot:</strong> {details.Plot}</p>
                      <p><strong>Genre:</strong> {details.Genre}</p>
                      <p><strong>Director:</strong> {details.Director}</p>
                      <p><strong>Actors:</strong> {details.Actors}</p>
                      <p><strong>Released:</strong> {details.Released}</p>
                      <p><strong>Runtime:</strong> {details.Runtime}</p>
                      <p><strong>IMDB Rating:</strong> {details.imdbRating}</p>

                      {details.Ratings && details.Ratings.length > 0 && (
                        <div>
                          <p className="font-semibold">Ratings:</p>
                          <ul className="list-disc list-inside text-sm">
                            {details.Ratings.map((r) => <li key={r.Source}>{r.Source}: {r.Value}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-white/5 flex justify-end gap-2">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 rounded bg-white/10">Close</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default MovieCard;
