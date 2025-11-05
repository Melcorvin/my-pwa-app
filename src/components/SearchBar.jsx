import { useState, useEffect, useRef } from "react";

function SearchBar({ searchTerm, setSearchTerm, onSearch }) {
  const [query, setQuery] = useState(searchTerm || "");
  const [isTyping, setIsTyping] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    setQuery(searchTerm || "");
  }, [searchTerm]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    setIsTyping(true);
    debounceRef.current = setTimeout(() => {
      setIsTyping(false);
      if (typeof setSearchTerm === "function") setSearchTerm(query);
      if (typeof onSearch === "function") onSearch(query);
    }, 600);

    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setIsTyping(false);
    if (typeof setSearchTerm === "function") setSearchTerm(query);
    if (typeof onSearch === "function") onSearch(query);
  };

  const handleClear = () => {
    setQuery("");
    if (typeof setSearchTerm === "function") setSearchTerm("");
    if (typeof onSearch === "function") onSearch("");
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <label htmlFor="movie-search" className="sr-only">Search movies</label>
      <div className="relative flex-1">
        <input
          id="movie-search"
          name="movie-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for movies, e.g. Inception"
          className="w-full p-3 rounded-md text-white bg-white/5 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          aria-label="Search movies"
        />
        {isTyping && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-300">typing…</span>
        )}
      </div>

      <button
        type="submit"
        className="px-4 py-2 rounded-md bg-indigo-600 text-white shadow hover:scale-105 transition"
        aria-label="Search"
      >
        Search
      </button>

      <button
        type="button"
        onClick={handleClear}
        className="px-3 py-2 rounded-md border border-white/10 text-sm"
        aria-label="Clear search"
      >
        Clear
      </button>
    </form>
  );
}

export default SearchBar;
