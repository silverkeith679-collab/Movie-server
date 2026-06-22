
    const API_BASE = 'https://moviemax-worker.piustechdevoff.workers.dev';
    const MASTER_KEY = 'greatdev';

    // Application state
    let moviesList = [];
    let activeFilter = 'All';
    let isUploading = false;

    // Elements lookup
    const elBtnRefresh = document.getElementById('btn-refresh');
    const elIconRefresh = document.getElementById('icon-refresh');
    const elStatCount = document.getElementById('stat-movies-count');
    const elStatSize = document.getElementById('stat-movies-size');
    const elInputFolder = document.getElementById('input-folder');
    const elInputName = document.getElementById('input-name');
    const elInputFile = document.getElementById('input-file');
    const elDropzone = document.getElementById('dropzone');
    const elSelectedFileLabel = document.getElementById('selected-file-label');
    const elFormUpload = document.getElementById('form-upload');
    const elPanelProgress = document.getElementById('panel-progress');
    const elProgressPhase = document.getElementById('uploader-phase');
    const elProgressPercent = document.getElementById('uploader-percentage');
    const elProgressBar = document.getElementById('progress-bar');
    const elOperationLogs = document.getElementById('operation-logs');
    const elBtnSubmit = document.getElementById('btn-submit');
    const elInputSearch = document.getElementById('input-search');
    const elFilterWrapper = document.getElementById('filter-wrapper');
    const elSuggestedFolders = document.getElementById('suggested-folders');
    
    // Panel screens
    const elLoaderPanel = document.getElementById('loader-panel');
    const elErrorPanel = document.getElementById('error-panel');
    const elErrorText = document.getElementById('error-text');
    const elBtnRetry = document.getElementById('btn-retry');
    const elEmptyPanel = document.getElementById('empty-panel');
    const elDirectoryGrid = document.getElementById('directory-grid');
    
    // Theater components
    const elVideoTheater = document.getElementById('video-theater');
    const elTheaterTitle = document.getElementById('theater-title');
    const elTheaterFolder = document.getElementById('theater-folder');
    const elTheaterVideo = document.getElementById('theater-video');
    const elBtnCloseTheater = document.getElementById('btn-close-theater');

    // Header generator
    function getAuthHeaders() {
      return {
        'X-Auth-Key': MASTER_KEY
      };
    }

    // Toast Alerts
    function showToast(message, type = 'success') {
      const container = document.getElementById('toast-container');
      const toast = document.createElement('div');
      toast.className = `p-4 rounded-xl flex items-center gap-3 border shadow-2xl transition-all duration-300 pointer-events-auto select-none translate-x-10 opacity-0 bg-onyx-900 text-xs font-semibold ${
        type === 'success' ? 'border-brand-500/20 text-brand-400' : 'border-red-500/20 text-red-400'
      }`;
      
      const icon = type === 'success' 
        ? `<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`
        : `<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>`;

      toast.innerHTML = `${icon} <div class="flex-1">${message}</div>`;
      container.appendChild(toast);

      // Trigger animation frame details
      requestAnimationFrame(() => {
        toast.style.transform = 'translateX(0)';
        toast.style.opacity = '1';
      });

      // Self-destruct after 4.5 seconds
      setTimeout(() => {
        toast.style.transform = 'translateY(-10px)';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
      }, 4500);
    }

    // Size unit parsed
    function formatBytes(bytes) {
      if (bytes === 0 || !bytes) return '0.00 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // Sanitize user typed folders
    function sanitizeFolderName(name) {
      if (!name) return 'General';
      return name
        .trim()
        .replace(/[^a-zA-Z0-9\-_ ]/g, '') // remove illegal chars
        .replace(/\s+/g, '-')             // turn multiple spaces to a dash
        .toLowerCase();
    }

    // Live movie polling index
    async function fetchMoviesLive() {
      elIconRefresh.classList.add('animate-spin');
      elBtnRefresh.disabled = true;
      
      try {
        const response = await fetch(`${API_BASE}/movies?t=${Date.now()}`, {
          headers: getAuthHeaders()
        });

        if (!response.ok) {
          throw new Error(`Cloudflare API status code return failed with error: ${response.status}`);
        }

        const data = await response.json();
        
        if (data.success && Array.isArray(data.movies)) {
          moviesList = data.movies;
          renderMetrics();
          renderFoldersAssistant();
          renderFilterTags();
          renderMoviesGrid();
          
          elErrorPanel.classList.add('hidden');
          elLoaderPanel.classList.add('hidden');
        } else {
          throw new Error(data.error || "The server sent an unrecognized catalog response shape.");
        }
      } catch (err) {
        console.error("[Movies retrieval failure]", err);
        elErrorText.textContent = err.message || "Failed to make sync connections with the storage server endpoint.";
        elErrorPanel.classList.remove('hidden');
        elLoaderPanel.classList.add('hidden');
        elDirectoryGrid.classList.add('hidden');
        elEmptyPanel.classList.add('hidden');
      } finally {
        elIconRefresh.classList.remove('animate-spin');
        elBtnRefresh.disabled = false;
      }
    }

    // Render counts and metric sizes
    function renderMetrics() {
      elStatCount.textContent = moviesList.length;
      
      const bytesTotal = moviesList.reduce((acc, mov) => acc + (mov.size || 0), 0);
      elStatSize.textContent = formatBytes(bytesTotal);
    }

    // Render suggested quick folders choice list
    function renderFoldersAssistant() {
      elSuggestedFolders.innerHTML = '';
      
      // Extract unique categories, deduplicate
      const categories = [...new Set(moviesList.map(m => m.folder || m.category).filter(Boolean))];
      
      if (categories.length === 0) {
        categories.push('action-movies', 'comedy', 'vj-junior');
      }

      categories.slice(0, 5).forEach(folder => {
        const span = document.createElement('span');
        span.className = "px-2.5 py-1 text-[10px] font-mono font-bold uppercase rounded-md bg-onyx-900 border border-onyx-800 text-onyx-400 hover:text-brand-400 hover:border-brand-500/20 cursor-pointer transition-all";
        span.textContent = folder;
        span.addEventListener('click', () => {
          elInputFolder.value = folder;
        });
        elSuggestedFolders.appendChild(span);
      });
    }

    // Render Category filter buttons
    function renderFilterTags() {
      elFilterWrapper.innerHTML = '';
      
      const categories = ['All', ...new Set(moviesList.map(m => m.folder || m.category).filter(Boolean))];
      
      categories.forEach(cat => {
        const btn = document.createElement('button');
        const isActive = activeFilter === cat;
        btn.className = `px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer border ${
          isActive 
            ? 'bg-brand-500 border-brand-500 text-onyx-950 shadow-md shadow-brand-500/10' 
            : 'bg-onyx-950 border-onyx-750 text-onyx-400 hover:text-white hover:border-onyx-600'
        }`;
        btn.textContent = cat;
        btn.addEventListener('click', () => {
          activeFilter = cat;
          renderFilterTags();
          renderMoviesGrid();
        });
        elFilterWrapper.appendChild(btn);
      });
    }

    // Render Grid items filtered live
    function renderMoviesGrid() {
      elDirectoryGrid.innerHTML = '';
      
      const searchVal = elInputSearch.value.trim().toLowerCase();
      
      const filtered = moviesList.filter(mov => {
        const matchesCat = activeFilter === 'All' || (mov.folder || mov.category) === activeFilter;
        const matchesSearch = !searchVal || mov.name.toLowerCase().includes(searchVal) || (mov.folder || mov.category || '').toLowerCase().includes(searchVal);
        return matchesCat && matchesSearch;
      });

      if (filtered.length === 0) {
        elDirectoryGrid.classList.add('hidden');
        elEmptyPanel.classList.remove('hidden');
        return;
      }

      elEmptyPanel.classList.add('hidden');
      elDirectoryGrid.classList.remove('hidden');

      filtered.forEach(mov => {
        const card = document.createElement('div');
        card.className = "glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 border border-onyx-800 relative select-none animate-fadeIn";
        
        // Render raw HTML structure with native visual cues
        card.innerHTML = `
          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase border border-brand-500/15 text-brand-400 bg-brand-950/45 tracking-wider truncate max-w-full">
                ${mov.folder || mov.category || 'General'}
              </span>
              <span class="text-[10px] font-mono text-onyx-500 font-medium shrink-0">
                ${formatBytes(mov.size)}
              </span>
            </div>
            
            <h3 class="text-sm font-bold text-white tracking-tight line-clamp-2 leading-relaxed" title="${mov.name}">
              ${mov.name}
            </h3>
          </div>
          
          <div class="flex items-center justify-between border-t border-onyx-850 pt-3.5 mt-1">
            <span class="text-[10px] text-onyx-500 font-medium">
              ${mov.uploadedAt ? new Date(mov.uploadedAt).toLocaleDateString() : 'Unknown Date'}
            </span>
            
            <div class="flex items-center gap-2">
              <button 
                class="btn-play px-3.5 py-1.5 bg-onyx-800/80 hover:bg-brand-500 text-onyx-100 hover:text-onyx-950 border border-onyx-700/60 hover:border-brand-500 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-95"
                data-url="${mov.url}"
                data-name="${mov.name}"
                data-folder="${mov.folder || mov.category || 'General'}"
              >
                <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                Preview
              </button>

              <button 
                class="btn-copy p-2 hover:bg-brand-500/10 text-onyx-400 hover:text-brand-400 border border-transparent hover:border-brand-500/20 rounded-lg transition-all active:scale-95 flex items-center justify-center"
                data-url="${mov.url}"
                data-name="${mov.name}"
                title="Copy Streaming URL"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>
                </svg>
              </button>
              
              <button 
                class="btn-delete p-2 hover:bg-red-500/10 text-onyx-500 hover:text-red-400 border border-transparent hover:border-red-500/20 rounded-lg transition-all active:scale-95 flex items-center justify-center"
                data-path="${mov.path}"
                data-name="${mov.name}"
                title="Delete Film"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
              </button>
            </div>
          </div>
        `;

        // Wire event triggers
        card.querySelector('.btn-play').addEventListener('click', (e) => {
          const btn = e.currentTarget;
          openTheater(btn.dataset.url, btn.dataset.name, btn.dataset.folder);
        });

        card.querySelector('.btn-copy').addEventListener('click', (e) => {
          const btn = e.currentTarget;
          copyToClipboard(btn.dataset.url, btn.dataset.name);
        });

        card.querySelector('.btn-delete').addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          await deleteMovieAction(btn.dataset.path, btn.dataset.name);
        });

        elDirectoryGrid.appendChild(card);
      });
    }

    // Interactive Full-Window cinematic player
    function openTheater(url, name, folder) {
      if (!url) {
        showToast("Unable to play: video URL is blank.", "error");
        return;
      }
      elTheaterTitle.textContent = name;
      elTheaterFolder.textContent = `VJ Direct: ${folder.toUpperCase()}`;
      elTheaterVideo.src = url;
      
      elVideoTheater.classList.remove('hidden');
      elVideoTheater.classList.add('flex');
      
      elTheaterVideo.play().catch(err => {
        console.warn("Autoplay block protection triggered:", err);
      });
    }

    function closeTheater() {
      elTheaterVideo.pause();
      elTheaterVideo.src = '';
      elVideoTheater.classList.add('hidden');
      elVideoTheater.classList.remove('flex');
    }

    // Robust copy to clipboard utility with fallback
    async function copyToClipboard(text, name) {
      if (!text) {
        showToast("Error: No URL available to copy.", "error");
        return;
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          showToast(`Stream URL for "${name}" copied!`);
          return;
        }
      } catch (err) {
        console.warn("navigator.clipboard failed, attempting fallback copy method:", err);
      }
      
      // Fallback
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed'; // prevent scrolling
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const success = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (success) {
          showToast(`Stream URL for "${name}" copied!`);
        } else {
          throw new Error("execCommand copy returned false");
        }
      } catch (err) {
        console.error("Clipboard writing error:", err);
        showToast("Failed to copy link automatically. Please check your browser permissions.", "error");
      }
    }

    // Log tracking for the console output in the visual progress panel
    function logUploaderEvent(text, type = 'info') {
      const p = document.createElement('p');
      const time = new Date().toLocaleTimeString();
      p.className = `leading-relaxed py-0.5 ${type === 'success' ? 'text-brand-400' : type === 'error' ? 'text-red-500 font-bold' : 'text-onyx-400'}`;
      p.innerHTML = `<span class="text-onyx-600 font-bold">[${time}]</span> ${text}`;
      elOperationLogs.appendChild(p);
      elOperationLogs.scrollTop = elOperationLogs.scrollHeight;
    }

    // Handles direct binary R2 PUT transfer with upload verification
    async function handlePayloadUpload(file, visualName, rawFolder) {
      const sanitizedFolder = sanitizeFolderName(rawFolder);
      const extension = file.name.substring(file.name.lastIndexOf('.'));
      const fullMovieName = `${visualName}${extension}`;
      
      // Reset progress interface
      elPanelProgress.classList.remove('hidden');
      elProgressBar.style.width = '0%';
      elProgressPercent.textContent = '0%';
      elProgressPhase.textContent = 'Auth Check';
      elOperationLogs.innerHTML = '';
      
      logUploaderEvent(`Starting file dispatch for '${visualName}' (${formatBytes(file.size)})...`);
      logUploaderEvent(`Target folder set to [${sanitizedFolder}] (Derived: movies/${sanitizedFolder}/${fullMovieName})`);
      isUploading = true;
      elBtnSubmit.disabled = true;

      try {
        // Phase 1: Call worker presign url endpoint
        logUploaderEvent("Step 1: Contacting Cloudflare system node to receive secure direct-upload authorization...");
        
        const presignParams = new URLSearchParams({
          movieName: fullMovieName,
          folder: sanitizedFolder,
          contentType: file.type || 'video/mp4'
        });

        const presignUrl = `${API_BASE}/presign?${presignParams.toString()}`;
        console.log('[API Dispatch] Requesting presign:', presignUrl);

        const presignRes = await fetch(presignUrl, {
          headers: getAuthHeaders()
        });

        if (!presignRes.ok) {
          const rText = await presignRes.text();
          let errData;
          try { errData = JSON.parse(rText); } catch(_) {}
          throw new Error(errData?.error || `Authorization request rejected by Worker: status ${presignRes.status}`);
        }

        const { uploadUrl, key } = await presignRes.json();
        logUploaderEvent("Direct authorization approved! Target key generated.", 'success');
        
        // Phase 2: PUT Binary streams directly to Cloudflare
        logUploaderEvent("Step 2: Stream PUT binary bundle directly to R2 Cloudflare block nodes...");
        elProgressPhase.textContent = 'Transferring';

        await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          
          xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
              const currentPercent = Math.round((e.loaded / e.total) * 100);
              elProgressBar.style.width = `${currentPercent}%`;
              elProgressPercent.textContent = `${currentPercent}%`;
              
              // Informative upload logs on chunk intervals
              if (currentPercent % 25 === 0 && currentPercent > 0 && currentPercent < 100) {
                logUploaderEvent(`Streaming progress: ${currentPercent}% complete...`);
              }
            }
          });

          xhr.addEventListener('load', () => {
            console.log('[Upload XHR] Direct PUT return status code:', xhr.status);
            // PUT standard response range checkout (Any 200 or 201 is perfect transaction)
            if (xhr.status >= 200 && xhr.status < 300) {
              logUploaderEvent("Binary payload successfully confirmed. Storage received bytes.", 'success');
              resolve();
            } else {
              reject(new Error(`Storage bucket returned state code: ${xhr.status}. Transfer rejected.`));
            }
          });

          xhr.addEventListener('error', () => {
            reject(new Error("Physical layer socket disconnection experienced during transmission. Check CORS/Network settings."));
          });

          xhr.open('PUT', uploadUrl);
          xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
          xhr.send(file);
        });

        // Phase 3: Verification indexing confirmations
        logUploaderEvent("Step 3: Triggering Cloudflare Head validation to ensure direct bucket sync...");
        elProgressPhase.textContent = 'Verifying';
        
        const verifyEndpoint = `${API_BASE}/verify-upload?key=${encodeURIComponent(key)}`;
        let exists = false;
        
        // Poll worker endpoint for verification trace up to 8 times
        const maxRetries = 8;
        const delayBetweenPolls = 1500;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          logUploaderEvent(`Verification query check ${attempt}/${maxRetries}...`);
          
          try {
            const vRes = await fetch(verifyEndpoint, { headers: getAuthHeaders() });
            
            if (vRes.ok) {
              const vData = await vRes.json();
              if (vData.success && vData.exists) {
                exists = true;
                logUploaderEvent("Verification success! Key listed in Cloudflare catalog.", 'success');
                break;
              }
            }
          } catch(e) {
            console.warn(`[Verification Attempt Error] Non-blocking trace:`, e);
          }

          if (attempt < maxRetries) {
            await new Promise(r => setTimeout(r, delayBetweenPolls));
          }
        }

        if (!exists) {
          throw new Error("File not found in storage after upload. Bucket index has not finalized or key misaligned.");
        }

        // Complete upload workflow
        elProgressPhase.textContent = 'Success!';
        logUploaderEvent(`Payload fully verified in R2. Synchronizing MovieMax views...`, 'success');
        
        showToast("Movie uploaded and verified successfully in storage!", 'success');
        
        // Fully wipe choices
        elInputName.value = '';
        elInputFile.value = '';
        elSelectedFileLabel.textContent = 'No file chosen';
        elSelectedFileLabel.classList.add('hidden');
        
        // Fetch new truth
        await fetchMoviesLive();

      } catch (err) {
        console.error('[Upload System Error Log]', err);
        elProgressPhase.textContent = 'Failed';
        logUploaderEvent(`Error: ${err.message}`, 'error');
        showToast(`Upload disrupted: ${err.message}`, 'error');
      } finally {
        isUploading = false;
        elBtnSubmit.disabled = false;
      }
    }

    // Action to delete movie cleanly
    async function deleteMovieAction(path, name) {
      const confirmDelete = confirm(`WARNING: Are you sure you want to permanently delete the movie:\n"${name}"?\nThis is a destructive operation and cannot be undone.`);
      
      if (!confirmDelete) return;

      try {
        showToast(`Issuing delete command on R2...`);
        
        const deleteUrl = `${API_BASE}/movie`;
        const response = await fetch(deleteUrl, {
          method: 'DELETE',
          headers: {
            ...getAuthHeaders(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ path: path })
        });

        if (!response.ok) {
          const rText = await response.text();
          let errData;
          try { errData = JSON.parse(rText); } catch(_) {}
          throw new Error(errData?.error || `Worker reported error status ${response.status} upon deletion request.`);
        }

        const data = await response.json();
        
        if (data.success) {
          showToast(`"${name}" successfully deleted!`);
          // Query movies live immediately
          await fetchMoviesLive();
        } else {
          throw new Error(data.error || "The storage node returned a negative confirmation on delete.");
        }

      } catch (err) {
        console.error('[Delete System Error Log]', err);
        showToast(`System Error: Deletion protocol failed.\n${err.message}`, 'error');
      }
    }

    // EVENT LISTENERS REGISTER
    
    // Refresh clicker
    elBtnRefresh.addEventListener('click', fetchMoviesLive);
    elBtnRetry.addEventListener('click', fetchMoviesLive);

    // Live search input handler
    elInputSearch.addEventListener('input', renderMoviesGrid);

    // Selected file label helper
    elInputFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        elSelectedFileLabel.textContent = `${file.name} (${formatBytes(file.size)})`;
        elSelectedFileLabel.classList.remove('hidden');
        // Preset custom input visual name cleanly
        const base = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
        elInputName.value = base;
      } else {
        elSelectedFileLabel.textContent = 'No file chosen';
        elSelectedFileLabel.classList.add('hidden');
      }
    });

    // Dropzone visuals support
    ['dragenter', 'dragover'].forEach(eventName => {
      elDropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        elDropzone.classList.add('border-brand-500', 'bg-brand-950/20');
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      elDropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        elDropzone.classList.remove('border-brand-500', 'bg-brand-950/20');
      }, false);
    });

    elDropzone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files.length > 0) {
        elInputFile.files = files;
        // Trigger manually the input onchange effect
        elInputFile.dispatchEvent(new Event('change'));
      }
    });

    // Form uploader worker submission
    elFormUpload.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const file = elInputFile.files[0];
      const name = elInputName.value.trim();
      const folder = elInputFolder.value.trim();

      if (!file || !name || !folder) {
        showToast("Please provide all required inputs.", 'error');
        return;
      }

      if (isUploading) {
        showToast("An upload transaction is already running in background.", 'error');
        return;
      }

      handlePayloadUpload(file, name, folder);
    });

    // Close screen preview theater element
    elBtnCloseTheater.addEventListener('click', closeTheater);
    
    // Close theater on clicking the backdrop mask as well
    elVideoTheater.addEventListener('click', (e) => {
      if (e.target === elVideoTheater) closeTheater();
    });

    // Start-up sequence call
    fetchMoviesLive();
    
  