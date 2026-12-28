/* =========================================================
   Movie Finder — Vanilla JS Frontend
   Connects to existing Spring Boot REST APIs:
     GET    /movies
     POST   /movies/add
     PUT    /movies/{id}
     DELETE /movies/{id}  (returns plain text)
   ========================================================= */

(() => {
  "use strict";

  // Relative URLs since frontend and Spring Boot REST API share the same origin (port 8080)
  const ENDPOINTS = {
    list: () => "/movies",
    add: () => "/movies/add",
    update: (id) => `/movies/${encodeURIComponent(id)}`,
    delete: (id) => `/movies/${encodeURIComponent(id)}`,
  };

  // Curated poster & backdrop URLs mapped by normalized movie title.
  // Primary: TMDB CDN | Secondary fallback: official Wikipedia/Wikimedia poster.
  const MOVIE_ARTWORK = {
    interstellar: {
      posters: [
        "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
        "https://upload.wikimedia.org/wikipedia/en/b/bc/Interstellar_film_poster.jpg",
      ],
      backdrops: [
        "https://image.tmdb.org/t/p/w1280/rAiYTfKGqZcIIqo3Wgz9NxDLgyg.jpg",
        "https://image.tmdb.org/t/p/w1280/xu9zaAevzQ5nnrsXN6JcahLnG4i.jpg",
      ],
    },
    "the dark knight": {
      posters: [
        "https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
        "https://upload.wikimedia.org/wikipedia/en/1/1c/The_Dark_Knight_%282008_film%29.jpg",
      ],
      backdrops: [
        "https://image.tmdb.org/t/p/w1280/hkBaDkMWbLaf8B1lsWsKX7Ew3Xq.jpg",
        "https://image.tmdb.org/t/p/w1280/nMKdUUipvxDTi1HXPkWL5GqLhT.jpg",
      ],
    },
    titanic: {
      posters: [
        "https://image.tmdb.org/t/p/w500/9xjZS2rlVxm8SFx8kPC3aIGCOYQ.jpg",
        "https://upload.wikimedia.org/wikipedia/en/1/18/Titanic_%281997_film%29_poster.png",
      ],
      backdrops: [],
    },
    "avengers endgame": {
      posters: [
        "https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
        "https://upload.wikimedia.org/wikipedia/en/0/0d/Avengers_Endgame_poster.jpg",
      ],
      backdrops: [],
    },
    joker: {
      posters: [
        "https://image.tmdb.org/t/p/w500/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg",
        "https://upload.wikimedia.org/wikipedia/en/e/e1/Joker_%282019_film%29_poster.jpg",
      ],
      backdrops: [],
    },
    avatar: {
      posters: [
        "https://image.tmdb.org/t/p/w500/kyeShQQvhh5kIAmJKZPUSiF6f6J.jpg",
        "https://upload.wikimedia.org/wikipedia/en/d/d6/Avatar_%282009_film%29_poster.jpg",
      ],
      backdrops: [],
    },
  };

  // In-memory cache for posters dynamically looked up for newly added movies
  const dynamicPosterCache = new Map();
  const dynamicPosterInFlight = new Set();

  // Curated dark cinematic poster palettes used as graceful fallback when images cannot load
  const POSTER_PALETTES = [
    "radial-gradient(circle at 20% 20%, #3b6ea5 0%, #1b3152 46%, #0c1424 100%)",
    "radial-gradient(circle at 80% 15%, #9f2a2b 0%, #4b1d2e 45%, #111524 100%)",
    "radial-gradient(circle at 25% 18%, #2a6f68 0%, #163a45 48%, #0b1322 100%)",
    "radial-gradient(circle at 75% 22%, #6d4c9c 0%, #2c2454 48%, #0c1222 100%)",
    "radial-gradient(circle at 30% 16%, #b26d24 0%, #563222 46%, #111421 100%)",
    "radial-gradient(circle at 70% 18%, #2d5f8a 0%, #1b2f4d 50%, #09101d 100%)",
  ];

  // Application state
  const state = {
    movies: [],
    filter: "all", // 'all' | 'top-rated' | 'recent'
    searchQuery: "",
    selectedMovie: null,
    selectedCardId: null,
    pendingDeleteMovie: null,
    carouselIndex: 0,
    featuredMovies: [],
    carouselTimer: null,
    loading: false,
    error: null,
  };

  // DOM references
  const dom = {
    movieCountLabel: document.getElementById("movieCountLabel"),
    apiStatusPill: document.getElementById("apiStatusPill"),
    menuResetBtn: document.getElementById("menuResetBtn"),
    openAddBtn: document.getElementById("openAddBtn"),
    tileAddBtn: document.getElementById("tileAddBtn"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    errorBanner: document.getElementById("errorBanner"),
    errorTitle: document.getElementById("errorTitle"),
    errorMessage: document.getElementById("errorMessage"),
    retryBtn: document.getElementById("retryBtn"),
    popularSection: document.getElementById("popularSection"),
    carouselControls: document.getElementById("carouselControls"),
    carouselPrevBtn: document.getElementById("carouselPrevBtn"),
    carouselNextBtn: document.getElementById("carouselNextBtn"),
    carouselTrack: document.getElementById("carouselTrack"),
    carouselDots: document.getElementById("carouselDots"),
    libraryHeading: document.getElementById("libraryHeading"),
    resultsMeta: document.getElementById("resultsMeta"),
    loadingGrid: document.getElementById("loadingGrid"),
    movieGrid: document.getElementById("movieGrid"),
    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyMessage: document.getElementById("emptyMessage"),
    emptyActionBtn: document.getElementById("emptyActionBtn"),
    filterTiles: Array.from(document.querySelectorAll(".tile-btn[data-filter]")),
    navItems: Array.from(document.querySelectorAll(".nav-item")),

    // Details overlay
    detailsOverlay: document.getElementById("detailsOverlay"),
    closeDetailsBtn: document.getElementById("closeDetailsBtn"),
    detailHeroBackdrop: document.getElementById("detailHeroBackdrop"),
    detailHeroBlur: document.getElementById("detailHeroBlur"),
    detailHeroImg: document.getElementById("detailHeroImg"),
    detailWatermark: document.getElementById("detailWatermark"),
    detailTitle: document.getElementById("detailTitle"),
    detailSubtitle: document.getElementById("detailSubtitle"),
    detailYearPill: document.getElementById("detailYearPill"),
    detailIdPill: document.getElementById("detailIdPill"),
    detailRatingValue: document.getElementById("detailRatingValue"),
    detailFieldName: document.getElementById("detailFieldName"),
    detailFieldHero: document.getElementById("detailFieldHero"),
    detailFieldRating: document.getElementById("detailFieldRating"),
    detailFieldYear: document.getElementById("detailFieldYear"),
    detailHeroAvatar: document.getElementById("detailHeroAvatar"),
    detailHeroName: document.getElementById("detailHeroName"),
    detailEditIconBtn: document.getElementById("detailEditIconBtn"),
    detailDeleteIconBtn: document.getElementById("detailDeleteIconBtn"),
    detailEditBtn: document.getElementById("detailEditBtn"),
    detailDeleteBtn: document.getElementById("detailDeleteBtn"),

    // Add/Edit modal
    formOverlay: document.getElementById("formOverlay"),
    formModalTitle: document.getElementById("formModalTitle"),
    formModalSubtitle: document.getElementById("formModalSubtitle"),
    closeFormBtn: document.getElementById("closeFormBtn"),
    cancelFormBtn: document.getElementById("cancelFormBtn"),
    movieForm: document.getElementById("movieForm"),
    movieIdInput: document.getElementById("movieIdInput"),
    movienameInput: document.getElementById("movienameInput"),
    heroInput: document.getElementById("heroInput"),
    ratingInput: document.getElementById("ratingInput"),
    dateInput: document.getElementById("dateInput"),
    movienameError: document.getElementById("movienameError"),
    heroError: document.getElementById("heroError"),
    ratingError: document.getElementById("ratingError"),
    dateError: document.getElementById("dateError"),
    formApiError: document.getElementById("formApiError"),
    submitFormBtn: document.getElementById("submitFormBtn"),

    // Delete confirmation modal
    deleteOverlay: document.getElementById("deleteOverlay"),
    deleteMessage: document.getElementById("deleteMessage"),
    deleteApiError: document.getElementById("deleteApiError"),
    cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
    confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),

    toastContainer: document.getElementById("toastContainer"),
  };

  /* ---------- Utilities ---------- */
  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function getPalette(seed) {
    const str = String(seed ?? "movie");
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return POSTER_PALETTES[hash % POSTER_PALETTES.length];
  }

  function normalizeTitle(title) {
    return String(title ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getPosterCandidates(movie) {
    const key = normalizeTitle(movie?.moviename);
    const curated = MOVIE_ARTWORK[key]?.posters || [];
    const dynamicUrl = dynamicPosterCache.get(key);
    const list = dynamicUrl ? [...curated, dynamicUrl] : [...curated];
    return [...new Set(list.filter(Boolean))];
  }

  function getBackdropCandidates(movie) {
    const key = normalizeTitle(movie?.moviename);
    const backdrops = MOVIE_ARTWORK[key]?.backdrops || [];
    const posters = getPosterCandidates(movie);
    return [...new Set([...backdrops, ...posters].filter(Boolean))];
  }

  function loadImageWithFallback(imgEl, urls, { onLoad, onFail } = {}) {
    const queue = Array.isArray(urls) ? urls.filter(Boolean) : [];
    if (queue.length === 0) {
      imgEl.hidden = true;
      imgEl.classList.remove("is-loaded");
      imgEl.removeAttribute("src");
      if (onFail) onFail();
      return;
    }

    let index = 0;
    const handleLoad = () => {
      imgEl.hidden = false;
      imgEl.classList.add("is-loaded");
      if (onLoad) onLoad(queue[index]);
    };

    const handleError = () => {
      index += 1;
      if (index < queue.length) {
        imgEl.src = queue[index];
      } else {
        imgEl.hidden = true;
        imgEl.classList.remove("is-loaded");
        imgEl.removeAttribute("src");
        if (onFail) onFail();
      }
    };

    imgEl.onload = handleLoad;
    imgEl.onerror = handleError;
    imgEl.hidden = false;
    imgEl.classList.remove("is-loaded");
    imgEl.src = queue[0];
  }

  // Optional live lookup via public iTunes Search API for newly added titles not in MOVIE_ARTWORK
  async function lookupPosterForUnknownMovie(movie) {
    const key = normalizeTitle(movie?.moviename);
    if (!key || MOVIE_ARTWORK[key] || dynamicPosterCache.has(key) || dynamicPosterInFlight.has(key)) {
      return;
    }
    const cacheStorageKey = `mf_poster_${key}`;
    try {
      const cached = sessionStorage.getItem(cacheStorageKey);
      if (cached) {
        dynamicPosterCache.set(key, cached);
        return;
      }
    } catch {
      // sessionStorage unavailable
    }

    dynamicPosterInFlight.add(key);
    try {
      const query = encodeURIComponent(String(movie.moviename).trim());
      const res = await fetch(`https://itunes.apple.com/search?term=${query}&entity=movie&country=us&limit=5`);
      if (!res.ok) return;
      const data = await res.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      const yearStr = String(movie.date ?? "");
      const match =
        results.find((item) => yearStr && String(item.releaseDate || "").startsWith(yearStr)) ||
        results.find((item) => normalizeTitle(item.trackName) === key) ||
        results[0];
      if (!match?.artworkUrl100) return;
      const posterUrl = match.artworkUrl100.replace("100x100bb.jpg", "600x900bb.jpg");
      dynamicPosterCache.set(key, posterUrl);
      try {
        sessionStorage.setItem(cacheStorageKey, posterUrl);
      } catch {
        // ignore storage quota errors
      }
      render();
      if (state.selectedMovie && normalizeTitle(state.selectedMovie.moviename) === key && !dom.detailsOverlay.hidden) {
        applyDetailImages(state.selectedMovie);
      }
    } catch {
      // Network/API unavailable: keep graceful styled fallback
    } finally {
      dynamicPosterInFlight.delete(key);
    }
  }

  function hydratePosters() {
    dom.movieGrid.querySelectorAll(".movie-card[data-movie-id]").forEach((card) => {
      const movie = findMovieById(card.dataset.movieId);
      const img = card.querySelector(".card-poster-img");
      if (!movie || !img) return;
      loadImageWithFallback(img, getPosterCandidates(movie), {
        onLoad: () => card.classList.add("has-poster"),
        onFail: () => card.classList.remove("has-poster"),
      });
    });

    dom.carouselTrack.querySelectorAll(".hero-slide[data-movie-id]").forEach((slide) => {
      const movie = findMovieById(slide.dataset.movieId);
      const img = slide.querySelector(".slide-backdrop-img");
      const blur = slide.querySelector(".slide-backdrop-blur");
      const watermark = slide.querySelector(".slide-watermark");
      if (!movie || !img) return;
      const urls = getBackdropCandidates(movie);
      loadImageWithFallback(img, urls, {
        onLoad: (loadedUrl) => {
          if (blur) {
            blur.src = loadedUrl;
            blur.hidden = false;
          }
          if (watermark) watermark.hidden = true;
        },
        onFail: () => {
          if (blur) {
            blur.hidden = true;
            blur.removeAttribute("src");
          }
          if (watermark) watermark.hidden = false;
        },
      });
    });

    // Trigger dynamic lookup for any newly added titles not in the curated map
    state.movies.forEach((movie) => lookupPosterForUnknownMovie(movie));
  }

  function applyDetailImages(movie) {
    const urls = getBackdropCandidates(movie);
    loadImageWithFallback(dom.detailHeroImg, urls, {
      onLoad: (loadedUrl) => {
        dom.detailHeroBlur.src = loadedUrl;
        dom.detailHeroBlur.hidden = false;
        dom.detailWatermark.hidden = true;
      },
      onFail: () => {
        dom.detailHeroBlur.hidden = true;
        dom.detailHeroBlur.removeAttribute("src");
        dom.detailWatermark.hidden = false;
      },
    });
  }

  function getInitials(text, max = 2) {
    const cleaned = String(text ?? "").trim();
    if (!cleaned) return "MV";
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length === 1) {
      return words[0].slice(0, max).toUpperCase();
    }
    return words
      .slice(0, max)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }

  function formatRating(rating) {
    const num = Number(rating);
    return Number.isFinite(num) ? num.toFixed(1) : "0.0";
  }

  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-6px)";
      toast.style.transition = "opacity 0.25s ease, transform 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function setApiStatus(status, label) {
    dom.apiStatusPill.hidden = false;
    dom.apiStatusPill.classList.remove("online", "offline");
    if (status === "online" || status === "offline") {
      dom.apiStatusPill.classList.add(status);
    }
    const textEl = dom.apiStatusPill.querySelector(".status-text");
    if (textEl) textEl.textContent = label;
  }

  function syncBodyScrollLock() {
    const anyOpen =
      !dom.detailsOverlay.hidden ||
      !dom.formOverlay.hidden ||
      !dom.deleteOverlay.hidden;
    document.body.classList.toggle("modal-open", anyOpen);
  }

  async function extractErrorMessage(response) {
    try {
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await response.json();
        return data.message || data.error || `HTTP ${response.status} ${response.statusText}`;
      }
      const text = await response.text();
      return text.trim() || `HTTP ${response.status} ${response.statusText}`;
    } catch {
      return `HTTP ${response.status} ${response.statusText}`;
    }
  }

  /* ---------- API Calls ---------- */
  async function fetchMovies() {
    state.loading = true;
    state.error = null;
    renderLoadingState();

    try {
      const response = await fetch(ENDPOINTS.list(), {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        const msg = await extractErrorMessage(response);
        throw new Error(msg);
      }
      const data = await response.json();
      state.movies = Array.isArray(data) ? data : [];
      state.error = null;
      setApiStatus("online", "Connected");
    } catch (err) {
      state.movies = [];
      state.error =
        err instanceof TypeError
          ? "Network error while requesting GET /movies. Make sure the Spring Boot server is running."
          : err.message || "Failed to load movies from GET /movies.";
      setApiStatus("offline", "Offline");
    } finally {
      state.loading = false;
      render();
    }
  }

  async function createMovie(payload) {
    const response = await fetch(ENDPOINTS.add(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response));
    }
    return response.json();
  }

  async function updateMovie(id, payload) {
    const response = await fetch(ENDPOINTS.update(id), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response));
    }
    return response.json();
  }

  async function deleteMovie(id) {
    const response = await fetch(ENDPOINTS.delete(id), {
      method: "DELETE",
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response));
    }
    // Backend returns plain text: "Movie deleted successfully"
    return response.text();
  }

  /* ---------- Filtering & Sorting ---------- */
  function getVisibleMovies() {
    const q = state.searchQuery.trim().toLowerCase();
    let list = [...state.movies];

    if (q) {
      list = list.filter((movie) => {
        const name = String(movie.moviename ?? "").toLowerCase();
        const hero = String(movie.hero ?? "").toLowerCase();
        const year = String(movie.date ?? "");
        return name.includes(q) || hero.includes(q) || year.includes(q);
      });
    }

    if (state.filter === "top-rated") {
      list.sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0));
    } else if (state.filter === "recent") {
      list.sort((a, b) => Number(b.date ?? 0) - Number(a.date ?? 0));
    } else {
      list.sort((a, b) => Number(b.id ?? 0) - Number(a.id ?? 0));
    }

    return list;
  }

  /* ---------- Rendering ---------- */
  function renderLoadingState() {
    dom.errorBanner.hidden = true;
    dom.loadingGrid.hidden = false;
    dom.movieGrid.hidden = true;
    dom.emptyState.hidden = true;
    dom.popularSection.hidden = true;
    dom.movieCountLabel.textContent = "Loading library…";
  }

  function render() {
    dom.loadingGrid.hidden = true;

    if (state.error) {
      dom.errorBanner.hidden = false;
      dom.errorTitle.textContent = "Could not load movies";
      dom.errorMessage.textContent = state.error;
      dom.popularSection.hidden = true;
      dom.movieGrid.hidden = true;
      dom.emptyState.hidden = true;
      dom.movieCountLabel.textContent = "Backend unavailable";
      dom.resultsMeta.textContent = "";
      stopCarouselAutoplay();
      return;
    }

    dom.errorBanner.hidden = true;

    const total = state.movies.length;
    dom.movieCountLabel.textContent =
      total === 1 ? "1 movie in MySQL" : `${total} movies in MySQL`;

    // Featured carousel (top-rated real movies, hidden while searching)
    renderCarousel();

    // Update section heading & active filter indicators
    const headingMap = {
      all: "Your Movies",
      "top-rated": "Top Rated",
      recent: "Recent Releases",
    };
    dom.libraryHeading.textContent = state.searchQuery.trim()
      ? "Search Results"
      : headingMap[state.filter] || "Your Movies";

    dom.filterTiles.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === state.filter);
    });
    dom.navItems.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === state.filter);
    });

    const visible = getVisibleMovies();
    dom.resultsMeta.textContent =
      visible.length === 1 ? "1 title" : `${visible.length} titles`;

    if (visible.length === 0) {
      dom.movieGrid.hidden = true;
      dom.emptyState.hidden = false;
      if (state.searchQuery.trim()) {
        dom.emptyTitle.textContent = "No matching movies";
        dom.emptyMessage.textContent = `No movie matched "${state.searchQuery.trim()}". Try another title, hero, or year.`;
        dom.emptyActionBtn.textContent = "Clear Search";
        dom.emptyActionBtn.dataset.mode = "clear";
      } else {
        dom.emptyTitle.textContent = "Your library is empty";
        dom.emptyMessage.textContent = "Add your first movie to save it into MySQL.";
        dom.emptyActionBtn.textContent = "Add Movie";
        dom.emptyActionBtn.dataset.mode = "add";
      }
      return;
    }

    dom.emptyState.hidden = true;
    dom.movieGrid.hidden = false;
    dom.movieGrid.innerHTML = visible.map(renderMovieCard).join("");
    hydratePosters();
  }

  function renderCarousel() {
    const showCarousel = state.movies.length > 0 && !state.searchQuery.trim();
    dom.popularSection.hidden = !showCarousel;
    if (!showCarousel) {
      stopCarouselAutoplay();
      return;
    }

    state.featuredMovies = [...state.movies]
      .sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0))
      .slice(0, Math.min(5, state.movies.length));

    if (state.carouselIndex >= state.featuredMovies.length) {
      state.carouselIndex = 0;
    }

    dom.carouselTrack.innerHTML = state.featuredMovies
      .map((movie) => {
        const bg = getPalette(`${movie.id}-${movie.moviename}`);
        const initials = getInitials(movie.moviename, 2);
        return `
          <div class="hero-slide" style="background: ${bg};" data-movie-id="${escapeHtml(movie.id)}" role="button" tabindex="0" aria-label="View details for ${escapeHtml(movie.moviename)}">
            <img class="slide-backdrop-blur" alt="" aria-hidden="true" hidden>
            <img class="slide-backdrop-img" alt="${escapeHtml(movie.moviename)} backdrop" hidden>
            <span class="slide-watermark" aria-hidden="true">${escapeHtml(initials)}</span>
            <div class="slide-content">
              <div class="slide-text">
                <span class="slide-eyebrow">${escapeHtml(movie.date)} • Featured</span>
                <h3 class="slide-title">${escapeHtml(movie.moviename)}</h3>
                <p class="slide-meta">Hero: ${escapeHtml(movie.hero || "—")}</p>
              </div>
              <span class="imdb-badge" aria-label="Rating ${escapeHtml(formatRating(movie.rating))}">
                <span class="imdb-tag">★</span>
                <span>${escapeHtml(formatRating(movie.rating))}</span>
              </span>
            </div>
          </div>
        `;
      })
      .join("");

    const multi = state.featuredMovies.length > 1;
    dom.carouselControls.hidden = !multi;
    dom.carouselDots.innerHTML = multi
      ? state.featuredMovies
          .map(
            (_, idx) => `
          <button
            class="carousel-dot ${idx === state.carouselIndex ? "active" : ""}"
            type="button"
            data-slide="${idx}"
            role="tab"
            aria-selected="${idx === state.carouselIndex}"
            aria-label="Go to slide ${idx + 1}"
          ></button>
        `
          )
          .join("")
      : "";

    updateCarouselPosition();
    startCarouselAutoplay();
  }

  function updateCarouselPosition() {
    dom.carouselTrack.style.transform = `translateX(-${state.carouselIndex * 100}%)`;
    const dots = dom.carouselDots.querySelectorAll(".carousel-dot");
    dots.forEach((dot, idx) => {
      const active = idx === state.carouselIndex;
      dot.classList.toggle("active", active);
      dot.setAttribute("aria-selected", String(active));
    });
  }

  function startCarouselAutoplay() {
    stopCarouselAutoplay();
    if (state.featuredMovies.length <= 1) return;
    state.carouselTimer = setInterval(() => {
      state.carouselIndex = (state.carouselIndex + 1) % state.featuredMovies.length;
      updateCarouselPosition();
    }, 5500);
  }

  function stopCarouselAutoplay() {
    if (state.carouselTimer) {
      clearInterval(state.carouselTimer);
      state.carouselTimer = null;
    }
  }

  function renderMovieCard(movie) {
    const bg = getPalette(`${movie.id}-${movie.moviename}`);
    const initials = getInitials(movie.moviename, 2);
    const idAttr = escapeHtml(movie.id);
    const isSelected = state.selectedCardId !== null && String(movie.id) === String(state.selectedCardId);
    const tabIndex = isSelected ? "0" : "-1";
    return `
      <article class="movie-card${isSelected ? " selected" : ""}" style="background: ${bg};" data-movie-id="${idAttr}" tabindex="0" role="button" aria-pressed="${isSelected}" aria-label="${escapeHtml(movie.moviename)}. ${isSelected ? "Click again to view details, or use Edit and Delete." : "Click to show Edit and Delete actions."}">
        <img class="card-poster-img" alt="${escapeHtml(movie.moviename)} poster" hidden>
        <span class="card-monogram" aria-hidden="true">${escapeHtml(initials)}</span>
        <div class="card-top">
          <span class="card-year-chip">${escapeHtml(movie.date)}</span>
          <span class="imdb-badge">
            <span class="imdb-tag">★</span>
            <span>${escapeHtml(formatRating(movie.rating))}</span>
          </span>
        </div>
        <div class="card-bottom">
          <h3 class="card-title">${escapeHtml(movie.moviename)}</h3>
          <p class="card-hero">${escapeHtml(movie.hero || "—")}</p>
          <div class="card-actions" aria-hidden="${!isSelected}">
            <button class="card-mini-btn" type="button" data-action="edit" data-movie-id="${idAttr}" tabindex="${tabIndex}">Edit</button>
            <button class="card-mini-btn danger" type="button" data-action="delete" data-movie-id="${idAttr}" tabindex="${tabIndex}">Delete</button>
          </div>
        </div>
      </article>
    `;
  }

  function setSelectedCard(movieId) {
    const nextId = movieId === null || movieId === undefined ? null : String(movieId);
    if (state.selectedCardId === nextId) return;
    state.selectedCardId = nextId;

    dom.movieGrid.querySelectorAll(".movie-card[data-movie-id]").forEach((card) => {
      const isSelected = nextId !== null && card.dataset.movieId === nextId;
      card.classList.toggle("selected", isSelected);
      card.setAttribute("aria-pressed", String(isSelected));
      const actions = card.querySelector(".card-actions");
      if (actions) {
        actions.setAttribute("aria-hidden", String(!isSelected));
        actions.querySelectorAll("button").forEach((btn) => {
          btn.setAttribute("tabindex", isSelected ? "0" : "-1");
        });
      }
    });
  }

  /* ---------- Details View ---------- */
  function openDetails(movie) {
    state.selectedMovie = movie;
    const bg = getPalette(`${movie.id}-${movie.moviename}`);
    const heroBg = getPalette(movie.hero || movie.moviename);

    dom.detailHeroBackdrop.style.background = bg;
    dom.detailWatermark.textContent = getInitials(movie.moviename, 3);
    applyDetailImages(movie);
    dom.detailTitle.textContent = movie.moviename || "Untitled";
    dom.detailSubtitle.textContent = `${movie.hero || "Unknown Hero"} • ${movie.date}`;
    dom.detailYearPill.textContent = String(movie.date ?? "—");
    dom.detailIdPill.textContent = `ID #${movie.id}`;
    dom.detailRatingValue.textContent = formatRating(movie.rating);

    dom.detailFieldName.textContent = movie.moviename || "—";
    dom.detailFieldHero.textContent = movie.hero || "—";
    dom.detailFieldRating.textContent = `${formatRating(movie.rating)} / 10`;
    dom.detailFieldYear.textContent = String(movie.date ?? "—");

    dom.detailHeroAvatar.style.background = heroBg;
    dom.detailHeroAvatar.textContent = getInitials(movie.hero, 2);
    dom.detailHeroName.textContent = movie.hero || "—";

    dom.detailsOverlay.hidden = false;
    syncBodyScrollLock();
  }

  function closeDetails() {
    dom.detailsOverlay.hidden = true;
    state.selectedMovie = null;
    syncBodyScrollLock();
  }

  /* ---------- Add / Edit Modal ---------- */
  function clearFormErrors() {
    dom.movienameError.textContent = "";
    dom.heroError.textContent = "";
    dom.ratingError.textContent = "";
    dom.dateError.textContent = "";
    dom.formApiError.hidden = true;
    dom.formApiError.textContent = "";
    [dom.movienameInput, dom.heroInput, dom.ratingInput, dom.dateInput].forEach((input) =>
      input.classList.remove("invalid")
    );
  }

  function openFormModal(movie = null) {
    clearFormErrors();
    if (movie) {
      dom.formModalTitle.textContent = "Edit Movie";
      dom.formModalSubtitle.textContent = `Update movie #${movie.id} in MySQL.`;
      dom.submitFormBtn.textContent = "Save Changes";
      dom.movieIdInput.value = String(movie.id);
      dom.movienameInput.value = movie.moviename ?? "";
      dom.heroInput.value = movie.hero ?? "";
      dom.ratingInput.value = movie.rating ?? "";
      dom.dateInput.value = movie.date ?? "";
    } else {
      dom.formModalTitle.textContent = "Add Movie";
      dom.formModalSubtitle.textContent = "Save a new movie to MySQL via Spring Boot.";
      dom.submitFormBtn.textContent = "Add Movie";
      dom.movieIdInput.value = "";
      dom.movieForm.reset();
    }

    dom.formOverlay.hidden = false;
    syncBodyScrollLock();
    setTimeout(() => dom.movienameInput.focus(), 60);
  }

  function closeFormModal() {
    dom.formOverlay.hidden = true;
    syncBodyScrollLock();
  }

  function validateForm() {
    clearFormErrors();
    let valid = true;

    const moviename = dom.movienameInput.value.trim();
    const hero = dom.heroInput.value.trim();
    const ratingRaw = dom.ratingInput.value.trim();
    const dateRaw = dom.dateInput.value.trim();

    if (!moviename) {
      dom.movienameError.textContent = "Movie name is required.";
      dom.movienameInput.classList.add("invalid");
      valid = false;
    }

    if (!hero) {
      dom.heroError.textContent = "Hero name is required.";
      dom.heroInput.classList.add("invalid");
      valid = false;
    }

    const rating = Number(ratingRaw);
    if (ratingRaw === "" || !Number.isFinite(rating) || rating < 0 || rating > 10) {
      dom.ratingError.textContent = "Enter a rating between 0.0 and 10.0.";
      dom.ratingInput.classList.add("invalid");
      valid = false;
    }

    const date = Number(dateRaw);
    if (dateRaw === "" || !Number.isInteger(date) || date < 1888 || date > 2100) {
      dom.dateError.textContent = "Enter a valid release year (1888–2100).";
      dom.dateInput.classList.add("invalid");
      valid = false;
    }

    if (!valid) return null;
    return { moviename, hero, rating, date };
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    const payload = validateForm();
    if (!payload) return;

    const editingId = dom.movieIdInput.value.trim();
    const isEdit = editingId !== "";

    dom.submitFormBtn.disabled = true;
    dom.submitFormBtn.textContent = isEdit ? "Updating…" : "Saving…";

    try {
      const saved = isEdit
        ? await updateMovie(editingId, payload)
        : await createMovie(payload);

      closeFormModal();
      await fetchMovies();

      // Refresh details modal if user edited the currently open movie
      if (isEdit && !dom.detailsOverlay.hidden && state.selectedMovie && String(state.selectedMovie.id) === editingId) {
        const updated = state.movies.find((m) => String(m.id) === editingId) || saved;
        openDetails(updated);
      }

      showToast(isEdit ? `"${saved.moviename}" updated.` : `"${saved.moviename}" added.`, "success");
    } catch (err) {
      dom.formApiError.hidden = false;
      dom.formApiError.textContent =
        err instanceof TypeError
          ? "Network error while calling the movie API. Make sure Spring Boot is running."
          : err.message || "Failed to save movie.";
    } finally {
      dom.submitFormBtn.disabled = false;
      dom.submitFormBtn.textContent = isEdit ? "Save Changes" : "Add Movie";
    }
  }

  /* ---------- Delete Confirmation ---------- */
  function openDeleteModal(movie) {
    state.pendingDeleteMovie = movie;
    dom.deleteMessage.textContent = `Permanently delete "${movie.moviename}" (${movie.date}) from MySQL?`;
    dom.deleteApiError.hidden = true;
    dom.deleteApiError.textContent = "";
    dom.deleteOverlay.hidden = false;
    syncBodyScrollLock();
  }

  function closeDeleteModal() {
    dom.deleteOverlay.hidden = true;
    state.pendingDeleteMovie = null;
    syncBodyScrollLock();
  }

  async function handleConfirmDelete() {
    const movie = state.pendingDeleteMovie;
    if (!movie) return;

    dom.confirmDeleteBtn.disabled = true;
    dom.confirmDeleteBtn.textContent = "Deleting…";

    try {
      const msg = await deleteMovie(movie.id);
      const deletedId = movie.id;
      closeDeleteModal();
      if (state.selectedMovie && state.selectedMovie.id === deletedId) {
        closeDetails();
      }
      if (state.selectedCardId === String(deletedId)) {
        state.selectedCardId = null;
      }
      await fetchMovies();
      showToast(msg || `"${movie.moviename}" deleted.`, "success");
    } catch (err) {
      dom.deleteApiError.hidden = false;
      dom.deleteApiError.textContent =
        err instanceof TypeError
          ? "Network error while calling DELETE /movies."
          : err.message || "Failed to delete movie.";
    } finally {
      dom.confirmDeleteBtn.disabled = false;
      dom.confirmDeleteBtn.textContent = "Delete";
    }
  }

  /* ---------- Helper to find movie by id ---------- */
  function findMovieById(id) {
    return state.movies.find((m) => String(m.id) === String(id)) || null;
  }

  function setFilter(nextFilter) {
    state.filter = nextFilter;
    render();
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    dom.menuResetBtn.addEventListener("click", () => {
      state.searchQuery = "";
      dom.searchInput.value = "";
      dom.clearSearchBtn.hidden = true;
      setFilter("all");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    dom.openAddBtn.addEventListener("click", () => openFormModal());
    dom.tileAddBtn.addEventListener("click", () => openFormModal());
    dom.retryBtn.addEventListener("click", fetchMovies);

    dom.emptyActionBtn.addEventListener("click", () => {
      if (dom.emptyActionBtn.dataset.mode === "clear") {
        state.searchQuery = "";
        dom.searchInput.value = "";
        dom.clearSearchBtn.hidden = true;
        render();
      } else {
        openFormModal();
      }
    });

    // Search
    dom.searchInput.addEventListener("input", () => {
      state.searchQuery = dom.searchInput.value;
      dom.clearSearchBtn.hidden = state.searchQuery.length === 0;
      render();
    });

    dom.clearSearchBtn.addEventListener("click", () => {
      state.searchQuery = "";
      dom.searchInput.value = "";
      dom.clearSearchBtn.hidden = true;
      dom.searchInput.focus();
      render();
    });

    // Quick filter tiles
    dom.filterTiles.forEach((btn) => {
      btn.addEventListener("click", () => setFilter(btn.dataset.filter));
    });

    // Bottom nav
    dom.navItems.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nav = btn.dataset.nav;
        if (nav === "add") {
          openFormModal();
        } else if (nav === "search") {
          dom.searchInput.focus();
          dom.searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
          setFilter(nav);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });

    // Carousel controls
    dom.carouselPrevBtn.addEventListener("click", () => {
      if (state.featuredMovies.length <= 1) return;
      state.carouselIndex =
        (state.carouselIndex - 1 + state.featuredMovies.length) %
        state.featuredMovies.length;
      updateCarouselPosition();
      startCarouselAutoplay();
    });

    dom.carouselNextBtn.addEventListener("click", () => {
      if (state.featuredMovies.length <= 1) return;
      state.carouselIndex =
        (state.carouselIndex + 1) % state.featuredMovies.length;
      updateCarouselPosition();
      startCarouselAutoplay();
    });

    dom.carouselDots.addEventListener("click", (event) => {
      const dot = event.target.closest(".carousel-dot");
      if (!dot) return;
      state.carouselIndex = Number(dot.dataset.slide);
      updateCarouselPosition();
      startCarouselAutoplay();
    });

    dom.carouselTrack.addEventListener("click", (event) => {
      const slide = event.target.closest(".hero-slide");
      if (!slide) return;
      const movie = findMovieById(slide.dataset.movieId);
      if (movie) openDetails(movie);
    });

    dom.carouselTrack.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const slide = event.target.closest(".hero-slide");
      if (!slide) return;
      event.preventDefault();
      const movie = findMovieById(slide.dataset.movieId);
      if (movie) openDetails(movie);
    });

    // Movie grid delegation (1st click selects card & shows Edit/Delete; 2nd click opens Details)
    dom.movieGrid.addEventListener("click", (event) => {
      const actionBtn = event.target.closest("[data-action]");
      if (actionBtn) {
        event.stopPropagation();
        const movie = findMovieById(actionBtn.dataset.movieId);
        if (!movie) return;
        if (actionBtn.dataset.action === "edit") {
          openFormModal(movie);
        } else if (actionBtn.dataset.action === "delete") {
          openDeleteModal(movie);
        }
        return;
      }

      const card = event.target.closest(".movie-card");
      if (!card) return;
      const movieId = card.dataset.movieId;
      if (state.selectedCardId === movieId) {
        const movie = findMovieById(movieId);
        if (movie) openDetails(movie);
      } else {
        setSelectedCard(movieId);
      }
    });

    dom.movieGrid.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest("button")) return;
      const card = event.target.closest(".movie-card");
      if (!card) return;
      event.preventDefault();
      const movieId = card.dataset.movieId;
      if (state.selectedCardId === movieId) {
        const movie = findMovieById(movieId);
        if (movie) openDetails(movie);
      } else {
        setSelectedCard(movieId);
      }
    });

    // Clicking outside the selected card hides its Edit/Delete buttons
    document.addEventListener("click", (event) => {
      if (state.selectedCardId === null) return;
      if (!dom.detailsOverlay.hidden || !dom.formOverlay.hidden || !dom.deleteOverlay.hidden) {
        return;
      }
      if (!event.target.closest(".movie-card")) {
        setSelectedCard(null);
      }
    });

    // Details modal controls
    dom.closeDetailsBtn.addEventListener("click", closeDetails);
    dom.detailEditIconBtn.addEventListener("click", () => {
      if (state.selectedMovie) openFormModal(state.selectedMovie);
    });
    dom.detailEditBtn.addEventListener("click", () => {
      if (state.selectedMovie) openFormModal(state.selectedMovie);
    });
    dom.detailDeleteIconBtn.addEventListener("click", () => {
      if (state.selectedMovie) openDeleteModal(state.selectedMovie);
    });
    dom.detailDeleteBtn.addEventListener("click", () => {
      if (state.selectedMovie) openDeleteModal(state.selectedMovie);
    });

    // Form modal controls
    dom.closeFormBtn.addEventListener("click", closeFormModal);
    dom.cancelFormBtn.addEventListener("click", closeFormModal);
    dom.movieForm.addEventListener("submit", handleFormSubmit);

    // Delete modal controls
    dom.cancelDeleteBtn.addEventListener("click", closeDeleteModal);
    dom.confirmDeleteBtn.addEventListener("click", handleConfirmDelete);

    // Close overlays on backdrop click
    document.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => {
        const target = el.dataset.close;
        if (target === "details") closeDetails();
        if (target === "form") closeFormModal();
        if (target === "delete") closeDeleteModal();
      });
    });

    // Escape key closes topmost open overlay, or clears selected card
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (!dom.deleteOverlay.hidden) {
        closeDeleteModal();
      } else if (!dom.formOverlay.hidden) {
        closeFormModal();
      } else if (!dom.detailsOverlay.hidden) {
        closeDetails();
      } else if (state.selectedCardId !== null) {
        setSelectedCard(null);
      }
    });
  }

  // Initialize
  bindEvents();
  fetchMovies();
})();
