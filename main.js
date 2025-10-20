const API_KEY = '8265bd1679663a7ea12ac168da84d2e8';
        const BASE_URL = 'https://api.themoviedb.org/3';
        const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

        const GENRE_MAP = {
            'action': 28, 'adventure': 12, 'animation': 16, 'comedy': 35, 'crime': 80,
            'drama': 18, 'family': 10751, 'fantasy': 14, 'history': 36, 'horror': 27,
            'music': 10402, 'mystery': 9648, 'romance': 10749, 'sci-fi': 878,
            'science fiction': 878, 'tv movie': 10770, 'thriller': 53, 'war': 10752, 'western': 37
        };

        let searchTimeout;
        let isChatInitialized = false;
        let chatHistory = [];
        let userPreferences = { watchedMovies: [], prefersAdult: false };
        let lastRecommendationQuery = { genres: [], modifiers: '', page: 1, results: [], lastSuggestedIndex: -1 };

        const mainContentArea = document.getElementById('mainContentArea');
        const searchInput = document.getElementById('searchInput');
        const modal = document.getElementById('movieModal');
        const modalBody = document.getElementById('modalBody');
        const closeModalBtn = document.getElementById('closeModal');
        const videoPlayerContainer = document.getElementById('videoPlayerContainer');
        const chatWindow = document.getElementById('chatWindow');
        const chatMessages = document.getElementById('chatMessages');
        const chatInput = document.getElementById('chatInput');
        const sendBtn = document.getElementById('sendBtn');
        const chatToggleBtn = document.getElementById('chatToggleBtn');

        function createStars() {
            const starsContainer = document.getElementById('stars');
            for (let i = 0; i < 80; i++) {
                const star = document.createElement('div');
                star.className = 'star';
                star.style.left = Math.random() * 100 + '%';
                star.style.top = Math.random() * 100 + '%';
                star.style.animationDelay = Math.random() * 3 + 's';
                starsContainer.appendChild(star);
            }
        }

        async function fetchApi(endpoint) {
            try {
                const response = await fetch(`${BASE_URL}${endpoint}`);
                if (!response.ok) { return null; }
                return await response.json();
            } catch (error) {
                console.error(`Fetch Error for ${endpoint}:`, error);
                return null;
            }
        }

        function createMovieCard(movie, index = 0) {
            const posterUrl = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : 'https://placehold.co/500x750/3b82f6/ffffff?text=No+Image';
            const year = movie.release_date ? movie.release_date.split('-')[0] : 'N/A';
            const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
            const safeTitle = movie.title.replace(/'/g, '&#39;').replace(/"/g, '&quot;');
            return `
                <div class="movie-card" onclick="showMovieDetails(${movie.id})" role="button" tabindex="0" aria-label="View details for ${safeTitle}" style="animation-delay: ${index * 0.05}s">
                    <div class="movie-poster">
                        <img src="${posterUrl}" alt="${safeTitle}" loading="lazy" onerror="this.onerror=null;this.src='https://placehold.co/500x750/3b82f6/ffffff?text=No+Image';">
                        <div class="play-overlay"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5V19L19 12L8 5Z"></path></svg></div>
                    </div>
                    <div class="movie-info">
                        <div class="movie-title">${movie.title}</div>
                        <div class="movie-meta">
                            <span>${year}</span>
                            <span class="rating"><span class="rating-badge"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12.0006 18.26L4.94715 22.2082L6.52248 14.2799L0.587891 8.7918L8.61493 7.84006L12.0006 0.5L15.3862 7.84006L23.4132 8.7918L17.4787 14.2799L19.054 22.2082L12.0006 18.26Z"></path></svg>${rating}</span></span>
                        </div>
                    </div>
                </div>`;
        }
        
        function createPlaceholderCard() {
            return `<div class="placeholder-card"><div class="placeholder-poster shimmer"></div><div class="placeholder-info"><div class="placeholder-line shimmer"></div><div class="placeholder-line short shimmer"></div></div></div>`;
        }

        function renderPlaceholders(container, count = 12) {
            if (!container) return;
            const grid = document.createElement('div');
            grid.className = 'movies-grid';
            grid.innerHTML = Array(count).fill(createPlaceholderCard()).join('');
            container.innerHTML = '';
            container.appendChild(grid);
        }

        function renderMovies(movies, container) {
            if (!container) return;
            if (!movies || movies.length === 0) {
                container.innerHTML = '<div class="error">No movies found.</div>';
                return;
            }
            const grid = document.createElement('div');
            grid.className = 'movies-grid';
            grid.innerHTML = movies.map((movie, index) => createMovieCard(movie, index)).join('');
            container.innerHTML = '';
            container.appendChild(grid);
        }

        async function showMovieDetails(movieId) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
            modalBody.innerHTML = '<div class="loading">Loading movie details...</div>';
            videoPlayerContainer.style.display = 'none';

            const movie = await fetchApi(`/movie/${movieId}?api_key=${API_KEY}&append_to_response=videos,credits`);

            if (!movie) {
                modalBody.innerHTML = '<div class="error">Failed to load movie details. Please try again.</div>';
                return;
            }
            if (!userPreferences.watchedMovies.includes(movieId)) {
                 userPreferences.watchedMovies.push(movieId);
            }

            const genres = movie.genres ? movie.genres.map(g => `<span class="genre-tag">${g.name}</span>`).join('') : '';
            const videos = movie.videos?.results || [];
            const trailer = videos.find(video => video.site === 'YouTube' && video.type === 'Trailer');
            const cast = movie.credits?.cast?.slice(0, 5).map(c => c.name).join(', ') || 'N/A';
            const director = movie.credits?.crew?.find(c => c.job === 'Director')?.name || 'N/A';
            const posterUrl = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : 'https://placehold.co/500x750/3b82f6/ffffff?text=No+Image';

            if (trailer) {
                videoPlayerContainer.innerHTML = `<iframe src="https://www.youtube.com/embed/${trailer.key}?autoplay=0&rel=0" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
                videoPlayerContainer.style.display = 'block';
            } else {
                videoPlayerContainer.innerHTML = '';
                videoPlayerContainer.style.display = 'none';
            }

            const modalContentHTML = `
                <div class="modal-header modal-anim-item">
                    <div class="modal-poster"><img src="${posterUrl}" alt="${movie.title}"></div>
                    <div>
                        <h2 class="modal-title">${movie.title}</h2>
                        <div class="modal-subtitle">${movie.tagline || ''}</div>
                        <div class="rating-display">
                            <span class="rating-star"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12.0006 18.26L4.94715 22.2082L6.52248 14.2799L0.587891 8.7918L8.61493 7.84006L12.0006 0.5L15.3862 7.84006L23.4132 8.7918L17.4787 14.2799L19.054 22.2082L12.0006 18.26Z"></path></svg></span>
                            <span class="rating-value">${movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}</span>
                            <span style="opacity: 0.6;">/10</span>
                        </div>
                    </div>
                </div>
                <div class="genre-tags modal-anim-item">${genres}</div>
                <div class="modal-details modal-anim-item">
                    <div class="detail-row">
                        <div class="detail-item"><span class="detail-label">Release Date</span><span class="detail-value">${movie.release_date || 'N/A'}</span></div>
                        <div class="detail-item"><span class="detail-label">Runtime</span><span class="detail-value">${movie.runtime ? `${movie.runtime} min` : 'N/A'}</span></div>
                        <div class="detail-item"><span class="detail-label">Status</span><span class="detail-value">${movie.status || 'N/A'}</span></div>
                    </div>
                    <div class="detail-row"><div class="detail-item"><span class="detail-label">Director</span><span class="detail-value">${director}</span></div></div>
                    <div class="detail-row"><div class="detail-item"><span class="detail-label">Cast</span><span class="detail-value">${cast}</span></div></div>
                    ${movie.budget > 0 ? `<div class="detail-row"><div class="detail-item"><span class="detail-label">Budget</span><span class="detail-value">$${movie.budget.toLocaleString()}</span></div>${movie.revenue > 0 ? `<div class="detail-item"><span class="detail-label">Revenue</span><span class="detail-value">$${movie.revenue.toLocaleString()}</span></div>` : ''}</div>` : ''}
                </div>
                <div class="overview-section modal-anim-item"><h3>Overview</h3><p>${movie.overview || 'No overview available.'}</p></div>`;

            modalBody.innerHTML = modalContentHTML;
            modalBody.querySelectorAll('.modal-anim-item').forEach((item, index) => {
                item.style.animationDelay = `${index * 0.1}s`;
            });
        }

        function closeModal() {
            modal.classList.remove('active');
            document.body.style.overflow = 'auto';
            videoPlayerContainer.innerHTML = '';
            videoPlayerContainer.style.display = 'none';
        }

        function switchContent(contentSetupFunction) {
            mainContentArea.classList.add('fade-out');
            setTimeout(() => {
                contentSetupFunction();
                mainContentArea.classList.remove('fade-out');
            }, 300);
        }

        function performSearch(query) {
             switchContent(() => {
                mainContentArea.innerHTML = `<div class="section-header"><div class="section-title">Search Results for "${query}"</div></div><div id="searchResults"></div>`;
                const searchResultsContainer = document.getElementById('searchResults');
                renderPlaceholders(searchResultsContainer);
                fetchApi(`/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}`).then(data => {
                    renderMovies(data ? data.results : [], searchResultsContainer);
                });
            });
        }

        function loadHomepage() {
             switchContent(() => {
                mainContentArea.innerHTML = `
                    <div class="section-header"><div class="section-title">Trending Now</div></div><div id="trendingSection"></div>
                    <div class="section-header"><div class="section-title">Popular Movies</div></div><div id="popularSection"></div>
                    <div class="section-header"><div class="section-title">Top Rated</div></div><div id="topRatedSection"></div>`;
                initApp();
            });
        }

        function loadNetflixContent() {
            switchContent(() => {
                mainContentArea.innerHTML = `<div class="section-header"><div class="section-title">Now on Netflix</div></div><div id="netflixSection"></div>`;
                const netflixContainer = document.getElementById('netflixSection');
                renderPlaceholders(netflixContainer);
                fetchApi(`/discover/movie?api_key=${API_KEY}&with_watch_providers=8&watch_region=US&language=en-US&sort_by=popularity.desc`).then(data => {
                    renderMovies(data ? data.results : [], netflixContainer);
                });
            });
        }

        function loadUpcoming() {
            switchContent(() => {
                mainContentArea.innerHTML = `<div class="section-header"><div class="section-title">Upcoming Movies</div></div><div id="upcomingSection"></div>`;
                const upcomingContainer = document.getElementById('upcomingSection');
                renderPlaceholders(upcomingContainer);
                fetchApi(`/movie/upcoming?api_key=${API_KEY}&language=en-US&region=US`).then(data => {
                    renderMovies(data ? data.results : [], upcomingContainer);
                });
            });
        }

        async function loadContent(type, endpoint) {
            const section = document.getElementById(`${type}Section`);
            if (!section) return;
            renderPlaceholders(section);
            const data = await fetchApi(`${endpoint}?api_key=${API_KEY}&language=en-US`);
            renderMovies(data ? data.results : [], section);
        }

        function initApp() {
            loadContent('trending', '/trending/movie/week');
            loadContent('popular', '/movie/popular');
            loadContent('top_rated', '/movie/top_rated');
        }
        
        function sanitize(text) {
            const element = document.createElement('div');
            element.innerText = text;
            return element.innerHTML;
        }

        function addMessageToChat(sender, message) {
            const { text, chips, recommendation } = message;
            const messageEl = document.createElement('div');
            messageEl.classList.add('message', sender);

            const avatarHTML = `<div class="message-avatar">${sender === 'ai' ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C17.52 2 22 6.48 22 12C22 17.52 17.52 22 12 22C6.48 22 2 17.52 2 12C2 6.48 6.48 2 12 2ZM12 4C7.58 4 4 7.58 4 12C4 16.42 7.58 20 12 20C16.42 20 20 16.42 20 12C20 7.58 16.42 4 12 4ZM9 11V13H15V11H9ZM7 12C7 11.4477 7.44772 11 8 11C8.55228 11 9 11.4477 9 12C9 12.5523 8.55228 13 8 13C7.44772 13 7 12.5523 7 12ZM15 12C15 11.4477 15.4477 11 16 11C16.5523 11 17 11.4477 17 12C17 12.5523 16.5523 13 16 13C15.4477 13 15 12.5523 15 12Z"></path></svg>' : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M4 22C4 17.5817 7.58172 14 12 14C16.4183 14 20 17.5817 20 22H4ZM12 13C8.68629 13 6 10.3137 6 7C6 3.68629 8.68629 1 12 1C15.3137 1 18 3.68629 18 7C18 10.3137 15.3137 13 12 13Z"></path></svg>'}</div>`;
            let contentHTML = `<div class="message-content">`;

            if (text) {
                contentHTML += `<p>${sender === 'user' ? sanitize(text) : text}</p>`;
            }

            if (recommendation) {
                const poster = recommendation.poster_path ? `${IMAGE_BASE_URL}${recommendation.poster_path}` : 'https://placehold.co/500x750/3b82f6/ffffff?text=No+Image';
                const yr = recommendation.release_date ? recommendation.release_date.split('-')[0] : 'N/A';
                contentHTML += `
                    <div class="movie-recommendation" onclick="showMovieDetails(${recommendation.id}); toggleChat();">
                        <div class="rec-poster"><img src="${poster}" alt="${recommendation.title}" loading="lazy"></div>
                        <div class="rec-info">
                            <div class="rec-title">${recommendation.title}</div>
                            <div class="rec-meta">${yr} • ★ ${recommendation.vote_average.toFixed(1)}</div>
                            <div class="rec-reason">${recommendation.reason || ''}</div>
                        </div>
                    </div>`;
            }

            if (chips && chips.length > 0) {
                contentHTML += `<div class="suggestion-chips">${chips.map(chip => `<button class="suggestion-chip" onclick="sendChip('${chip}')">${chip}</button>`).join('')}</div>`;
            }

            contentHTML += `</div>`;
            messageEl.innerHTML = avatarHTML + contentHTML;
            chatMessages.appendChild(messageEl);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }

        function sendChip(text) {
            chatInput.value = text;
            sendMessage();
        }

        function toggleChat() {
            const isActive = chatWindow.classList.toggle('active');
            const icon = isActive 
                ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M11.9997 10.5865L16.9495 5.63672L18.3637 7.05093L13.4139 12.0007L18.3637 16.9504L16.9495 18.3646L11.9997 13.4148L7.04996 18.3646L5.63574 16.9504L10.5855 12.0007L5.63574 7.05093L7.04996 5.63672L11.9997 10.5865Z"></path></svg>'
                : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C17.52 2 22 6.48 22 12C22 17.52 17.52 22 12 22C6.48 22 2 17.52 2 12C2 6.48 6.48 2 12 2ZM12 4C7.58 4 4 7.58 4 12C4 16.42 7.58 20 12 20C16.42 20 20 16.42 20 12C20 7.58 16.42 4 12 4ZM9 11V13H15V11H9ZM7 12C7 11.4477 7.44772 11 8 11C8.55228 11 9 11.4477 9 12C9 12.5523 8.55228 13 8 13C7.44772 13 7 12.5523 7 12ZM15 12C15 11.4477 15.4477 11 16 11C16.5523 11 17 11.4477 17 12C17 12.5523 16.5523 13 16 13C15.4477 13 15 12.5523 15 12Z"></path></svg>';
            chatToggleBtn.innerHTML = icon;

            if (isActive) {
                chatInput.focus();
                if (!isChatInitialized) {
                    addMessageToChat('ai', {
                        text: "Hi! I'm MovieMate, your intelligent film assistant. Ask me anything, like 'find a funny movie with Adam Sandler' or 'what are some good sci-fi movies from the 90s?'",
                    });
                    isChatInitialized = true;
                }
            }
        }

        function showTypingIndicator() {
            if (document.getElementById('typingIndicator')) return;
            const typingEl = document.createElement('div');
            typingEl.className = 'message ai typing-indicator';
            typingEl.id = 'typingIndicator';
            typingEl.innerHTML = `<div class="message-avatar"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C17.52 2 22 6.48 22 12C22 17.52 17.52 22 12 22C6.48 22 2 17.52 2 12C2 6.48 6.48 2 12 2ZM12 4C7.58 4 4 7.58 4 12C4 16.42 7.58 20 12 20C16.42 20 20 16.42 20 12C20 7.58 16.42 4 12 4ZM9 11V13H15V11H9ZM7 12C7 11.4477 7.44772 11 8 11C8.55228 11 9 11.4477 9 12C9 12.5523 8.55228 13 8 13C7.44772 13 7 12.5523 7 12ZM15 12C15 11.4477 15.4477 11 16 11C16.5523 11 17 11.4477 17 12C17 12.5523 16.5523 13 16 13C15.4477 13 15 12.5523 15 12Z"></path></svg></div><div class="message-content"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
            chatMessages.appendChild(typingEl);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }

        function hideTypingIndicator() {
            document.getElementById('typingIndicator')?.remove();
        }
        
        async function getAiResponse(userMessage) {
            const msg = userMessage.toLowerCase().trim();

            if (conversationPatterns.requestAnother.some(k => msg.includes(k))) {
                if (lastRecommendationQuery.genres.length > 0 && lastRecommendationQuery.results.length > 0) {
                    let nextIndex = lastRecommendationQuery.lastSuggestedIndex + 1;
                    let availableSuggestions = lastRecommendationQuery.results.slice(nextIndex).filter(movie => !userPreferences.watchedMovies.includes(movie.id));

                    if (availableSuggestions.length > 0) {
                        const nextSuggestion = availableSuggestions[0];
                        lastRecommendationQuery.lastSuggestedIndex = lastRecommendationQuery.results.findIndex(m => m.id === nextSuggestion.id);
                        let reason = `Here's another one with: ${lastRecommendationQuery.genres.join(', ')}`;
                        if (userPreferences.prefersAdult) reason += " (incl. adult)";
                        nextSuggestion.reason = reason;
                        return { text: "Okay, how about this one?", recommendation: nextSuggestion, chips: ["Suggest another", "That's not right"] };
                    } else {
                        lastRecommendationQuery.page++;
                        lastRecommendationQuery.lastSuggestedIndex = -1;
                        let genreIds = lastRecommendationQuery.genres.map(name => GENRE_MAP[name]).filter(id => id);
                        let endpoint = `/discover/movie?api_key=${API_KEY}&language=en-US&sort_by=popularity.desc&with_genres=${genreIds.join(',')}${lastRecommendationQuery.modifiers}&page=${lastRecommendationQuery.page}`;
                        const data = await fetchApi(endpoint);

                        if (data && data.results.length > 0) {
                            lastRecommendationQuery.results = data.results;
                            const filteredMovies = data.results.filter(movie => !userPreferences.watchedMovies.includes(movie.id));
                            const nextSuggestion = (filteredMovies.length > 0) ? filteredMovies[0] : data.results[0];
                            lastRecommendationQuery.lastSuggestedIndex = lastRecommendationQuery.results.findIndex(m => m.id === nextSuggestion.id);
                            let reason = `Okay, fetching more: ${lastRecommendationQuery.genres.join(', ')}`;
                            if (userPreferences.prefersAdult) reason += " (incl. adult)";
                             nextSuggestion.reason = reason;
                            return { text: `Alright, looking for more... How about this ${lastRecommendationQuery.genres[0]} movie?`, recommendation: nextSuggestion, chips: ["Suggest another", "That's not right"] };
                        } else {
                            lastRecommendationQuery = { genres: [], modifiers: '', page: 1, results: [], lastSuggestedIndex: -1 };
                            return { text: "I've run out of suggestions for that request! 😅 Try asking for something new.", chips: ["Suggest a comedy", "Surprise me!"] };
                        }
                    }
                } else {
                     return { text: "Another *what*? Please tell me what you'd like first.", chips: ["Find me a thriller", "What can you do?"] };
                }
            }

            if (conversationPatterns.disagreement.some(k => msg.includes(k))) {
                lastRecommendationQuery = { genres: [], modifiers: '', page: 1, results: [], lastSuggestedIndex: -1 };
                return { text: "My mistake! 😥 What would you like instead?", chips: ["A horror movie", "Something for the family"] };
            }
            if (conversationPatterns.greetings.some(g => msg.startsWith(g))) {
                return { text: "Hey there! 👋 What kind of movie?" };
            }
            if (conversationPatterns.thanks.some(g => msg.includes(g))) {
                return { text: "You're welcome! Need anything else?" };
            }
            if (conversationPatterns.needHelp.some(g => msg.includes(g))) {
                lastRecommendationQuery = { genres: [], modifiers: '', page: 1, results: [], lastSuggestedIndex: -1 };
                return { text: "I find movies! Tell me a genre like 'funny' or 'action'.", chips: ["Suggest a thriller", "I'm bored"] };
            }

            let detectedGenres = [];
            let detectedModifiers = [];
            for (const genreName in genreKeywords) { if (genreKeywords[genreName].some(k => msg.includes(k))) detectedGenres.push(genreName); }
            for (const modifierName in modifierKeywords) { if (modifierKeywords[modifierName].some(k => msg.includes(k))) detectedModifiers.push(modifierName); }
            for (const moodName in moodMap) { if (msg.includes(moodName)) detectedGenres.push(...moodMap[moodName]); }

            if (conversationPatterns.mood.some(m => msg.includes(m))) {
                lastRecommendationQuery = { genres: [], modifiers: '', page: 1, results: [], lastSuggestedIndex: -1 };
                const randomPage = Math.floor(Math.random() * 20) + 1;
                const data = await fetchApi(`/movie/top_rated?api_key=${API_KEY}&language=en-US&page=${randomPage}`);
                if (data && data.results.length > 0) {
                    const movie = data.results[Math.floor(Math.random() * data.results.length)];
                    movie.reason = "Here's a highly-rated movie!";
                    return { text: "Okay, how about this one?", recommendation: movie };
                }
            }

            let modifierQuery = '';
            if (detectedModifiers.includes('adult')) userPreferences.prefersAdult = true;
            if (userPreferences.prefersAdult) modifierQuery = '&include_adult=true';

            if (detectedGenres.length > 0) {
                const uniqueGenres = [...new Set(detectedGenres)];
                const genreIds = uniqueGenres.map(name => GENRE_MAP[name]).filter(id => id);

                if (genreIds.length > 0) {
                    let currentPage = 1;
                    let endpoint = `/discover/movie?api_key=${API_KEY}&language=en-US&sort_by=popularity.desc&with_genres=${genreIds.join(',')}${modifierQuery}&page=${currentPage}`;
                    const data = await fetchApi(endpoint);

                    if (data && data.results.length > 0) {
                        const filteredMovies = data.results.filter(movie => !userPreferences.watchedMovies.includes(movie.id));
                        if (filteredMovies.length === 0) {
                           const movieToSuggest = data.results[0];
                            lastRecommendationQuery = { genres: uniqueGenres, modifiers: modifierQuery, page: currentPage, results: data.results, lastSuggestedIndex: 0 };
                            movieToSuggest.reason = "You've seen popular ones, but here's the top hit anyway!";
                             return { text: `Looking for ${uniqueGenres[0]} movies...`, recommendation: movieToSuggest, chips: ["Suggest another", "That's not right"] };
                        }

                        const poolSize = Math.min(5, filteredMovies.length);
                        const randomIndex = Math.floor(Math.random() * poolSize);
                        const movieToSuggest = filteredMovies[randomIndex];

                        lastRecommendationQuery = {
                            genres: uniqueGenres, modifiers: modifierQuery, page: currentPage, results: data.results,
                            lastSuggestedIndex: data.results.findIndex(m => m.id === movieToSuggest.id)
                        };
                        
                        let reason = `Because you asked for: ${uniqueGenres.join(', ')}`;
                        if (userPreferences.prefersAdult) reason += " (incl. adult)";
                        movieToSuggest.reason = reason;
                        return { text: `Found a great ${uniqueGenres[0]} movie!`, recommendation: movieToSuggest, chips: ["Suggest another", "That's not right"] };
                    }
                }
            }

            lastRecommendationQuery = { genres: [], modifiers: '', page: 1, results: [], lastSuggestedIndex: -1 };
            return { text: "Sorry, I'm not sure. 😕 Try a genre like 'action' or 'horror'.", chips: ["What can you do?", "Show me popular movies"] };
        }

        async function sendMessage() {
            const userMessage = chatInput.value.trim();
            if (!userMessage) return;

            addMessageToChat('user', { text: userMessage });
            chatHistory.push({ role: "user", parts: [{ text: userMessage }] });
            chatInput.value = '';
            sendBtn.disabled = true;
            showTypingIndicator();

            const response = await getAiResponse(userMessage);

            hideTypingIndicator();
            addMessageToChat('ai', response);
            chatHistory.push({ role: "model", parts: [{ text: JSON.stringify(response) }] });
            sendBtn.disabled = false;
            chatInput.focus();
        }

        document.addEventListener('DOMContentLoaded', () => {
            createStars();
            loadHomepage();

            searchInput.addEventListener('keyup', (e) => {
                clearTimeout(searchTimeout);
                const query = e.target.value.trim();
                if (e.key === 'Enter' && query) { performSearch(query); }
                else if (query) { searchTimeout = setTimeout(() => { performSearch(query); }, 500); }
                else { loadHomepage(); }
            });

            closeModalBtn.addEventListener('click', closeModal);
            modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

            chatInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
            });
        });