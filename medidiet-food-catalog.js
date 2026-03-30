/**
 * Brand + voice-oriented food entries merged into GROCERY_DATA per protocol.
 * Aliases are normalized (lowercase, punctuation stripped) in the app when matching.
 * Glasses / native code can call: window.medidietVoiceAdd("cheerios general mills")
 */
(function () {
  'use strict';

  var VOICE_AISLE = '🏷️ Brand & voice database';

  /**
   * Map spoken / typed phrases to an existing planner item id for the listed protocols only.
   */
  window.VOICE_MAP_TO_LEGACY = [
    { protocols: ['diabetic'], itemId: 'd5', aliases: ['quaker oats', 'quaker oatmeal', 'quaker rolled oats', 'rolled oats quaker'] },
    { protocols: ['cardiac', 'antiinflammatory'], itemId: 'c4', aliases: ['quaker oats', 'quaker oatmeal', 'quaker rolled oats', 'rolled oats quaker'] },
    { protocols: ['fodmap'], itemId: 'f3', aliases: ['rice', 'white rice', 'uncle bens rice', 'uncle bens', 'mahatma rice'] },
    { protocols: ['lowresidue'], itemId: 'lr1', aliases: ['rice', 'white rice', 'uncle bens', 'mahatma rice'] },
    { protocols: ['renal'], itemId: 'r4', aliases: ['rice', 'white rice', 'uncle bens', 'mahatma rice'] },
    { protocols: ['diabetic'], itemId: 'd7', aliases: ['salmon', 'atlantic salmon', 'alaskan salmon', 'wild salmon fillet'] },
    { protocols: ['cardiac', 'antiinflammatory'], itemId: 'c3', aliases: ['sardines', 'king oscar sardines', 'wild planet sardines', 'season sardines'] },
    { protocols: ['cardiac', 'antiinflammatory'], itemId: 'c1', aliases: ['olive oil', 'extra virgin olive oil', 'california olive ranch', 'bertolli olive oil', 'filippo berio'] },
    { protocols: ['athlete'], itemId: 'at3', aliases: ['greek yogurt', 'greek yoghurt', 'chobani', 'fage', 'dannon greek', 'oikos'] },
    { protocols: ['athlete'], itemId: 'at2', aliases: ['tuna', 'canned tuna', 'bumble bee tuna', 'chicken of the sea', 'starkist', 'starkist tuna'] },
    { protocols: ['athlete'], itemId: 'at1', aliases: ['chicken breast', 'perdue chicken', 'tyson chicken', 'bell evans chicken'] },
  ];

  function L(why, nutrients, tips, voice) {
    return { why: why, nutrients: nutrients || [], tips: tips || [], voice: voice || why };
  }

  /**
   * New shelf-stable / branded lines. `protocols` = which diet lists include this row.
   */
  window.FOOD_CATALOG_EXTRAS = [
    {
      protocols: ['diabetic', 'cardiac', 'athlete', 'fodmap', 'lowresidue', 'antiinflammatory'],
      id: 'v_almond_breeze_unsweet',
      emoji: '🥛',
      name: 'Almond milk (unsweetened)',
      brand: 'Almond Breeze / Blue Diamond',
      price: 3.29,
      why: 'Unsweetened: minimal carbs (diabetes); low sat fat (cardiac). Check label for calcium fortification.',
      ok: true,
      aliases: ['almond breeze', 'blue diamond almond milk', 'unsweetened almond milk', 'almond milk unsweetened'],
      learn: L(
        'Unsweetened almond milk typically has 1 g carb per cup versus 12–15 g in sweetened varieties — a major difference for glucose management.',
        [{ n: 'Carbs (unsweetened)', v: '~1 g/cup' }, { n: 'Protein', v: '~1 g/cup' }, { n: 'Calcium', v: 'Often fortified — check label' }],
        ['Choose “unsweetened” explicitly', 'Shake carton; calcium settles', 'Not a protein source — pair with food that has protein'],
        'Unsweetened almond milk is very low in carbohydrates — usually about one gram per cup. Always choose the carton that says unsweetened; the sweetened versions behave like a sugar drink for blood sugar.'
      ),
    },
    {
      protocols: ['diabetic', 'cardiac', 'athlete', 'antiinflammatory'],
      id: 'v_silk_unsweet_almond',
      emoji: '🥛',
      name: 'Almond milk (unsweetened)',
      brand: 'Silk',
      price: 3.49,
      why: 'Same role as other unsweetened nut milks — verify “unsweetened” on front panel.',
      ok: true,
      aliases: ['silk almond', 'silk almond milk', 'silk unsweetened'],
      learn: L(
        'Brand choice matters less than the word unsweetened and the nutrition facts panel.',
        [{ n: 'Tip', v: 'Compare calcium and vitamin D %DV' }],
        ['Silk “Unsweetened” lines vary by region — scan barcode in Open Food Facts'],
        'If you are choosing Silk, say Silk unsweetened almond milk so the app matches the right carton. Unsweetened is the key word for diabetes-friendly shopping.'
      ),
    },
    {
      protocols: ['diabetic', 'cardiac', 'lowresidue', 'athlete'],
      id: 'v_cheerios_gm',
      emoji: '🥣',
      name: 'Cheerios (original)',
      brand: 'General Mills',
      price: 4.99,
      why: 'Whole grain but still starch; portion with protein; count carbs (diabetes).',
      ok: true,
      aliases: ['cheerios', 'general mills cheerios', 'original cheerios', 'yellow box cheerios'],
      learn: L(
        'Cheerios are lower in sugar than many cereals but still contribute meaningful starch — portion and pairing matter.',
        [{ n: 'Carbs', v: '~20–30 g/serving (check box)' }, { n: 'Fibre', v: 'Moderate — varies by variety' }],
        ['Original vs “flavored” — sugar differs a lot', 'Measure serving; add Greek yoghurt or eggs'],
        'Cheerios from General Mills are a common whole grain cereal. For diabetes, measure your portion and pair with protein like Greek yoghurt so glucose rises more slowly.'
      ),
    },
    {
      protocols: ['diabetic', 'athlete'],
      id: 'v_honey_nut_cheerios',
      emoji: '🥣',
      name: 'Honey Nut Cheerios',
      brand: 'General Mills',
      price: 5.29,
      why: 'Higher added sugar than original — smaller portion or choose original.',
      ok: false,
      aliases: ['honey nut cheerios', 'honey nut', 'hn cheerios'],
      learn: L(
        'Added sugar is higher than original Cheerios — most diabetes meal plans treat this as an occasional or smaller portion item.',
        [{ n: 'Added sugar', v: 'Higher than original — verify label' }],
        ['Original Cheerios or plain oats often fit plans more easily', 'If used: small bowl + protein'],
        'Honey Nut Cheerios have more added sugar than the yellow box original. For blood sugar control, the original Cheerios or plain oats are usually easier to fit in your plan.'
      ),
    },
    {
      protocols: ['diabetic', 'cardiac', 'athlete', 'antiinflammatory'],
      id: 'v_skippy_natural',
      emoji: '🥜',
      name: 'Peanut butter (natural)',
      brand: "Skippy Natural / Jif Natural (check sugar)",
      price: 4.49,
      why: 'Protein + fat blunt carbs; choose lowest added sugar.',
      ok: true,
      aliases: ['skippy natural', 'jif natural', 'natural peanut butter', 'peanut butter skippy', 'peanut butter jif'],
      learn: L(
        'Nut butters add protein and fat that slow carbohydrate absorption — label sugar varies widely between “natural” marketing and actual grams.',
        [{ n: 'Protein', v: '~7–8 g/2 tbsp typical' }, { n: 'Added sugar', v: 'Compare brands' }],
        ['Ingredients: peanuts + salt usually better than long sugar list', 'Stir oil separation types well'],
        'Natural style peanut butter can be a smart add for meals and snacks. Compare added sugar on the label — some natural labeled jars still add sugar.'
      ),
    },
    {
      protocols: ['athlete', 'diabetic', 'fodmap'],
      id: 'v_chobani_zero',
      emoji: '🥛',
      name: 'Greek yoghurt (plain)',
      brand: 'Chobani',
      price: 5.49,
      why: 'High protein; plain avoids added sugar (diabetes / performance).',
      ok: true,
      aliases: ['chobani', 'chobani greek', 'chobani plain', 'chobani yoghurt', 'chobani yogurt'],
      learn: L(
        'Plain Greek yoghurt is a high protein, low added sugar base; flavored cups can carry large sugar loads.',
        [{ n: 'Protein', v: 'Often 15–20 g/cup (plain)' }],
        ['Say plain or zero sugar when ordering by voice', 'Fruit add at home'],
        'Chobani plain Greek yoghurt is a strong protein choice. If you use voice shopping, say plain so you do not accidentally grab a high sugar flavored cup.'
      ),
    },
    {
      protocols: ['athlete', 'diabetic'],
      id: 'v_fage_5',
      emoji: '🥛',
      name: 'Greek yoghurt (plain)',
      brand: 'Fage',
      price: 5.99,
      why: 'Very high protein; plain = minimal added sugar.',
      ok: true,
      aliases: ['fage', 'fage yogurt', 'fage yoghurt', 'fage total', 'fage 5', 'fage 2'],
      learn: L(
        'Fage plain strains are among the highest protein per cup — useful for athlete targets and satiety.',
        [{ n: 'Protein', v: 'Check Total 0% vs 2% vs 5% — protein high across line' }],
        ['Total 0% if limiting sat fat for cardiac co-morbidity', 'Add berries yourself'],
        'Fage plain Greek yoghurt is excellent for protein. Specify plain Fage when you speak so we add the right tub to your cart.'
      ),
    },
    {
      protocols: ['athlete', 'diabetic', 'cardiac'],
      id: 'v_rxbar',
      emoji: '🍫',
      name: 'Protein bar',
      brand: 'RXBAR',
      price: 2.49,
      why: 'Whole-food style bar; still dense calories — fits athlete; diabetes = count carbs.',
      ok: true,
      aliases: ['rxbar', 'rx bar', 'are ex bar', 'protein bar rx'],
      learn: L(
        'Bars are calorie dense; dates supply sugar even without cane sugar on the label.',
        [{ n: 'Protein', v: 'Often ~12 g/bar' }, { n: 'Carbs', v: 'Check label — date base' }],
        ['Not a meal replacement unless planned', 'Hydrate'],
        'RXBAR uses simple ingredients but the dates add carbohydrate. For diabetes, read the carb grams and fit it into your meal plan like any snack.'
      ),
    },
    {
      protocols: ['athlete', 'diabetic'],
      id: 'v_on_gold_std',
      emoji: '🥤',
      name: 'Whey protein powder',
      brand: 'Optimum Nutrition Gold Standard',
      price: 34.99,
      why: 'Fast protein for recovery; choose low-sugar flavor.',
      ok: true,
      aliases: ['optimum nutrition', 'gold standard whey', 'on whey', 'optimum whey', 'whey protein optimum'],
      learn: L(
        'Whey is a fast-digesting protein popular post-workout; flavored powders vary in added sugar.',
        [{ n: 'Protein', v: '~24 g/scoop typical' }],
        ['Double chocolate vs extreme milkshake — sugar differs', 'Unsweetened or minimal sugar if diabetes-first'],
        'Optimum Nutrition Gold Standard is a common whey powder. Say the flavor matters for sugar — double check the label if blood sugar is a priority.'
      ),
    },
    {
      protocols: ['cardiac', 'athlete', 'antiinflammatory'],
      id: 'v_barilla_whole',
      emoji: '🍝',
      name: 'Whole wheat pasta',
      brand: 'Barilla',
      price: 2.19,
      why: 'More fibre than refined — cardiac-friendly in appropriate portions.',
      ok: true,
      aliases: ['barilla whole wheat', 'barilla pasta', 'whole wheat pasta barilla'],
      learn: L(
        'Whole wheat pasta adds fibre versus white pasta — portions still drive calories and glycaemic load.',
        [{ n: 'Fibre', v: 'Higher than refined semolina' }],
        ['Pair with vegetables and olive oil', 'Measure dry weight'],
        'Barilla whole wheat pasta is a higher fibre choice than white pasta. Keep portions measured and pair with vegetables and olive oil for a Mediterranean style plate.'
      ),
    },
    {
      protocols: ['renal', 'cardiac'],
      id: 'v_boars_head_lowsodium_turkey',
      emoji: '🦃',
      name: 'Deli turkey (lower sodium)',
      brand: "Boar's Head (verify ‘lower sodium’ slice)",
      price: 9.99,
      why: 'Deli meats are often sodium bombs — only if label fits renal/cardiac targets.',
      ok: true,
      aliases: ['boars head turkey', 'boar s head turkey', 'boars head deli', 'low sodium turkey deli'],
      learn: L(
        'Even “lower sodium” deli meats can exceed tight renal sodium budgets — compare mg per 2 oz to your care plan.',
        [{ n: 'Sodium', v: 'Scan label — varies by sku' }],
        ['Ask counter for nutrition sheet', 'Rinse not proven to help much — label first'],
        'Boar s Head lower sodium turkey can work for some cardiac and renal plans, but you must read sodium milligrams per serving against your limit.'
      ),
    },
    {
      protocols: ['cirrhosis'],
      id: 'v_no_salt_tomatoes_muir',
      emoji: '🥫',
      name: 'Canned tomatoes (no salt added)',
      brand: 'Muir Glen / Hunt’s / store brand (verify label)',
      price: 2.29,
      why: 'Sauce and soup base without the usual canned sodium load.',
      ok: true,
      aliases: ['no salt tomatoes', 'unsalted tomatoes', 'muir glen tomatoes', 'low sodium tomatoes canned', 'hunts no salt'],
      learn: L(
        'Cirrhosis with ascites requires strict sodium control — no salt added canned tomatoes swap directly into recipes calling for regular canned.',
        [{ n: 'Sodium', v: 'Compare “no salt added” vs regular on label' }],
        ['Still check potassium if hyperkalemic', 'Rinse not substitute for no salt added'],
        'For liver cirrhosis and fluid retention, choose no salt added canned tomatoes. Muir Glen and Hunt’s both offer options — say no salt added when you shop by voice.'
      ),
    },
    {
      protocols: ['fodmap'],
      id: 'v_lactose_free_milk_lfair',
      emoji: '🥛',
      name: 'Lactose-free milk',
      brand: 'Lactaid / store brand',
      price: 4.59,
      why: 'Lactose removed; still contains milk protein — not dairy-free.',
      ok: true,
      aliases: ['lactaid', 'lactose free milk', 'lactose free dairy', 'fairlife lactose free'],
      learn: L(
        'Lactose-free milk is low FODMAP for the lactose carbohydrate; it is not suitable if you avoid dairy protein.',
        [{ n: 'Lactose', v: 'Removed or predigested' }],
        ['Monash app for portion if combining foods', 'Not the same as almond milk'],
        'Lactaid style lactose free milk removes the lactose sugar. That helps many IBS patients, but it is still real milk protein if you avoid dairy for other reasons.'
      ),
    },
  ];

  var foodCatalogMerged = false;

  function mergeFoodCatalogIntoGroceryData() {
    if (foodCatalogMerged || typeof GROCERY_DATA === 'undefined') return;
    foodCatalogMerged = true;
    var keys = Object.keys(GROCERY_DATA);
    for (var k = 0; k < keys.length; k++) {
      var dietKey = keys[k];
      var data = GROCERY_DATA[dietKey];
      if (!data || !data.aisles) continue;
      var toAdd = FOOD_CATALOG_EXTRAS.filter(function (e) {
        return e.protocols.indexOf(dietKey) !== -1;
      });
      if (!toAdd.length) continue;
      var aisle = null;
      for (var a = 0; a < data.aisles.length; a++) {
        if (data.aisles[a].name === VOICE_AISLE) {
          aisle = data.aisles[a];
          break;
        }
      }
      if (!aisle) {
        aisle = { name: VOICE_AISLE, items: [] };
        data.aisles.push(aisle);
      }
      for (var i = 0; i < toAdd.length; i++) {
        var ex = toAdd[i];
        var item = {
          id: ex.id,
          emoji: ex.emoji,
          name: ex.name,
          brand: ex.brand,
          price: ex.price,
          why: ex.why,
          ok: ex.ok,
          learn: ex.learn,
        };
        aisle.items.push(item);
      }
    }
  }

  window.mergeFoodCatalogIntoGroceryData = mergeFoodCatalogIntoGroceryData;
})();
