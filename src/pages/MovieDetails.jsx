import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

const DETAILS_URL = (id, apiKey) =>
  `https://www.omdbapi.com/?i=${id}&apikey=${apiKey}&plot=full`;

// helper: parse YouTube URL or 11-char ID
function extractYouTubeID(urlOrId) {
  if (!urlOrId) return null;
  const maybe = (urlOrId || "").trim();
  const idRegex = /^[a-zA-Z0-9_-]{11}$/;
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

export default function MovieDetails({ apiKey, onAddFavorite, onRemoveFavorite, favorites = [] }) {
  const API_KEY = apiKey || import.meta.env.VITE_OMDB_KEY;
  const TMDB_KEY = import.meta.env.VITE_TMDB_KEY || null;
  const YT_KEY = import.meta.env.VITE_YT_API_KEY || null;

  const { id } = useParams();
  const navigate = useNavigate();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // trailers: array of { key, name, source }
  const [trailerKeys, setTrailerKeys] = useState([]);
  const [currentTrailerIndex, setCurrentTrailerIndex] = useState(0);
  const [trailerLoading, setTrailerLoading] = useState(false);
  const [trailerInput, setTrailerInput] = useState("");

  useEffect(() => {
    if (!id || !API_KEY) return;

    let isMounted = true;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      setTrailerKeys([]);
      setCurrentTrailerIndex(0);

      try {
        const omdbRes = await axios.get(DETAILS_URL(id, API_KEY), { signal: controller.signal });
        const data = omdbRes.data;
        if (!isMounted) return;

        if (data && data.Response === "True") {
          setDetails(data);

          // 1) Try YouTube Data API if key available (preferred)
          if (YT_KEY) {
            setTrailerLoading(true);
            try {
              const q = encodeURIComponent(`${data.Title} official trailer`);
              const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${q}&key=${YT_KEY}&type=video&maxResults=3`;
              const ytResp = await fetch(ytUrl, { signal: controller.signal });
              if (ytResp.ok) {
                const ytJson = await ytResp.json();
                if (ytJson.items && ytJson.items.length) {
                  const mapped = ytJson.items.map(i => ({ key: i.id.videoId, name: i.snippet.title, source: "youtube" }));
                  if (mapped.length) {
                    if (isMounted) {
                      setTrailerKeys(mapped);
                      setCurrentTrailerIndex(0);
                      setTrailerLoading(false);
                      return; // success, skip TMDB
                    }
                  }
                }
              }
            } catch (err) {
              // non-fatal, continue to TMDB fallback
            } finally {
              if (isMounted) setTrailerLoading(false);
            }
          }

          // 2) Fallback: TMDB if available
          if (TMDB_KEY) {
            setTrailerLoading(true);
            try {
              const title = data.Title || "";
              const yearMatch = (data.Year || "").match(/\d{4}/);
              const year = yearMatch ? yearMatch[0] : "";
              const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(title)}${year ? `&year=${year}` : ""}`;
              const sresp = await fetch(searchUrl, { signal: controller.signal });
              if (sresp.ok) {
                const sdata = await sresp.json();
                if (sdata && sdata.results && sdata.results.length > 0) {
                  const tmdbId = sdata.results[0].id;
                  const videosUrl = `https://api.themoviedb.org/3/movie/${tmdbId}/videos?api_key=${TMDB_KEY}`;
                  const vresp = await fetch(videosUrl, { signal: controller.signal });
                  if (vresp.ok) {
                    const vdata = await vresp.json();
                    if (vdata && vdata.results && vdata.results.length > 0) {
                      const mapped = vdata.results.filter(v => v.site === "YouTube" && v.key).map(v => ({ key: v.key, name: v.name || v.type, source: "tmdb" }));
                      if (mapped.length && isMounted) {
                        setTrailerKeys(mapped);
                        setCurrentTrailerIndex(0);
                      }
                    }
                  }
                }
              }
            } catch (err) {
              // ignore
            } finally {
              if (isMounted) setTrailerLoading(false);
            }
          }
        } else {
          setError(data?.Error || "Not found");
        }
      } catch (err) {
        if (!isMounted) return;
        setError("Failed to fetch details");
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    load();
    return () => { isMounted = false; controller.abort(); };
  }, [id, API_KEY, TMDB_KEY, YT_KEY]);

  const isFav = favorites.some(f => f.imdbID === id);
  const posterSrc = (details?.Poster && details.Poster !== "N/A") ? details.Poster : "/fallback-poster.png";

  return (
    <div className="container mx-auto px-4 py-8">
      <button onClick={() => navigate(-1)} className="mb-4 px-3 py-1 rounded bg-white/5">Back</button>

      {loading && <div className="p-6 text-center">Loading…</div>}
      {error && <div className="p-6 text-center text-red-400">{error}</div>}

      {!details || loading ? null : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-[#071025] p-6 rounded-lg shadow">
          <div>
            <img
              src={posterSrc}
              alt={details.Title}
              className="w-full rounded mb-4 object-cover"
              onError={(e) => { e.target.onerror = null; e.target.src = "/fallback-poster.png"; }}
            />
            <div className="flex gap-2 flex-wrap">
              {(details.Genre || "").split(",").map(g => <span key={g} className="text-xs px-2 py-1 bg-white/5 rounded-full">{g.trim()}</span>)}
            </div>
            <div className="mt-4 text-sm text-gray-300 space-y-1">
              <div><strong>Released:</strong> {details.Released}</div>
              <div><strong>Runtime:</strong> {details.Runtime}</div>
              <div><strong>Language:</strong> {details.Language}</div>
              <div><strong>Awards:</strong> {details.Awards}</div>
            </div>
          </div>

          <div className="md:col-span-2">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold">{details.Title} <span className="text-gray-400">({details.Year})</span></h1>
                <p className="text-sm text-gray-400 mt-1">{details.Genre} • {details.Runtime} • {details.Released}</p>
              </div>
              <div className="text-sm">
                <button
                  onClick={() => {
                    if (isFav) {
                      if (typeof onRemoveFavorite === "function") onRemoveFavorite(id);
                    } else {
                      if (typeof onAddFavorite === "function") onAddFavorite({
                        Title: details.Title, Year: details.Year, imdbID: details.imdbID, Type: details.Type, Poster: details.Poster
                      });
                    }
                  }}
                  className="px-3 py-1 rounded bg-yellow-400 text-black"
                >
                  {isFav ? "Remove Favorite" : "Add to Favorites"}
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <p><strong>Plot:</strong> {details.Plot}</p>
              <p><strong>Director:</strong> {details.Director}</p>
              <p><strong>Writer:</strong> {details.Writer}</p>

              <div>
                <strong>Cast:</strong>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(details.Actors || "").split(",").slice(0, 10).map(actor => {
                    const name = actor.trim();
                    return (
                      <a key={name} href={`https://www.youtube.com/results?search_query=${encodeURIComponent(name + " " + details.Title)}`} target="_blank" rel="noreferrer" className="px-2 py-1 text-xs bg-white/5 rounded">
                        {name}
                      </a>
                    );
                  })}
                </div>
              </div>

              <div>
                <strong>Ratings:</strong>
                <ul className="list-disc list-inside mt-1">
                  {details.Ratings && details.Ratings.length > 0 ? details.Ratings.map(r => <li key={r.Source}>{r.Source}: {r.Value}</li>) : <li>—</li>}
                </ul>
              </div>
            </div>

            {/* TRAILER SECTION */}
            <div className="mt-6">
              <h3 className="font-semibold">Trailers</h3>
              {trailerLoading && <p className="text-sm text-gray-300 mt-2">Searching for trailers…</p>}

              {/* Embedded player + thumbnails */}
              {trailerKeys && trailerKeys.length > 0 ? (
                <div className="mt-3">
                  <div className="aspect-video">
                    <iframe title="Trailer Player" src={`https://www.youtube.com/embed/${trailerKeys[currentTrailerIndex].key}`} allowFullScreen className="w-full h-full rounded" />
                  </div>

                  <div className="flex items-center justify-between mt-2">
                    <button onClick={() => setCurrentTrailerIndex(i => (i - 1 + trailerKeys.length) % trailerKeys.length)} className="px-2 py-1 rounded bg-white/10">Prev</button>
                    <div className="text-sm">{trailerKeys[currentTrailerIndex].name || `Trailer ${currentTrailerIndex + 1}`} ({currentTrailerIndex + 1}/{trailerKeys.length})</div>
                    <button onClick={() => setCurrentTrailerIndex(i => (i + 1) % trailerKeys.length)} className="px-2 py-1 rounded bg-white/10">Next</button>
                  </div>

                  <div className="mt-3 flex gap-2 overflow-x-auto pt-2">
                    {trailerKeys.map((t, idx) => (
                      <button key={t.key} onClick={() => setCurrentTrailerIndex(idx)} className={`flex-none w-32 rounded overflow-hidden border ${idx === currentTrailerIndex ? "border-indigo-500" : "border-white/5"}`} title={t.name}>
                        <img src={`https://img.youtube.com/vi/${t.key}/hqdefault.jpg`} alt={t.name} className="w-full h-20 object-cover" />
                        <div className="text-xs p-1 text-left">{t.name}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-sm text-gray-400">No trailers found automatically.</p>

                  <div className="mt-2 flex gap-2 items-center">
                    <input placeholder="Paste YouTube URL or video ID" value={trailerInput} onChange={e => setTrailerInput(e.target.value)} className="flex-1 px-3 py-2 bg-white/5 rounded text-sm" />
                    <button onClick={() => {
                      const id = extractYouTubeID(trailerInput.trim());
                      if (!id) { alert("Please paste a valid YouTube URL or 11-character video ID"); return; }
                      setTrailerKeys([{ key: id, name: "Custom" }]); setCurrentTrailerIndex(0); setTrailerInput("");
                    }} className="px-3 py-2 rounded bg-indigo-600 text-white">Embed</button>
                  </div>

                  <div className="mt-3">
                    {YT_KEY || TMDB_KEY ? (
                      <div className="flex gap-2">
                        {YT_KEY && <button onClick={async () => {
                          setTrailerLoading(true);
                          try {
                            const q = encodeURIComponent(`${details.Title} official trailer`);
                            const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${q}&key=${YT_KEY}&type=video&maxResults=3`;
                            const r = await fetch(ytUrl);
                            if (r.ok) {
                              const j = await r.json();
                              if (j.items && j.items.length) {
                                const mapped = j.items.map(i => ({ key: i.id.videoId, name: i.snippet.title, source: "youtube" }));
                                setTrailerKeys(mapped); setCurrentTrailerIndex(0);
                                setTrailerLoading(false);
                                return;
                              }
                            }
                            alert("No YouTube results found.");
                          } catch (e) {
                            alert("YouTube search failed.");
                          } finally {
                            setTrailerLoading(false);
                          }
                        }} className="px-3 py-2 rounded bg-indigo-600 text-white">Try YouTube API</button>}
                        {TMDB_KEY && <button onClick={async () => {
                          setTrailerLoading(true);
                          try {
                            const title = details.Title || "";
                            const yearMatch = (details.Year || "").match(/\d{4}/);
                            const year = yearMatch ? yearMatch[0] : "";
                            const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(title)}${year ? `&year=${year}` : ""}`;
                            const s = await fetch(searchUrl);
                            if (!s.ok) throw new Error("TMDB search failed");
                            const sdata = await s.json();
                            if (sdata && sdata.results && sdata.results.length > 0) {
                              const tmdbId = sdata.results[0].id;
                              const videosUrl = `https://api.themoviedb.org/3/movie/${tmdbId}/videos?api_key=${TMDB_KEY}`;
                              const v = await fetch(videosUrl);
                              if (!v.ok) throw new Error("TMDB videos failed");
                              const vdata = await v.json();
                              if (vdata && vdata.results && vdata.results.length > 0) {
                                const mapped = vdata.results.filter(vid => vid.site === "YouTube" && vid.key).map(vid => ({ key: vid.key, name: vid.name || vid.type, source: "tmdb" }));
                                if (mapped.length) { setTrailerKeys(mapped); setCurrentTrailerIndex(0); setTrailerLoading(false); return; }
                              }
                            }
                            alert("No trailers found on TMDB for this title.");
                          } catch (err) {
                            alert("TMDB search failed.");
                          } finally {
                            setTrailerLoading(false);
                          }
                        }} className="px-3 py-2 rounded bg-indigo-700 text-white">Try TMDB</button>}
                      </div>
                    ) : (
                      <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(details.Title + " official trailer")}`} target="_blank" rel="noreferrer" className="px-3 py-2 rounded bg-indigo-600 text-white inline-block">Search on YouTube</a>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
