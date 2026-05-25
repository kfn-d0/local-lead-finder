let state = {
  apiKey: '',
  query: '',
  location: '',
  places: [],
  currentFilter: 'all',
  isProcessing: false,
  processedCount: 0,
  sortKey: '',
  sortOrder: 'asc'
};

const DEFAULT_API_KEY = '';
let backendHasKey = false;

const searchForm = document.getElementById('search-form');
const apiKeyInput = document.getElementById('api-key');
const toggleKeyBtn = document.getElementById('toggle-key-visibility');
const queryInput = document.getElementById('search-query');
const locationInput = document.getElementById('search-location');
const startBtn = document.getElementById('start-btn');

const statTotal = document.getElementById('stat-total');
const statEmails = document.getElementById('stat-emails');
const statWebsites = document.getElementById('stat-websites');

const progressCard = document.getElementById('progress-card');
const progressStatusText = document.getElementById('progress-status-text');
const progressPercentage = document.getElementById('progress-percentage');
const progressBarFill = document.getElementById('progress-bar-fill');
const progressDetailsText = document.getElementById('progress-details-text');

const resultsBody = document.getElementById('results-body');
const exportCsvBtn = document.getElementById('export-csv');
const exportJsonBtn = document.getElementById('export-json');
const filterBtns = document.querySelectorAll('.filter-btn');

document.addEventListener('DOMContentLoaded', () => {
  const savedKey = localStorage.getItem('maps_api_key');
  apiKeyInput.value = savedKey || DEFAULT_API_KEY;
  state.apiKey = apiKeyInput.value;

  checkServerConfig();

  toggleKeyBtn.addEventListener('click', () => {
    const isPassword = apiKeyInput.type === 'password';
    apiKeyInput.type = isPassword ? 'text' : 'password';
    toggleKeyBtn.querySelector('i').setAttribute('data-lucide', isPassword ? 'eye-off' : 'eye');
    lucide.createIcons();
  });

  searchForm.addEventListener('submit', handleSearchSubmit);

  filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      filterBtns.forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      state.currentFilter = e.target.getAttribute('data-filter');
      renderTable();
    });
  });

  exportCsvBtn.addEventListener('click', exportToCSV);
  exportJsonBtn.addEventListener('click', exportToJSON);

  const clearTerminalBtn = document.getElementById('clear-terminal');
  if (clearTerminalBtn) {
    clearTerminalBtn.addEventListener('click', () => {
      const terminalBody = document.getElementById('terminal-body');
      if (terminalBody) terminalBody.innerHTML = '';
    });
  }

  document.querySelectorAll('.sortable-header').forEach(header => {
    header.addEventListener('click', () => {
      const sortKey = header.getAttribute('data-sort');
      if (state.sortKey === sortKey) {
        state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortKey = sortKey;
        state.sortOrder = 'asc';
      }

      document.querySelectorAll('.sortable-header').forEach(h => {
        h.classList.remove('asc', 'desc');
        const icon = h.querySelector('i');
        if (icon) icon.setAttribute('data-lucide', 'arrow-up-down');
      });

      header.classList.add(state.sortOrder);
      const activeIcon = header.querySelector('i');
      if (activeIcon) {
        activeIcon.setAttribute('data-lucide', state.sortOrder === 'asc' ? 'arrow-up' : 'arrow-down');
      }

      lucide.createIcons();
      renderTable();
    });
  });
});

async function checkServerConfig() {
  try {
    const res = await fetch('/api/config');
    const data = await res.json();
    if (data.hasApiKey) {
      backendHasKey = true;
      const badge = document.getElementById('server-key-badge');
      if (badge) badge.classList.remove('hidden');
      apiKeyInput.removeAttribute('required');
      apiKeyInput.placeholder = 'Configurada no servidor (opcional)';
    }
  } catch (err) {
    console.error('Erro ao verificar API Key no servidor:', err);
  }
}

function showToast(message, icon = 'info') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<i data-lucide="${icon}"></i> <span>${message}</span>`;
  document.body.appendChild(toast);
  lucide.createIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function addLog(message, type = 'info') {
  const terminalCard = document.getElementById('terminal-card');
  const terminalBody = document.getElementById('terminal-body');
  if (!terminalCard || !terminalBody) return;

  terminalCard.classList.remove('hidden');

  const now = new Date();
  const timeStr = now.toTimeString().split(' ')[0];

  const logLine = document.createElement('div');
  logLine.className = `log-line ${type}`;
  logLine.innerHTML = `<span class="log-time">[${timeStr}]</span>${message}`;

  terminalBody.appendChild(logLine);
  terminalBody.scrollTop = terminalBody.scrollHeight;
}

async function handleSearchSubmit(e) {
  e.preventDefault();

  if (state.isProcessing) return;

  state.apiKey = apiKeyInput.value.trim();
  state.query = queryInput.value.trim();
  state.location = locationInput.value.trim();

  if (!state.apiKey && !backendHasKey) {
    showToast('Por favor, insira uma Chave de API válida.', 'alert-triangle');
    return;
  }

  if (state.apiKey) {
    localStorage.setItem('maps_api_key', state.apiKey);
  }

  state.places = [];
  state.processedCount = 0;
  state.isProcessing = true;
  updateStats();

  startBtn.disabled = true;
  startBtn.innerHTML = `<i data-lucide="loader" class="animate-spin"></i> Buscando...`;
  lucide.createIcons();

  progressCard.classList.remove('hidden');
  updateProgress(0, 'Buscando empresas no Google Maps...');

  const terminalBody = document.getElementById('terminal-body');
  if (terminalBody) terminalBody.innerHTML = '';
  addLog(`Iniciando busca por "${state.query}" em "${state.location}"...`, 'info');

  renderTable();

  try {
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: state.query,
        location: state.location,
        apiKey: state.apiKey
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Erro desconhecido na busca de lugares.');
    }

    const placesFound = (data.results || []).filter(p => p.website);
    
    if (placesFound.length === 0) {
      addLog(`Busca concluída. Nenhuma empresa com website foi encontrada nos resultados.`, 'warn');
      showToast('Nenhuma empresa com website foi encontrada.', 'search-slash');
      progressCard.classList.add('hidden');
      resetSubmitButton();
      state.isProcessing = false;
      renderTable();
      return;
    }

    state.places = placesFound.map(p => ({
      ...p,
      emails: [],
      socials: { instagram: null, facebook: null, linkedin: null, whatsapp: null },
      status: 'searching',
      scrapeError: null
    }));

    addLog(`Busca concluída. Encontradas ${placesFound.length} empresas com website. Iniciando varredura paralela...`, 'success');
    updateStats();
    renderTable();
    showToast(`${placesFound.length} empresas com website encontradas. Extraindo e-mails...`, 'check-circle');

    await processPlacesInQueue();

  } catch (error) {
    console.error(error);
    addLog(`Erro durante a busca: ${error.message}`, 'error');
    showToast(error.message, 'x-circle');
    progressCard.classList.add('hidden');
    resetSubmitButton();
    state.isProcessing = false;
  }
}

async function processPlacesInQueue() {
  const queue = [...state.places];
  const total = queue.length;
  const CONCURRENCY_LIMIT = 3;
  let activeWorkers = 0;
  
  return new Promise((resolve) => {
    async function next() {
      if (queue.length === 0 && activeWorkers === 0) {
        state.isProcessing = false;
        resetSubmitButton();
        progressCard.classList.add('hidden');
        addLog(`Varredura concluída. Processadas ${state.processedCount} empresas.`, 'success');
        showToast('Busca e extração concluídas!', 'award');
        exportCsvBtn.disabled = false;
        exportJsonBtn.disabled = false;
        resolve();
        return;
      }

      while (queue.length > 0 && activeWorkers < CONCURRENCY_LIMIT) {
        const placeToProcess = queue.shift();
        activeWorkers++;

        updateProgress(
          Math.round((state.processedCount / total) * 100),
          `Buscando e-mails em: ${placeToProcess.website}`,
          `Processando ${state.processedCount + 1} de ${total}...`
        );

        processPlace(placeToProcess).then(() => {
          activeWorkers--;
          state.processedCount++;
          updateProgress(
            Math.round((state.processedCount / total) * 100),
            `Finalizado: ${placeToProcess.name}`,
            `Processando ${state.processedCount} de ${total}...`
          );
          next();
        });
      }
    }

    next();
  });
}

async function processPlace(place) {
  addLog(`Scraping em ${place.name} (${place.website})...`, 'info');
  try {
    const response = await fetch('/api/scrape-emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        website: place.website
      })
    });

    const data = await response.json();

    if (response.ok && data.success) {
      const idx = state.places.findIndex(p => p.place_id === place.place_id);
      if (idx !== -1) {
        state.places[idx].emails = data.emails || [];
        state.places[idx].socials = data.socials || { instagram: null, facebook: null, linkedin: null, whatsapp: null };
        
        if (data.error) {
          state.places[idx].status = 'error';
          state.places[idx].scrapeError = data.error;
          addLog(`Aviso em ${place.name}: ${data.error}`, 'warn');
        } else {
          state.places[idx].status = data.emails.length > 0 ? 'completed' : 'no-emails';
          
          let logMsg = `Finalizado ${place.name}. `;
          if (data.emails.length > 0) {
            logMsg += `E-mails: [${data.emails.join(', ')}]. `;
          } else {
            logMsg += `Nenhum e-mail. `;
          }

          const foundSocials = Object.entries(state.places[idx].socials).filter(([_, v]) => v).map(([k, _]) => k);
          if (foundSocials.length > 0) {
            logMsg += `Sociais: [${foundSocials.join(', ')}].`;
          }
          addLog(logMsg, data.emails.length > 0 ? 'success' : 'info');
        }
      }
    } else {
      throw new Error(data.error || 'Erro ao extrair e-mails');
    }
  } catch (error) {
    console.error(error);
    const idx = state.places.findIndex(p => p.place_id === place.place_id);
    if (idx !== -1) {
      state.places[idx].status = 'error';
      state.places[idx].scrapeError = error.message;
      addLog(`Erro em ${place.name}: ${error.message}`, 'error');
    }
  }

  updateStats();
  renderTable();
}

function resetSubmitButton() {
  startBtn.disabled = false;
  startBtn.innerHTML = `<i data-lucide="play-circle"></i> Iniciar Busca`;
  lucide.createIcons();
}

function updateProgress(percentage, statusText, detailsText = '') {
  progressPercentage.textContent = `${percentage}%`;
  progressBarFill.style.width = `${percentage}%`;
  progressStatusText.textContent = statusText;
  progressDetailsText.textContent = detailsText;
}

function updateStats() {
  statTotal.textContent = state.places.length;
  statWebsites.textContent = state.places.filter(p => p.website).length;
  statEmails.textContent = state.places.filter(p => p.emails && p.emails.length > 0).length;
}

function renderTable() {
  resultsBody.innerHTML = '';

  const filteredPlaces = state.places.filter(place => {
    if (state.currentFilter === 'emails') {
      return place.emails && place.emails.length > 0;
    }
    if (state.currentFilter === 'websites') {
      return place.website;
    }
    return true;
  });

  if (state.sortKey) {
    filteredPlaces.sort((a, b) => {
      let valA = a[state.sortKey];
      let valB = b[state.sortKey];
      
      if (state.sortKey === 'rating') {
        const numA = valA === 'N/A' ? -1 : parseFloat(valA);
        const numB = valB === 'N/A' ? -1 : parseFloat(valB);
        return state.sortOrder === 'asc' ? numA - numB : numB - numA;
      }
      
      valA = String(valA).toLowerCase();
      valB = String(valB).toLowerCase();
      if (valA < valB) return state.sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return state.sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }

  if (filteredPlaces.length === 0) {
    let emptyMsg = 'Nenhum dado carregado. Preencha as configurações e clique em "Iniciar Busca".';
    if (state.places.length > 0) {
      emptyMsg = 'Nenhuma empresa corresponde aos filtros ativos.';
    }
    
    resultsBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="7">
          <div class="empty-state">
            <i data-lucide="database"></i>
            <p>${emptyMsg}</p>
          </div>
        </td>
      </tr>
    `;
    lucide.createIcons();
    return;
  }

  filteredPlaces.forEach(place => {
    const tr = document.createElement('tr');
    
    const nameCell = document.createElement('td');
    nameCell.className = 'company-name-cell';
    nameCell.innerHTML = `
      <div>${place.name}</div>
      <div class="company-type-list">
        ${place.types.slice(0, 2).map(t => `<span class="type-tag">${t}</span>`).join('')}
      </div>
    `;
    tr.appendChild(nameCell);

    const phoneCell = document.createElement('td');
    if (place.status === 'searching') {
      phoneCell.innerHTML = `<span class="status-badge searching">Buscando...</span>`;
    } else {
      phoneCell.innerHTML = place.phone !== 'N/A' 
        ? `<a href="tel:${place.phone.replace(/[^0-9+]/g, '')}" class="phone-link"><i data-lucide="phone"></i> ${place.phone}</a>`
        : `<span class="text-muted">N/A</span>`;
    }
    tr.appendChild(phoneCell);

    const websiteCell = document.createElement('td');
    if (place.status === 'searching') {
      websiteCell.innerHTML = `<span class="status-badge searching">Buscando...</span>`;
    } else if (place.website) {
      const cleanUrl = place.website.replace(/^https?:\/\/(www\.)?/i, '');
      const displayUrl = cleanUrl.length > 25 ? cleanUrl.substring(0, 22) + '...' : cleanUrl;
      websiteCell.innerHTML = `<a href="${place.website}" target="_blank" class="website-link"><i data-lucide="external-link"></i> ${displayUrl}</a>`;
    } else {
      websiteCell.innerHTML = `<span class="status-badge no-website">Sem Site</span>`;
    }
    tr.appendChild(websiteCell);

    const emailsCell = document.createElement('td');
    if (place.status === 'searching') {
      emailsCell.innerHTML = `<span class="status-badge searching">Buscando...</span>`;
    } else if (place.status === 'error') {
      emailsCell.innerHTML = `<span class="status-badge error-badge" title="${place.scrapeError || ''}">Erro no Rastreamento</span>`;
    } else if (place.emails && place.emails.length > 0) {
      const emailListHtml = place.emails.map(email => `
        <div class="email-badge">
          <span>${email}</span>
          <button class="copy-email-btn" data-email="${email}" title="Copiar e-mail">
            <i data-lucide="copy"></i>
          </button>
        </div>
      `).join('');
      emailsCell.innerHTML = `<div class="email-container">${emailListHtml}</div>`;
    } else if (place.website) {
      emailsCell.innerHTML = `<span class="status-badge no-emails">Nenhum</span>`;
    } else {
      emailsCell.innerHTML = `<span class="text-muted">-</span>`;
    }
    tr.appendChild(emailsCell);

    const socialsCell = document.createElement('td');
    if (place.status === 'searching') {
      socialsCell.innerHTML = `<span class="status-badge searching">Buscando...</span>`;
    } else if (place.socials) {
      const linksHtml = [];
      if (place.socials.instagram) {
        linksHtml.push(`<a href="${place.socials.instagram}" target="_blank" class="social-btn instagram" title="Instagram"><i data-lucide="instagram"></i></a>`);
      }
      if (place.socials.facebook) {
        linksHtml.push(`<a href="${place.socials.facebook}" target="_blank" class="social-btn facebook" title="Facebook"><i data-lucide="facebook"></i></a>`);
      }
      if (place.socials.linkedin) {
        linksHtml.push(`<a href="${place.socials.linkedin}" target="_blank" class="social-btn linkedin" title="LinkedIn"><i data-lucide="linkedin"></i></a>`);
      }
      if (place.socials.whatsapp) {
        linksHtml.push(`<a href="${place.socials.whatsapp}" target="_blank" class="social-btn whatsapp" title="Falar no WhatsApp"><i data-lucide="message-square"></i></a>`);
      }

      if (linksHtml.length > 0) {
        socialsCell.innerHTML = `<div class="social-links-container">${linksHtml.join('')}</div>`;
      } else {
        socialsCell.innerHTML = `<span class="text-muted">-</span>`;
      }
    } else {
      socialsCell.innerHTML = `<span class="text-muted">-</span>`;
    }
    tr.appendChild(socialsCell);

    const ratingCell = document.createElement('td');
    ratingCell.innerHTML = `
      <div style="display: flex; align-items: center; gap: 0.25rem;">
        <i data-lucide="star" style="width: 14px; height: 14px; fill: ${place.rating !== 'N/A' ? '#f59e0b' : 'none'}; color: ${place.rating !== 'N/A' ? '#f59e0b' : 'var(--text-muted)'}"></i>
        <span>${place.rating}</span>
      </div>
    `;
    tr.appendChild(ratingCell);

    const actionsCell = document.createElement('td');
    actionsCell.className = 'actions-cell';
    
    if (place.emails && place.emails.length > 0) {
      const mailtoLink = `mailto:${place.emails[0]}?subject=Candidatura - Oportunidade de Trabalho&body=Olá,%0D%0A%0D%0AGostaria de enviar meu currículo para avaliação de oportunidades na área de tecnologia.`;
      actionsCell.innerHTML += `
        <a href="${mailtoLink}" class="action-icon-btn primary-action" title="Enviar e-mail para ${place.emails[0]}">
          <i data-lucide="mail"></i>
        </a>
      `;
    }

    actionsCell.innerHTML += `
      <a href="${place.maps_url}" target="_blank" class="action-icon-btn" title="Ver no Google Maps">
        <i data-lucide="map"></i>
      </a>
    `;
    
    tr.appendChild(actionsCell);
    resultsBody.appendChild(tr);
  });

  lucide.createIcons();

  document.querySelectorAll('.copy-email-btn').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const email = btn.getAttribute('data-email');
      navigator.clipboard.writeText(email)
        .then(() => showToast(`E-mail copiado: ${email}`, 'check'))
        .catch(() => showToast('Falha ao copiar e-mail.', 'alert-triangle'));
    };
  });
}

function exportToCSV() {
  if (state.places.length === 0) return;

  const headers = ['Nome', 'Telefone', 'Website', 'E-mails', 'Instagram', 'Facebook', 'LinkedIn', 'WhatsApp', 'Nota', 'Endereço', 'Google Maps'];
  const rows = state.places.map(p => [
    p.name.replace(/"/g, '""'),
    (p.phone || 'N/A').replace(/"/g, '""'),
    (p.website || 'N/A').replace(/"/g, '""'),
    (p.emails ? p.emails.join('; ') : '').replace(/"/g, '""'),
    (p.socials?.instagram || '').replace(/"/g, '""'),
    (p.socials?.facebook || '').replace(/"/g, '""'),
    (p.socials?.linkedin || '').replace(/"/g, '""'),
    (p.socials?.whatsapp || '').replace(/"/g, '""'),
    p.rating,
    p.formatted_address.replace(/"/g, '""'),
    p.maps_url
  ]);

  const csvContent = "\ufeff" + [
    headers.join(','),
    ...rows.map(r => r.map(val => `"${val}"`).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `leads_ti_${state.location.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('Planilha CSV exportada com sucesso!', 'download');
}

function exportToJSON() {
  if (state.places.length === 0) return;

  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state.places, null, 2));
  const link = document.createElement('a');
  link.setAttribute('href', dataStr);
  link.setAttribute('download', `leads_ti_${state.location.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}.json`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('Arquivo JSON exportado com sucesso!', 'file-code');
}
