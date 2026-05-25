const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const path = require('path');
const dotenv = require('dotenv');
const https = require('https');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

async function scrapeDataFromUrl(url, depth = 0, visited = new Set(), results = { emails: new Set(), socials: { instagram: null, facebook: null, linkedin: null, whatsapp: null }, error: null }) {
  if (!url || visited.has(url) || depth > 1) {
    return results;
  }
  
  visited.add(url);
  const internalLinks = new Set();
  
  try {
    const response = await axios.get(url, {
      timeout: 8000,
      httpsAgent: httpsAgent,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,pt-BR;q=0.8,pt;q=0.7'
      },
      validateStatus: (status) => status >= 200 && status < 300
    });
    
    const html = response.data;
    if (typeof html !== 'string') return results;

    const $ = cheerio.load(html);
    
    $('a[href^="mailto:"]').each((_, el) => {
      let email = $(el).attr('href').replace(/^mailto:/i, '').trim();
      email = email.split('?')[0];
      if (validateEmail(email)) {
        results.emails.add(email.toLowerCase());
      }
    });

    const textContent = $('body').text() || html;
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}/g;
    const regexMatches = textContent.match(emailRegex) || [];
    
    regexMatches.forEach(email => {
      const ignoredExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.pdf', '.css', '.js'];
      const hasIgnoredExt = ignoredExtensions.some(ext => email.toLowerCase().endsWith(ext));
      if (!hasIgnoredExt && validateEmail(email)) {
        results.emails.add(email.toLowerCase());
      }
    });

    $('a[href]').each((_, el) => {
      const href = ($(el).attr('href') || '').trim();
      if (!href) return;

      if (/instagram\.com\/[a-zA-Z0-9_.]+/i.test(href) && !results.socials.instagram) {
        if (!/share|developer|terms|privacy/i.test(href)) {
          results.socials.instagram = href;
        }
      }

      if (/facebook\.com\/[a-zA-Z0-9_.]+/i.test(href) && !results.socials.facebook) {
        if (!/share|sharer|plugins|privacy|terms/i.test(href)) {
          results.socials.facebook = href;
        }
      }

      if (/linkedin\.com\/(company|in)\/[a-zA-Z0-9_-]+/i.test(href) && !results.socials.linkedin) {
        results.socials.linkedin = href;
      }

      if (!results.socials.whatsapp) {
        if (/wa\.me\/[0-9]+/i.test(href) || 
            /api\.whatsapp\.com\/send/i.test(href) || 
            /whatsapp\.com\/send/i.test(href)) {
          results.socials.whatsapp = href;
        } else if (href.startsWith('whatsapp://send')) {
          results.socials.whatsapp = href;
        } else if (href.startsWith('tel:') || href.startsWith('callto:')) {
          const phoneNum = href.replace(/^(tel|callto):/i, '').trim();
          if (phoneNum && phoneNum.length > 5) {
            results.socials.phoneLink = href;
          }
        }
      }
    });

    if (depth === 0) {
      const parsedUrl = new URL(url);
      const origin = parsedUrl.origin;

      $('a[href]').each((_, el) => {
        const href = ($(el).attr('href') || '').trim();
        const linkText = $(el).text().toLowerCase();
        
        const isContactLink = /contato|contact|sobre|about|quem|empresa|fale|ajuda|suporte/i.test(href) || 
                              /contato|contact|sobre|about|quem|empresa|fale/i.test(linkText);
        
        if (isContactLink) {
          try {
            const absoluteUrl = new URL(href, origin).toString();
            if (new URL(absoluteUrl).origin === origin) {
              internalLinks.add(absoluteUrl);
            }
          } catch (e) {
          }
        }
      });

      const linksToScrape = Array.from(internalLinks).slice(0, 3);
      for (const nextUrl of linksToScrape) {
        await scrapeDataFromUrl(nextUrl, depth + 1, visited, results);
      }
    }

  } catch (error) {
    if (depth === 0) {
      let errMsg = error.message;
      if (error.response) {
        errMsg = `Erro (${error.response.status} ${error.response.statusText || ''})`;
      } else if (error.code === 'ECONNABORTED') {
        errMsg = 'Erro (Timeout)';
      } else if (error.code === 'ENOTFOUND') {
        errMsg = 'Erro (Domínio não encontrado)';
      } else if (error.code) {
        errMsg = `Erro (${error.code})`;
      }
      results.error = errMsg;
    }
  }

  if (!results.socials.whatsapp && results.socials.phoneLink) {
    const cleanNum = results.socials.phoneLink.replace(/[^0-9]/g, '');
    if (cleanNum.length >= 10) {
      results.socials.whatsapp = `https://wa.me/${cleanNum}`;
    }
    delete results.socials.phoneLink;
  }

  return results;
}

function validateEmail(email) {
  const re = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
  if (!re.test(email)) return false;
  
  if (/^\d{5,}/.test(email) || /^\d{2,}-\d{2,}/.test(email)) return false;
  
  return !email.includes('example.com') && !email.startsWith('info@yourdomain');
}

function normalizeUrl(url) {
  if (!url) return '';
  let cleaned = url.trim();
  if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = 'http://' + cleaned;
  }
  return cleaned;
}

app.get('/api/config', (req, res) => {
  res.json({
    hasApiKey: !!process.env.GOOGLE_PLACES_API_KEY
  });
});

app.post('/api/search', async (req, res) => {
  const { query, location, apiKey } = req.body;
  const activeApiKey = apiKey || process.env.GOOGLE_PLACES_API_KEY;

  if (!query || !activeApiKey) {
    return res.status(400).json({ error: 'Query e API Key são obrigatórios.' });
  }

  const searchQuery = `${query} em ${location || 'São Luís, Maranhão'}`;

  try {
    const url = 'https://places.googleapis.com/v1/places:searchText';
    const response = await axios.post(url, 
      {
        textQuery: searchQuery
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': activeApiKey,
          'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.rating,places.types,places.websiteUri,places.nationalPhoneNumber,places.googleMapsUri'
        }
      }
    );

    const responseData = response.data;
    if (!responseData.places) {
      return res.json({ success: true, results: [] });
    }

    const places = responseData.places.map(place => ({
      place_id: place.id,
      name: place.displayName?.text || 'N/A',
      formatted_address: place.formattedAddress || 'N/A',
      rating: place.rating || 'N/A',
      types: place.types || [],
      website: place.websiteUri || null,
      phone: place.nationalPhoneNumber || 'N/A',
      maps_url: place.googleMapsUri || `https://www.google.com/maps/place/?q=place_id:${place.id}`
    }));

    res.json({ success: true, results: places });
  } catch (error) {
    console.error('Search API error:', error.response?.data || error.message);
    const errMsg = error.response?.data?.error?.message || error.message;
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/scrape-emails', async (req, res) => {
  const { website } = req.body;

  if (!website) {
    return res.status(400).json({ error: 'Website é obrigatório.' });
  }

  try {
    const normalized = normalizeUrl(website);
    const results = await scrapeDataFromUrl(normalized);
    res.json({
      success: true,
      emails: Array.from(results.emails),
      socials: results.socials,
      error: results.error
    });
  } catch (error) {
    console.error(`Scrape emails error for ${website}:`, error.message);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
