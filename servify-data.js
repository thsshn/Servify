/* Servify shared data: ONE list of categories and locations for every page.
   `code` is what is stored in listings.category (don't rename codes: the DB,
   /services/ pages and old links use them). Change labels/emoji freely. */
(function () {
  const CATEGORIES = [
    { code: 'Catering', label: 'Catering', bm: 'Katering', emoji: '🍽️', bg: '#fff4f0', slug: 'catering',
      kw: ['catering', 'caterer', 'food', 'buffet', 'katering', 'makanan', 'makan', 'nasi', 'kenduri', 'jamuan', 'bufet'] },
    { code: 'Events', label: 'Event Management', bm: 'Pengurusan Acara', emoji: '🎉', bg: '#f5f0ff', slug: 'event-management',
      kw: ['event', 'events', 'party', 'birthday', 'decoration', 'decor', 'acara', 'majlis', 'parti', 'hari jadi', 'hiasan', 'dekorasi'] },
    { code: 'Cleaning', label: 'Cleaning', bm: 'Pembersihan', emoji: '🧹', bg: '#f0f4ff', slug: 'cleaning',
      kw: ['cleaning', 'cleaner', 'clean', 'housekeeping', 'maid', 'cuci', 'mencuci', 'bersih', 'pembersihan', 'cuci rumah', 'tukang cuci', 'basuh'] },
    { code: 'Photography', label: 'Photography', bm: 'Fotografi', emoji: '📸', bg: '#fff9e6', slug: 'photography',
      kw: ['photography', 'photographer', 'photo', 'videography', 'video', 'fotografi', 'jurugambar', 'gambar', 'foto', 'videografi'] },
    { code: 'Moving', label: 'Moving & Delivery', bm: 'Pindah & Penghantaran', emoji: '📦', bg: '#f0fff8', slug: 'moving-delivery',
      kw: ['moving', 'mover', 'movers', 'delivery', 'lorry', 'truck', 'relocation', 'pindah', 'pindah rumah', 'lori', 'angkut', 'penghantaran', 'hantar barang'] },
    { code: 'Repair', label: 'Home Repair', bm: 'Baik Pulih Rumah', emoji: '🔧', bg: '#fff8f0', slug: 'home-repair',
      kw: ['repair', 'handyman', 'plumber', 'plumbing', 'electrician', 'wiring', 'renovation', 'leak', 'paip', 'bocor', 'tukang', 'baiki', 'baik pulih', 'pendawaian', 'elektrik', 'renovasi', 'ubah suai'] },
    { code: 'Tutoring', label: 'Tutoring', bm: 'Tuisyen', emoji: '📚', bg: '#f0f8ff', slug: 'tutoring',
      kw: ['tutoring', 'tutor', 'tuition', 'teacher', 'lesson', 'class', 'spm', 'tuisyen', 'cikgu', 'guru', 'kelas', 'mengaji', 'belajar'] },
    { code: 'Beauty', label: 'Beauty & Wellness', bm: 'Kecantikan', emoji: '💄', bg: '#fff0f8', slug: 'beauty-wellness',
      kw: ['beauty', 'makeup', 'salon', 'hair', 'nails', 'facial', 'kecantikan', 'mekap', 'solek', 'rambut', 'kuku', 'andaman'] },
    { code: 'IT', label: 'IT & Tech', bm: 'IT & Teknologi', emoji: '💻', bg: '#f0f4ff', slug: 'it-tech',
      kw: ['computer', 'laptop', 'website', 'software', 'tech', 'technology', 'it support', 'phone repair', 'komputer', 'teknologi', 'laman web', 'baiki laptop'] },
    { code: 'Fitness', label: 'Fitness & Sports', bm: 'Kecergasan & Sukan', emoji: '🏋️', bg: '#f0fff4', slug: 'fitness-sports',
      kw: ['fitness', 'gym', 'sports', 'yoga', 'swimming', 'coach', 'kecergasan', 'sukan', 'senaman', 'renang', 'jurulatih'] },
    { code: 'Music', label: 'Music & Performing', bm: 'Muzik & Persembahan', emoji: '🎵', bg: '#fdf4ff', slug: 'music-performing',
      kw: ['music', 'band', 'singer', 'dj', 'piano', 'guitar', 'muzik', 'penyanyi', 'kugiran', 'persembahan', 'kompang'] },
    { code: 'Pets', label: 'Pet Care', bm: 'Penjagaan Haiwan', emoji: '🐾', bg: '#fff8f0', slug: 'pet-care',
      kw: ['pet', 'pets', 'dog', 'cat', 'grooming', 'pet sitting', 'haiwan', 'kucing', 'anjing', 'haiwan peliharaan', 'dandan'] },
    { code: 'Bridal', label: 'Bridal & Wedding', bm: 'Pengantin & Perkahwinan', emoji: '👰', bg: '#fff0f8', slug: 'bridal-wedding',
      kw: ['bridal', 'wedding', 'bride', 'groom', 'pelamin', 'kahwin', 'perkahwinan', 'pengantin', 'nikah', 'butik pengantin', 'mak andam'] },
    { code: 'PersonalTrainer', label: 'Personal Training', bm: 'Jurulatih Peribadi', emoji: '🏃', bg: '#f0fff4', slug: 'personal-training',
      kw: ['personal trainer', 'personal training', 'pt', 'trainer', 'weight loss', 'jurulatih peribadi', 'turun berat'] },
    { code: 'Massage', label: 'Massage & Spa', bm: 'Urut & Spa', emoji: '💆', bg: '#f5f0ff', slug: 'massage-spa',
      kw: ['massage', 'spa', 'reflexology', 'urut', 'urutan', 'refleksologi', 'bekam', 'urut tradisional'] },
    { code: 'Laundry', label: 'Laundry & Ironing', bm: 'Dobi & Seterika', emoji: '👕', bg: '#f0f8ff', slug: 'laundry-ironing',
      kw: ['laundry', 'ironing', 'dry cleaning', 'wash', 'dobi', 'seterika', 'gosok baju', 'basuh baju', 'cucian'] },
    { code: 'Landscaping', label: 'Landscaping & Gardening', bm: 'Landskap & Taman', emoji: '🌿', bg: '#f0fff0', slug: 'landscaping',
      kw: ['landscaping', 'gardening', 'garden', 'gardener', 'grass', 'lawn', 'landskap', 'taman', 'kebun', 'potong rumput', 'rumput', 'tukang kebun'] },
    { code: 'Childcare', label: 'Childcare & Babysitting', bm: 'Jagaan Kanak-kanak', emoji: '👶', bg: '#fff9e6', slug: 'childcare',
      kw: ['childcare', 'babysitting', 'babysitter', 'nanny', 'daycare', 'pengasuh', 'jaga anak', 'taska', 'kanak-kanak', 'bayi'] },
    { code: 'Elderly', label: 'Elderly Care', bm: 'Jagaan Warga Emas', emoji: '🧓', bg: '#fff4e6', slug: 'elderly-care',
      kw: ['elderly', 'elderly care', 'caregiver', 'nursing', 'warga emas', 'jaga orang tua', 'orang tua', 'penjaga', 'jururawat'] },
    { code: 'Pest', label: 'Pest Control', bm: 'Kawalan Perosak', emoji: '🪲', bg: '#f5fff0', slug: 'pest-control',
      kw: ['pest', 'pest control', 'termite', 'cockroach', 'rat', 'fogging', 'perosak', 'kawalan perosak', 'anai-anai', 'lipas', 'tikus', 'semut', 'nyamuk'] },
    { code: 'AirCon', label: 'Aircond Services', bm: 'Servis Aircond', emoji: '❄️', bg: '#f0f8ff', slug: 'aircond-services',
      kw: ['aircond', 'air cond', 'aircon', 'air conditioner', 'ac', 'aircond service', 'penghawa dingin', 'servis aircond', 'cuci aircond', 'pasang aircond'] },
    { code: 'Printing', label: 'Printing & Design', bm: 'Cetakan & Reka Bentuk', emoji: '🖨️', bg: '#fff0f0', slug: 'printing-design',
      kw: ['printing', 'print', 'design', 'banner', 'logo', 'cetak', 'cetakan', 'reka bentuk', 'kad kahwin', 'bunting'] },
    { code: 'Tailor', label: 'Tailoring & Alterations', bm: 'Jahitan & Ubah Suai', emoji: '🪡', bg: '#fdf4ff', slug: 'tailoring',
      kw: ['tailor', 'tailoring', 'alteration', 'sewing', 'jahit', 'jahitan', 'tukang jahit', 'baju kurung', 'baju melayu', 'potong kain'] },
    { code: 'Driver', label: 'Driver & Transport', bm: 'Pemandu & Pengangkutan', emoji: '🚗', bg: '#f0f4ff', slug: 'driver-transport',
      kw: ['driver', 'transport', 'chauffeur', 'airport transfer', 'van', 'pemandu', 'pengangkutan', 'sewa van', 'hantar ke airport', 'teksi'] },
  ];

  // One location list (also feeds "Near me"). Order = how dropdowns show it.
  const LOCATIONS = [
    ['Kuala Lumpur', 3.139, 101.687], ['Petaling Jaya', 3.107, 101.607], ['Subang Jaya', 3.050, 101.585],
    ['Shah Alam', 3.073, 101.518], ['Klang', 3.044, 101.445], ['Cyberjaya', 2.922, 101.651], ['Putrajaya', 2.926, 101.696],
    ['Selangor', 3.073, 101.518], ['Penang', 5.414, 100.329], ['Johor Bahru', 1.492, 103.741], ['Ipoh', 4.597, 101.090],
    ['Taiping', 4.851, 100.741], ['Melaka', 2.189, 102.250], ['Seremban', 2.726, 101.938], ['Kuantan', 3.817, 103.326],
    ['Kota Bharu', 6.125, 102.238], ['Kuala Terengganu', 5.330, 103.137], ['Alor Setar', 6.121, 100.367],
    ['Kota Kinabalu', 5.980, 116.074], ['Sandakan', 5.840, 118.117], ['Kuching', 1.553, 110.359], ['Miri', 4.399, 113.991],
    ['Sibu', 2.287, 111.830],
  ];
  // Extra names people type that map to a city's coordinates.
  const LOCATION_ALIASES = { 'george town': 'Penang', 'georgetown': 'Penang', 'butterworth': 'Penang', 'pulau pinang': 'Penang',
    'johor': 'Johor Bahru', 'jb': 'Johor Bahru', 'perak': 'Ipoh', 'kl': 'Kuala Lumpur', 'pj': 'Petaling Jaya', 'melacca': 'Melaka', 'malacca': 'Melaka' };

  const byCode = {}; CATEGORIES.forEach((c) => { byCode[c.code] = c; });
  const CITY_COORDS = {};
  LOCATIONS.forEach(([n, la, lo]) => { CITY_COORDS[n.toLowerCase()] = [la, lo]; });
  Object.keys(LOCATION_ALIASES).forEach((a) => { CITY_COORDS[a] = CITY_COORDS[LOCATION_ALIASES[a].toLowerCase()]; });

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9&\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Categories a search phrase points to (EN or BM): "cuci", "pindah rumah", "aircond"...
  function categoriesForQuery(q) {
    q = norm(q); const out = new Set(); if (!q) return out;
    CATEGORIES.forEach((c) => {
      const words = c.kw.concat([c.code, c.label, c.bm].map(norm));
      for (const k of words) {
        const kn = norm(k); if (!kn) continue;
        // whole keyword appears in the query as words ("cuci rumah" contains "cuci")
        if (new RegExp('(^| )' + reEsc(kn) + '( |$)').test(q)) { out.add(c.code); break; }
        // still typing: "cuc" -> "cuci", "pengha" -> "penghawa dingin"
        if (q.length >= 4 && kn.startsWith(q)) { out.add(c.code); break; }
      }
    });
    return out;
  }

  // Does a listing match a search? Checks title, description, category (code + EN + BM label) and provider name,
  // plus the BM/EN keyword map.
  function searchMatch(s, q, catsForQ) {
    q = norm(q); if (!q) return true;
    const c = byCode[s.category];
    const hay = norm([s.title, s.description, s.category, s.provider_name, c && c.label, c && c.bm].join(' '));
    if (hay.includes(q)) return true;
    const cats = catsForQ || categoriesForQuery(q);
    if (cats.has(s.category)) return true;
    // every word somewhere in the listing (order doesn't matter)
    const toks = q.split(' ').filter((t) => t.length > 1);
    return toks.length > 1 && toks.every((t) => hay.includes(t) || categoriesForQuery(t).has(s.category));
  }

  function categoryOptionsHtml(placeholder, selected) {
    return (placeholder != null ? `<option value="">${esc(placeholder)}</option>` : '') +
      CATEGORIES.map((c) => `<option value="${esc(c.code)}"${c.code === selected ? ' selected' : ''}>${esc(c.label)}</option>`).join('');
  }
  function locationOptionsHtml(placeholder, selected, prefix) {
    let h = placeholder != null ? `<option value="">${esc(placeholder)}</option>` : '';
    const names = LOCATIONS.map((l) => l[0]);
    if (selected && !names.includes(selected)) names.push(selected); // keep an old saved value selectable
    return h + names.map((n) => `<option value="${esc(n)}"${n === selected ? ' selected' : ''}>${esc((prefix || '') + n)}</option>`).join('');
  }
  // Fill an existing <select>, keeping its current value.
  function fillSelect(el, kind, placeholder, prefix) {
    if (typeof el === 'string') el = document.getElementById(el);
    if (!el) return;
    const cur = el.value;
    el.innerHTML = kind === 'category' ? categoryOptionsHtml(placeholder, cur) : locationOptionsHtml(placeholder, cur, prefix);
  }

  window.SERVIFY_DATA = {
    CATEGORIES, LOCATIONS: LOCATIONS.map((l) => l[0]), CITY_COORDS,
    category: (code) => byCode[code] || null,
    catLabel: (code) => (byCode[code] ? byCode[code].label : (code || '')),
    catEmoji: (code) => (byCode[code] ? byCode[code].emoji : '⭐'),
    catBg: (code) => (byCode[code] ? byCode[code].bg : '#f5f5f5'),
    categoriesForQuery, searchMatch, categoryOptionsHtml, locationOptionsHtml, fillSelect,
  };
})();
