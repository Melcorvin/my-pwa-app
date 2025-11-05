import { useEffect, useState } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import axios from "axios";

import Header from "./components/Header";
import Footer from "./components/Footer";
import SearchBar from "./components/SearchBar";
import MovieList from "./components/MovieList";
import MovieDetails from "./pages/MovieDetails";

const API_KEY = import.meta.env.VITE_OMDB_KEY;
const SEARCH_URL = (q, page = 1) => `https://www.omdbapi.com/?apikey=${API_KEY}&s=${encodeURIComponent(q)}&page=${page}`;

function App() {
  const [query, setQuery] = useState("Scream");
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("favorites") || "[]");
    } catch {
      return [];
    }
  });

  const navigate = useNavigate();

  useEffect(() => {
    fetchMovies(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    localStorage.setItem("favorites", JSON.stringify(favorites));
  }, [favorites]);

  const fetchMovies = async (q) => {
    if (!q) {
      setMovies([]);
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(SEARCH_URL(q));
      if (res.data && res.data.Response === "True") {
        setMovies(res.data.Search);
      } else {
        setMovies([]);
        setError(res.data?.Error || "No results");
      }
    } catch (err) {
      setError("Failed to fetch movies");
      setMovies([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (q) => {
    setQuery(q);
    fetchMovies(q);
  };

  const addFavorite = (movie) => {
    if (!favorites.some(f => f.imdbID === movie.imdbID)) {
      setFavorites(prev => [movie, ...prev]);
    }
  };
  const removeFavorite = (id) => {
    setFavorites(prev => prev.filter(m => m.imdbID !== id));
  };

  return (
    <div className="app-shell">
      <Header />
      <main className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-3xl mx-auto">
          <SearchBar searchTerm={query} setSearchTerm={setQuery} onSearch={handleSearch} />
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Results for <span className="text-indigo-300">"{query}"</span></h2>
            <div className="flex gap-2">
              <button onClick={() => { setQuery("Scream"); fetchMovies("Scream"); }} className="text-sm px-3 py-1 rounded bg-white/10">Default</button>
              <button onClick={() => navigate("/favorites")} className="text-sm px-3 py-1 rounded bg-white/10">Favorites ({favorites.length})</button>
            </div>
          </div>

          {loading && <p className="text-center text-gray-300">Loading…</p>}
          {error && <p className="text-center text-red-400">{error}</p>}

          {!loading && !error && <MovieList movies={movies} favorites={favorites} onAddFavorite={addFavorite} onRemoveFavorite={removeFavorite} />}
        </div>
      </main>

      <Footer />

      <Routes>
        <Route path="/movie/:id" element={<MovieDetails apiKey={API_KEY} onAddFavorite={addFavorite} onRemoveFavorite={removeFavorite} favorites={favorites} />} />
        <Route path="/favorites" element={
          <div className="fixed inset-0 z-40 bg-black/60 p-6">
            <div className="mx-auto max-w-3xl bg-[#0e1118] rounded-lg p-6 overflow-auto max-h-[90vh]">
              <h3 className="text-lg font-bold mb-4">Your Favorites</h3>
              {favorites.length === 0 ? <p>No favorites yet.</p> :
                <MovieList movies={favorites} favorites={favorites} onAddFavorite={addFavorite} onRemoveFavorite={removeFavorite} />
              }
              <div className="mt-4 text-right">
                <button onClick={() => window.history.back()} className="px-4 py-2 rounded bg-white/10">Close</button>
              </div>
            </div>
          </div>
        } />
      </Routes>
    </div>
  );
}

export default App;
