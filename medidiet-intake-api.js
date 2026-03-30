/**
 * Food search + nutrient parsing for MediDiet intake log.
 * - USDA FoodData Central: optional override via window.MEDDIET_FDC_API_KEY (e.g. supabase-config.js)
 * - Open Food Facts: search + product (no key; may be rate-limited / incomplete)
 *
 * Default FDC key is embedded for convenience — it is visible in the shipped bundle (any user can copy it).
 * Do not use a public repo without rotating keys; prefer env + build for production.
 */
(function (global) {
  'use strict';

  var FDC_BASE = 'https://api.nal.usda.gov/fdc/v1';
  /** Fallback when MEDIDIET_FDC_API_KEY is unset or empty. */
  var DEFAULT_FDC_API_KEY = '5l9ErWcfPhcPeMUIjVKLakG8WMi2Xz6k0PKtdMSF';

  function getFdcKey() {
    var fromWindow = String(
      typeof global.MEDIDIET_FDC_API_KEY !== 'undefined' && global.MEDDIET_FDC_API_KEY != null
        ? global.MEDDIET_FDC_API_KEY
        : ''
    ).trim();
    if (fromWindow) return fromWindow;
    return String(DEFAULT_FDC_API_KEY || '').trim();
  }

  function hasFdcKey() {
    return getFdcKey().length > 0;
  }

  async function fdcSearch(query, pageSize) {
    var key = getFdcKey();
    if (!key) return { foods: [], error: 'missing_key' };
    var url =
      FDC_BASE +
      '/foods/search?api_key=' +
      encodeURIComponent(key) +
      '&query=' +
      encodeURIComponent(query) +
      '&pageSize=' +
      (pageSize || 20) +
      '&pageNumber=1';
    var r = await fetch(url);
    if (!r.ok) {
      var t = await r.text();
      return { foods: [], error: t || String(r.status) };
    }
    var j = await r.json();
    return { foods: j.foods || [], error: null };
  }

  async function fdcFoodDetail(fdcId) {
    var key = getFdcKey();
    if (!key) throw new Error('FDC API key missing');
    var url = FDC_BASE + '/food/' + encodeURIComponent(fdcId) + '?api_key=' + encodeURIComponent(key) + '&format=full';
    var r = await fetch(url);
    if (!r.ok) throw new Error('FDC detail failed: ' + r.status);
    return r.json();
  }

  /** True if primary locale is English (or unknown with no obvious non-English script). */
  function offHitIsEnglishListing(h) {
    var enName = String(h.product_name_en || h.generic_name_en || '').trim();
    if (enName) return true;
    var lc = String(h.lc || h.lang || '').toLowerCase();
    if (lc === 'en' || lc.indexOf('en-') === 0) return true;
    if (!lc) {
      var n = String(h.product_name || h.generic_name || '');
      return !nameLooksNonEnglishScript(n);
    }
    return false;
  }

  function nameLooksNonEnglishScript(s) {
    var n = String(s || '');
    if (/[àáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ]/.test(n.toLowerCase())) return true;
    if (/[\u0400-\u04FF]/.test(n)) return true;
    if (/[\u3040-\u30ff\u3400-\u9fff]/.test(n)) return true;
    if (/[\u0600-\u06FF]/.test(n)) return true;
    return false;
  }

  function offLegacyProductIsEnglish(p) {
    var enName = String(p.product_name_en || p.generic_name_en || '').trim();
    if (enName) return true;
    var lc = String(p.lc || p.lang || '').toLowerCase();
    if (lc === 'en' || lc.indexOf('en-') === 0) return true;
    if (!lc) return !nameLooksNonEnglishScript(p.product_name || p.generic_name || '');
    return false;
  }

  /**
   * Search-a-licious (browser-friendly JSON, no API key). Replaces legacy cgi/search.pl
   * which is often blocked by CORS in WebViews.
   * @see https://search.openfoodfacts.org/docs
   */
  async function offSearchSalicious(query, pageSize) {
    var url =
      'https://search.openfoodfacts.org/search?q=' +
      encodeURIComponent(query) +
      '&page_size=' +
      (pageSize || 18) +
      '&page=1&langs=en';
    var r = await fetch(url);
    if (!r.ok) throw new Error('OFF search-a-licious ' + r.status);
    var j = await r.json();
    if (Array.isArray(j.errors) && j.errors.length) {
      var msg = j.errors
        .map(function (e) {
          return (e && (e.title || e.description)) || '';
        })
        .filter(Boolean)
        .join('; ');
      throw new Error(msg || 'OFF search error');
    }
    var hits = j.hits || [];
    return hits
      .filter(function (h) {
        return h && h.code && offHitIsEnglishListing(h);
      })
      .map(function (h) {
        var brand = '';
        if (Array.isArray(h.brands) && h.brands.length) brand = String(h.brands[0]);
        else if (typeof h.brands === 'string') brand = h.brands.split(',')[0].trim();
        var name =
          String(h.product_name_en || h.generic_name_en || '').trim() ||
          h.product_name ||
          h.generic_name ||
          '(no name)';
        return {
          source: 'off',
          id: String(h.code),
          name: name,
          brand: brand,
          dataType: 'Open Food Facts',
          kcalPer100g: kcalPer100gFromOffHit(h),
        };
      });
  }

  /** Legacy CGI search — fallback only (often no CORS in browsers). */
  async function offSearchLegacy(query, pageSize) {
    var url =
      'https://world.openfoodfacts.org/cgi/search.pl?search_terms=' +
      encodeURIComponent(query) +
      '&search_simple=1&action=process&json=1&page_size=' +
      (pageSize || 15);
    var r = await fetch(url);
    if (!r.ok) throw new Error('OFF legacy search ' + r.status);
    var j = await r.json();
    var products = j.products || [];
    return products
      .filter(function (p) {
        return p && p.code && offLegacyProductIsEnglish(p);
      })
      .map(function (p) {
        var name =
          String(p.product_name_en || p.generic_name_en || '').trim() ||
          p.product_name ||
          p.generic_name ||
          '(no name)';
        return {
          source: 'off',
          id: String(p.code),
          name: name,
          brand: String(p.brands || '')
            .split(',')[0]
            .trim(),
          dataType: 'Open Food Facts',
          kcalPer100g: kcalPer100gFromOffProduct(p),
        };
      });
  }

  async function offSearch(query, pageSize) {
    try {
      return await offSearchSalicious(query, pageSize);
    } catch (e1) {
      console.warn('[MediDiet] Search-a-licious failed, trying legacy OFF search.', e1);
      return await offSearchLegacy(query, pageSize);
    }
  }

  /** Energy (kcal) per 100 g from FDC search hit, when foodNutrients are included. */
  function kcalPer100gFromFdcSearchFood(f) {
    var fn = f && f.foodNutrients;
    if (!fn || !fn.length) return null;
    for (var i = 0; i < fn.length; i++) {
      var x = fn[i];
      var nut = x.nutrient || {};
      var nid = x.nutrientId != null ? Number(x.nutrientId) : nut.id != null ? Number(nut.id) : null;
      var name = String(x.nutrientName || nut.name || '').toLowerCase();
      var unit = String(x.unitName || nut.unitName || '').toLowerCase();
      var val = x.value != null ? x.value : x.amount;
      if (val == null || val === '') continue;
      var num = Number(val);
      if (!Number.isFinite(num)) continue;
      if (nid === 1008 || (name.indexOf('energy') !== -1 && unit.indexOf('kcal') !== -1)) {
        return num;
      }
      if (nid === 1062 || (name.indexOf('energy') !== -1 && unit.indexOf('kj') !== -1)) {
        return num / 4.184;
      }
    }
    return null;
  }

  function kcalPer100gFromOffNutriments(n) {
    if (!n || typeof n !== 'object') return null;
    var keys = ['energy-kcal_100g', 'energy_kcal_100g', 'energy-kcal', 'calories_100g'];
    for (var k = 0; k < keys.length; k++) {
      var v = n[keys[k]];
      if (v != null && v !== '') {
        var num = Number(v);
        if (Number.isFinite(num)) return num;
      }
    }
    return null;
  }

  function kcalPer100gFromOffHit(h) {
    if (!h) return null;
    var k = kcalPer100gFromOffNutriments(h.nutriments);
    if (k != null) return k;
    return kcalPer100gFromOffNutriments(h);
  }

  function kcalPer100gFromOffProduct(p) {
    return kcalPer100gFromOffNutriments(p && p.nutriments);
  }

  /** FDC search often omits nutrients; fetch full food to fill kcal/100 g (capped). */
  async function enrichFdcRowsWithKcal(rows) {
    var max = Math.min(14, rows.length);
    var tasks = [];
    for (var i = 0; i < max; i++) {
      (function (row) {
        if (row.kcalPer100g != null) return;
        tasks.push(
          fdcFoodDetail(row.id)
            .then(function (food) {
              var k = kcalPer100gFromFdcSearchFood(food);
              if (k != null) row.kcalPer100g = k;
            })
            .catch(function () {})
        );
      })(rows[i]);
    }
    await Promise.all(tasks);
  }

  async function offProductDetail(code) {
    var url = 'https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json';
    var r = await fetch(url);
    if (!r.ok) throw new Error('OFF product ' + r.status);
    var j = await r.json();
    if (j.status !== 1 || !j.product) throw new Error('Product not found');
    return j.product;
  }

  /**
   * @returns {Promise<Array<{source:string,id:string,name:string,brand:string,dataType:string,kcalPer100g:number|null}>>}
   */
  async function unifiedSearch(query) {
    var q = String(query || '').trim();
    if (q.length < 2) return [];
    var merged = [];
    var seen = {};
    var fdcRows = [];

    if (hasFdcKey()) {
      var fs = await fdcSearch(q, 14);
      if (fs.error && fs.error !== 'missing_key') {
        console.warn('[MediDiet] FDC search:', fs.error);
      }
      (fs.foods || []).forEach(function (f) {
        var id = 'fdc:' + f.fdcId;
        if (seen[id]) return;
        seen[id] = 1;
        fdcRows.push({
          source: 'fdc',
          id: String(f.fdcId),
          name: f.description || '(no description)',
          brand: f.brandOwner || f.brandName || '',
          dataType: f.dataType || 'USDA',
          kcalPer100g: kcalPer100gFromFdcSearchFood(f),
        });
      });
      if (fdcRows.length) {
        await enrichFdcRowsWithKcal(fdcRows);
      }
    }

    try {
      var off = await offSearch(q, 28);
      off.forEach(function (row) {
        var id = 'off:' + row.id;
        if (seen[id]) return;
        seen[id] = 1;
        merged.push(row);
      });
    } catch (e) {
      console.warn('[MediDiet] Open Food Facts search failed.', e);
    }

    return fdcRows.concat(merged);
  }

  function scaleAmount(amount, portionGrams, per100) {
    var mult = Number(portionGrams) / (per100 || 100);
    if (!Number.isFinite(mult) || mult <= 0) mult = 1;
    var n = Number(amount);
    if (!Number.isFinite(n)) return null;
    return n * mult;
  }

  /** @returns {Array<{name:string,unit:string,amount:number}>} */
  function nutrientsFromFdcFood(food, portionGrams) {
    var rows = [];
    var fn = food.foodNutrients || [];
    for (var i = 0; i < fn.length; i++) {
      var x = fn[i];
      var nut = x.nutrient || {};
      var name = nut.name || '';
      var unit = nut.unitName || '';
      var amt = x.amount;
      if (amt == null && x.value != null) amt = x.value;
      var num = Number(amt);
      if (!Number.isFinite(num)) continue;
      var scaled = scaleAmount(num, portionGrams, 100);
      if (scaled == null) continue;
      rows.push({ name: name, unit: unit, amount: scaled });
    }
    return sortNutrientsDisplay(rows);
  }

  function humanizeOffKey(k) {
    return k
      .replace(/_100g$/i, '')
      .replace(/-/g, ' ')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
  }

  /** @returns {Array<{name:string,unit:string,amount:number}>} */
  function nutrientsFromOffProduct(product, portionGrams) {
    var n = product.nutriments || {};
    var rows = [];
    var used = {};

    function addFrom100g(key, displayName, unit) {
      var k = key + '_100g';
      if (n[k] == null || n[k] === '') return;
      var scaled = scaleAmount(Number(n[k]), portionGrams, 100);
      if (scaled == null || !Number.isFinite(scaled)) return;
      rows.push({ name: displayName, unit: unit, amount: scaled });
      used[k] = 1;
    }

    addFrom100g('energy-kcal', 'Energy', 'kcal');
    if (!rows.some(function (r) { return r.name === 'Energy'; }) && n['energy-kcal_serving'] != null) {
      var es = Number(n['energy-kcal_serving']);
      if (Number.isFinite(es)) rows.push({ name: 'Energy (per stated serving)', unit: 'kcal', amount: es });
    }
    addFrom100g('proteins', 'Protein', 'g');
    addFrom100g('carbohydrates', 'Carbohydrate', 'g');
    addFrom100g('fat', 'Total fat', 'g');
    addFrom100g('saturated-fat', 'Saturated fat', 'g');
    addFrom100g('fiber', 'Fiber', 'g');
    addFrom100g('sugars', 'Sugars', 'g');
    addFrom100g('salt', 'Salt', 'g');
    addFrom100g('sodium', 'Sodium', 'g');

    var skip = { 'fruits-vegetables-nuts-estimate-from-ingredients_100g': 1, 'nova-group_100g': 1, 'nutrition-score-fr_100g': 1 };
    Object.keys(n).forEach(function (k) {
      if (!/_100g$/i.test(k) || used[k] || skip[k]) return;
      var val = n[k];
      if (val == null || val === '') return;
      var num = Number(val);
      if (!Number.isFinite(num)) return;
      var scaled = scaleAmount(num, portionGrams, 100);
      rows.push({ name: humanizeOffKey(k), unit: 'g', amount: scaled });
    });

    return sortNutrientsDisplay(rows);
  }

  var MACRO_HINT = ['energy', 'protein', 'carbohydrate', 'lipid', 'fat', 'fiber', 'sugars', 'sodium', 'cholesterol', 'salt'];

  function nutrientRank(name) {
    var l = String(name).toLowerCase();
    for (var i = 0; i < MACRO_HINT.length; i++) {
      if (l.indexOf(MACRO_HINT[i]) !== -1) return i;
    }
    if (l.indexOf('vitamin') !== -1) return 20;
    if (l.indexOf('iron') !== -1 || l.indexOf('calcium') !== -1 || l.indexOf('potassium') !== -1 || l.indexOf('magnesium') !== -1 || l.indexOf('zinc') !== -1 || l.indexOf('phosphorus') !== -1) return 30;
    return 50;
  }

  function sortNutrientsDisplay(rows) {
    return rows.slice().sort(function (a, b) {
      var ra = nutrientRank(a.name);
      var rb = nutrientRank(b.name);
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name);
    });
  }

  async function loadFoodForPortion(source, id, portionGrams) {
    var g = Number(portionGrams);
    if (!Number.isFinite(g) || g <= 0) g = 100;

    if (source === 'fdc') {
      var food = await fdcFoodDetail(id);
      var name = food.description || food.lowercaseDescription || 'Food';
      var brand = food.brandName || food.brandOwner || '';
      var nutrients = nutrientsFromFdcFood(food, g);
      return { source: source, refId: id, name: name, brand: brand, portionGrams: g, nutrients: nutrients, rawType: food.dataType || '' };
    }
    if (source === 'off') {
      var p = await offProductDetail(id);
      var nm = p.product_name || p.product_name_en || p.generic_name || 'Product';
      var br = String(p.brands || '').split(',')[0].trim();
      var nutrientsOff = nutrientsFromOffProduct(p, g);
      return { source: source, refId: id, name: nm, brand: br, portionGrams: g, nutrients: nutrientsOff, rawType: 'Open Food Facts' };
    }
    throw new Error('Unknown source');
  }

  global.MediDietIntakeAPI = {
    hasFdcKey: hasFdcKey,
    fdcSearch: fdcSearch,
    fdcFoodDetail: fdcFoodDetail,
    offSearch: offSearch,
    offProductDetail: offProductDetail,
    unifiedSearch: unifiedSearch,
    nutrientsFromFdcFood: nutrientsFromFdcFood,
    nutrientsFromOffProduct: nutrientsFromOffProduct,
    loadFoodForPortion: loadFoodForPortion,
  };
})(window);
