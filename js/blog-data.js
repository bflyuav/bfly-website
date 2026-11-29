/* =============================================
   BFL'Y — blog-data.js
   Tek kaynak haber/blog verisi: window.BFLY_NEWS.
   blog.js (liste), main.js (anasayfa slider) ve
   blog/post/ (detay sayfası) bu diziyi kullanır.

   Bütün yazılar panelden gelir (bflyuav.com/yonetim/ → Blog).
   Eskiden koddaki 4 yazı (1–4) 2026-11'de panele taşındı
   (portal SQL 024); kapakları hâlâ /assets/images/blog/ içinde.
   Yeni yazı için bu dosyaya dokunma, panelden yaz.
   ============================================= */
window.BFLY_NEWS = [];

/* ===== Panelden yazılan yazılar =====
   bflyuav.com/yonetim/ "Blog" sekmesinde yazılanlar portalın Supabase'inde
   (site_posts; herkese açık sadece yayındakiler; eski yazılar 1–4,
   panelden yeni yazılanlar 1001'den). Yeniden eskiye sıralanır. Son liste
   localStorage'da durur (ikinci ziyaretten itibaren sayfa hemen dolar;
   ilk ziyarette liste gelene kadar BFLY_NEWS_PENDING = true); yenisi gelince
   'bfly:news' olayı tetiklenir, sayfalar yeniden çizer.
   ?onizleme ile açılırsa paneldeki kaydedilmemiş hali (localStorage
   'bfly_onizleme') da listeye girer: sadece o tarayıcıda görünür.
   Panelden gelen yazılar düz metindir: BFLY_BLOG.esc ile basılır,
   gövdesi BFLY_BLOG.format ile paragraflara bölünür. */
(function () {
  var BASE = 'https://bzkgwrualpstpqmmqcug.supabase.co';
  var KEY = 'sb_publishable_qKVIZbIBB3ms2NGX5uCGjA_y1D3vy2U';   // herkese açık anahtar (gizli değil)
  var CACHE = 'bfly_blog';
  var CATS = {
    duyuru:   ['Duyuru', 'Announcement'],
    etkinlik: ['Etkinlik', 'Event'],
    yarisma:  ['Yarışma', 'Competition'],
    teknik:   ['Teknik', 'Technical'],
  };
  var preview = /[?&]onizleme\b/.test(location.search);

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Boş satır = yeni paragraf, tek satır sonu = <br>, **kalın**, https:// bağlantıları tıklanır
  function bold(html) {
    return html.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  }
  function inline(raw) {
    var re = /https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)]/g, out = '', last = 0, m;
    while ((m = re.exec(raw))) {
      out += bold(esc(raw.slice(last, m.index)))
        + '<a href="' + esc(m[0]) + '" target="_blank" rel="noopener">' + esc(m[0]) + '</a>';
      last = m.index + m[0].length;
    }
    return (out + bold(esc(raw.slice(last)))).replace(/\n/g, '<br>');
  }
  function format(text) {
    return String(text || '').replace(/\r/g, '').split(/\n[ \t]*\n/).map(function (p) { return p.trim(); })
      .filter(Boolean).map(function (p) { return '<p>' + inline(p) + '</p>'; }).join('');
  }

  function summary(text) {
    var t = String(text || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    return t.length > 220 ? t.slice(0, 220).replace(/\s+\S*$/, '') + '…' : t;
  }

  function day(iso, locale) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return '';
    return new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  }

  // 'blog/…' = Supabase'deki "site" klasörü; '/assets/…' = sitenin kendi dosyası (eski yazıların kapakları)
  var file = function (path) { return path.charAt(0) === '/' ? path : BASE + '/storage/v1/object/public/site/' + path; };

  function item(r, draft) {
    var c = CATS[r.category] || CATS.duyuru;
    var titleEn = r.title_en || r.title_tr;
    return {
      id: r.id,
      fromPanel: true,
      draft: Boolean(draft),
      date_tr: day(r.post_date, 'tr-TR'), date_en: day(r.post_date, 'en-US'),
      category_tr: c[0], category_en: c[1],
      featured: Boolean(r.featured),
      title_tr: r.title_tr, title_en: titleEn,
      excerpt_tr: r.excerpt_tr || summary(r.content_tr),
      excerpt_en: r.excerpt_en || summary(r.content_en) || r.excerpt_tr || summary(r.content_tr),
      content_tr: r.content_tr, content_en: r.content_en || r.content_tr,
      image: r.cover ? file(r.cover) : '',
      images: (r.images || []).map(file),
      link: '/blog/post/?id=' + r.id + (draft ? '&onizleme=1' : ''),
    };
  }

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }

  function apply(rows) {
    var list = (rows || []).map(function (r) { return item(r, false); });
    var draft = preview && read('bfly_onizleme');
    if (draft && draft.title_tr) {
      draft.id = draft.id || 0;
      list = list.filter(function (n) { return n.id !== draft.id; });
      list.unshift(item(draft, true));
    }
    window.BFLY_NEWS = list;
  }

  window.BFLY_BLOG = { esc: esc, format: format };
  var cached = read(CACHE);
  apply(Array.isArray(cached) ? cached : []);
  window.BFLY_NEWS_PENDING = true;

  var cols = 'id,post_date,category,title_tr,title_en,excerpt_tr,excerpt_en,content_tr,content_en,cover,images,featured';
  fetch(BASE + '/rest/v1/site_posts?select=' + cols + '&order=post_date.desc,id.desc', { headers: { apikey: KEY } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; })
    .then(function (rows) {
      window.BFLY_NEWS_PENDING = false;
      var changed = Array.isArray(rows) && JSON.stringify(rows) !== JSON.stringify(cached);
      if (changed) {
        try { localStorage.setItem(CACHE, JSON.stringify(rows)); } catch (e) { /* gizli sekme */ }
        apply(rows);
      }
      var fire = function () {
        document.dispatchEvent(new CustomEvent('bfly:news', { detail: { changed: changed } }));
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(fire, 0); });
      else fire();
    });
})();
