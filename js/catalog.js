document.addEventListener('DOMContentLoaded',async()=>{
  const facetCss=document.createElement('link');
  facetCss.rel='stylesheet';
  facetCss.href='assets/css/catalog-facets.css?v=2';
  const plantlogicCss=document.createElement('link');
  plantlogicCss.rel='stylesheet';
  plantlogicCss.href='assets/css/plantlogic-catalog-sections.css?v=5';
  document.head.appendChild(plantlogicCss);
  document.head.appendChild(facetCss);

  await BB610_DATA_SOURCE.refresh();

  const grid=document.getElementById('catalog-grid');
  const count=document.getElementById('result-count');
  const empty=document.getElementById('catalog-empty');
  const aside=document.querySelector('.filters');
  const sort=document.getElementById('sort');
  const params=new URLSearchParams(location.search);
  const fixedCategory=window.BB610_CATEGORY_ID||'';
  const initialCategory=fixedCategory||params.get('category')||'';
  const source=[...BB610.products()];

  const categoryLandingMeta={
    nutrition:{
      title:'Професійні добрива для рослин — BB610 Market',
      description:'Професійні добрива для рослин у BB610 Market. Ціни, фасування, характеристики та дані виробника. Доставка по Україні та самовивіз у Дніпрі.',
      h1:'Професійні добрива для рослин',
      canonical:'https://market.bb610.com.ua/catalog.html?category=nutrition',
      breadcrumb:'BB610 MARKET / ПРОФЕСІЙНІ ДОБРИВА'
    },
    biostimulation:{
      title:'Біостимулятори для рослин — BB610 Market',
      description:'Біостимулятори для рослин у BB610 Market. Ціни, фасування, характеристики та дані виробника. Доставка по Україні та самовивіз у Дніпрі.',
      h1:'Біостимулятори для рослин',
      canonical:'https://market.bb610.com.ua/catalog.html?category=biostimulation',
      breadcrumb:'BB610 MARKET / БІОСТИМУЛЯТОРИ'
    }
  };
  // Consolidate the unfiltered pots entry point into the existing indexable category page.
  const potsLandingMeta={title:"Купити горщики та контейнери для рослин | BB610 Market",description:"Горщики PlantLogic для лохини, малини, ожини та овочів. Круглі й квадратні контейнери, різні об’єми. Під замовлення, запит оптової ціни та доставка по Україні.",h1:'Горщики та контейнери для вирощування рослин',canonical:'https://market.bb610.com.ua/categories/containers/',breadcrumb:'BB610 MARKET / ГОРЩИКИ ТА КОНТЕЙНЕРИ'};
  const purePotsLanding=initialCategory==='containers'&&(fixedCategory==='containers'||(params.get('category')==='containers'&&[...params.keys()].every(k=>k==='category')));
  const fixedNutritionPage=['nutrition','biostimulation'].includes(fixedCategory)&&location.pathname===('/categories/'+fixedCategory+'/');
  const landingMeta=fixedNutritionPage?null:(purePotsLanding?potsLandingMeta:(categoryLandingMeta[initialCategory]||null));
  // Read links from the existing V5-generated HTML fallback; unknown products keep
  // the current product.html route. Do not change selected SKU or commerce state.
  const fixedCategoryProductLinks=new Map();
  if(fixedNutritionPage){
    grid.querySelectorAll('article[data-product-id] > a[href]').forEach(a=>{
      const path=a.getAttribute('href')||'';
      if(/^\/products\/[a-z0-9-]+\/$/.test(path)){
        fixedCategoryProductLinks.set(a.parentElement.dataset.productId,path);
      }
    });
  }
  if(landingMeta){
    document.title=landingMeta.title;
    const descriptionMeta=document.querySelector('meta[name="description"]');
    if(descriptionMeta)descriptionMeta.setAttribute('content',landingMeta.description);
    const canonicalLink=document.querySelector('link[rel="canonical"]');
    if(canonicalLink)canonicalLink.setAttribute('href',landingMeta.canonical);
    const hero=document.querySelector('[data-default-catalog-hero]');
    const h1=hero?.querySelector('h1');
    const breadcrumb=hero?.querySelector('.breadcrumbs');
    if(h1)h1.textContent=landingMeta.h1;
    if(breadcrumb)breadcrumb.textContent=landingMeta.breadcrumb;
  }



  const potsVideoBanner=document.querySelector('[data-pots-video-banner]');
  const defaultCatalogHero=document.querySelector('[data-default-catalog-hero]');
  const potsVideo=potsVideoBanner?.querySelector('video')||null;
  const isPotsPage=initialCategory==='containers';
  document.body.classList.toggle('pots-catalog-page',isPotsPage);
  if(defaultCatalogHero)defaultCatalogHero.hidden=isPotsPage;
  if(potsVideoBanner){
    potsVideoBanner.hidden=!isPotsPage;
    if(isPotsPage&&potsVideo){
      const setPlayback=visible=>{
        if(visible){
          const playback=potsVideo.play();
          if(playback&&typeof playback.catch==='function')playback.catch(()=>{});
        }else{
          potsVideo.pause();
        }
      };
      if('IntersectionObserver' in window){
        const videoObserver=new IntersectionObserver(entries=>{
          entries.forEach(entry=>setPlayback(entry.isIntersecting&&entry.intersectionRatio>0.05));
        },{threshold:[0,.05,.25]});
        videoObserver.observe(potsVideoBanner);
      }else{
        setPlayback(true);
      }
    }else if(potsVideo){
      potsVideo.pause();
    }
  }

  function updatePlantlogicStickyOffset(){
    const header=document.querySelector('.market-header');
    const height=Math.ceil(header?.getBoundingClientRect().height||0);
    document.documentElement.style.setProperty('--plantlogic-sticky-top',`${Math.max(0,height)}px`);
  }
  updatePlantlogicStickyOffset();
  window.addEventListener('resize',updatePlantlogicStickyOffset,{passive:true});

  const h=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[ch]));
  const norm=v=>String(v??'').trim().toLowerCase();
  const uniq=arr=>[...new Set(arr.map(v=>String(v??'').trim()).filter(Boolean))];
  const natural=(a,b)=>a.localeCompare(b,'uk',{numeric:true,sensitivity:'base'});
  const categoryName=id=>id==='containers'?'Горщики':(BB610_DATA_SOURCE.categories().find(c=>c.id===id)?.short_name||id);
  const productSkus=p=>BB610_DATA_SOURCE.skusForProduct(p.id)||[];
  const facetList=(p,key)=>Array.isArray(p?.facets?.[key])?p.facets[key].filter(Boolean):[];
  const categoryFor=p=>String(p?.facets?.category||p.category||'').trim();
  const brandFor=p=>String(p?.facets?.brand||p.brand||'').trim();
  const plantlogicCatalogCategories=new Set(['containers','strawberry','accessories']);
  const categoryMatches=(p,value)=>{
    if(value==='containers'&&norm(brandFor(p))==='plantlogic'){
      return plantlogicCatalogCategories.has(categoryFor(p));
    }
    return categoryFor(p)===value;
  };
  function applicationTexts(p){
    const out=[];
    const app=p?.application;
    if(typeof app==='string'){
      out.push(...app.split(';').map(x=>x.trim()).filter(Boolean));
    }else if(app&&typeof app==='object'&&!Array.isArray(app)){
      ['intro','note'].forEach(key=>{const value=String(app[key]||'').trim();if(value)out.push(value)});
      (Array.isArray(app.rows)?app.rows:[]).forEach(row=>{
        if(!row||typeof row!=='object')return;
        ['crop','method','period'].forEach(key=>{const value=String(row[key]||'').trim();if(value)out.push(value)});
      });
    }else if(Array.isArray(app)){
      app.forEach(row=>{
        if(typeof row==='string'&&row.trim())out.push(row.trim());
        else if(row&&typeof row==='object'){
          ['crop','method','period'].forEach(key=>{const value=String(row[key]||'').trim();if(value)out.push(value)});
        }
      });
    }
    return out;
  }

  function cultureValuesFromText(raw){
    const value=norm(raw);
    if(!value)return [];
    if(value.includes('усі культури')||value.includes('всі культури')||value.includes('all crops'))return ['all'];
    const out=[];
    if(value.includes('лохин')||value.includes('blueberr'))out.push('лохина');
    if(value.includes('полуниц')||value.includes('суниц')||value.includes('strawberr'))out.push('полуниця');
    if(value.includes('малин')||value.includes('raspberr'))out.push('малина');
    if(value.includes('овоч')||value.includes('vegetable'))out.push('овочі');
    if(value.includes('плодов')||value.includes('сад')||value.includes('orchard')||value.includes('fruit crop'))out.push('сад');
    if(value.includes('хвой')||value.includes('conifer'))out.push('хвойні');
    if(value.includes('газон')||value.includes('lawn')||value.includes('turf'))out.push('газон');
    return out;
  }

  const culturesFor=p=>{
    const canonical=facetList(p,'cultures');
    if(canonical.length)return canonical;
    const raw=Array.isArray(p.cultures)?[...p.cultures]:[];
    if(!raw.length)raw.push(...applicationTexts(p));
    return uniq(raw.flatMap(cultureValuesFromText));
  };
  const cultureMatches=(p,value)=>{
    const values=culturesFor(p);
    return values.includes('all')||values.includes(value);
  };
  const productText=p=>norm([
    p.name,p.officialName,p.official_name,brandFor(p),p.manufacturer,p.categoryLabel,categoryFor(p),
    p.npk,p.activeIngredient,p.active_ingredient,p.productType,p.product_type,p.form,
    p.shortDescription,p.short_description,p.manufacturerUse,p.manufacturer_use,
    ...(Array.isArray(p.purposes)?p.purposes:[]),
    ...culturesFor(p),
    ...applicationTexts(p),
    ...(Array.isArray(p.applicationMethods)?p.applicationMethods:[]),
    ...(Array.isArray(p.application_methods)?p.application_methods:[]),
    ...productSkus(p).map(s=>`${s.id} ${s.sku||''} ${s.variant||''}`)
  ].join(' '));
  const searchTokens=value=>norm(value).split(/\s+/).filter(Boolean);
  const matchesSearch=(p,value)=>{
    const tokens=searchTokens(value);
    if(!tokens.length)return true;
    const text=norm(`${productText(p)} ${plantlogicSectionSearchText(p)}`);
    return tokens.every(token=>text.includes(token));
  };
  const hasStock=p=>typeof p?.facets?.in_stock==='boolean'
    ?p.facets.in_stock
    :(p.stockStatus==='in_stock'||p.stockStatus==='dnipro'||(p.sizes||[]).some(s=>s.availability==='in_stock'));

  // Default merchandising rank: availability first, then commercial priority and card quality.
  // Optional future override: product.merchandising.priority or product.merchandising_priority.
  const strategicProductIds=new Set([
    'kendal','plantafol-npk-10-54-10','plantafol-npk-5-15-45','brexil-mix',
    'pekacid-npk-0-60-20','master-npk-20-20-20','viva','master-npk-13-40-13',
    'plantafol-npk-20-20-20','megafol','radifarm','kendal-te'
  ]);
  const learnedRanking=new Map();
  let learningReady=false;

  async function loadLearnedRanking(){
    const endpoint=String(window.BB610_ANALYTICS_CONFIG?.providers?.firstParty?.rankingEndpoint||'').trim();
    if(!endpoint)return;
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),1600);
    try{
      const response=await fetch(endpoint,{headers:{'Accept':'application/json'},signal:ctrl.signal,cache:'no-store'});
      if(!response.ok)return;
      const data=await response.json();
      learningReady=data?.learning_ready===true;
      Object.entries(data?.scores||{}).forEach(([productId,row])=>{
        const score=Number(row?.score);
        const confidence=Number(row?.confidence);
        if(Number.isFinite(score))learnedRanking.set(productId,{
          score:Math.max(0,Math.min(420,score)),
          confidence:Number.isFinite(confidence)?Math.max(0,Math.min(1,confidence)):0
        });
      });
    }catch(_){
      // Cold-start/base merchandising remains authoritative when learning API is unavailable.
    }finally{
      clearTimeout(timer);
    }
  }
  await loadLearnedRanking();

  function merchandisingScore(p,state){
    const skus=productSkus(p);
    const buyable=skus.filter(s=>BB610.canBuySku(s));
    const inStock=skus.filter(s=>skuInStock(s));
    const priced=skus.filter(s=>BB610.hasPrice(s));
    const selectedSku=displaySkuForPackage(p,state.packageGroup);
    const gallery=Array.isArray(p?.gallery)?p.gallery.filter(Boolean):[];
    const description=String(p?.shortDescription||p?.short_description||p?.description||'').trim();
    const manual=Number(p?.merchandising?.priority??p?.merchandising_priority??0);

    let score=0;
    score+=buyable.length?1000:-1000;
    if(inStock.length)score+=300;
    if(priced.length)score+=120;
    if(selectedSku&&BB610.canBuySku(selectedSku))score+=80;
    score+=Math.min(buyable.length,4)*20;
    score+=Math.min(inStock.length,4)*10;
    const learned=learnedRanking.get(String(p?.id||''));
    if(learned)score+=learned.score;
    if(strategicProductIds.has(String(p?.id||''))){
      score+=learningReady&&learned?.confidence>=0.6?80:220;
    }
    if(gallery.length>=2)score+=25;
    if(gallery.length>=4)score+=10;
    if(description.length>=180)score+=20;
    if(applicationTexts(p).length)score+=15;
    if(Number.isFinite(manual))score+=manual;
    return score;
  }

  const packageGroups=[
    {id:'small',label:'Мала',hint:'до 50 г/мл · стіки / саше'},
    {id:'medium',label:'Середня',hint:'100 г/мл – 1 кг/л'},
    {id:'large',label:'Велика',hint:'від 5 кг/л'}
  ];
  const plantlogicSectionOrder=[
    {
      id:'blueberry',label:'Лохина',subtitle:'Горщики та рішення для контейнерного вирощування',titleSuffix:'',
      cultureImage:'https://i0.wp.com/getplantlogic.com/wp-content/uploads/2021/05/arandano-blueberry-prodcution-1.jpg?fit=2481%2C815&ssl=1'
    },
    {
      id:'rubus',label:'Малина + ожина',subtitle:'Горщики та рішення для long-cane і субстрату',titleSuffix:'',
      cultureImage:'https://i0.wp.com/getplantlogic.com/wp-content/uploads/2021/05/frambuesa-rubus-hidroponia-production-1.jpg?fit=2481%2C815&ssl=1'
    },
    {
      id:'strawberry',label:'Полуниця',subtitle:'Жолоби та системи для субстратного вирощування',titleSuffix:'',
      cultureImage:'https://i0.wp.com/getplantlogic.com/wp-content/uploads/2025/02/Strawberry-Tabletop-System-Plantlogic.png?fit=1365%2C769&ssl=1'
    },
    {
      id:'vegetable',label:'Овочі',subtitle:'Горщики, мішки та основи для субстрату',titleSuffix:'',
      cultureImage:'https://i0.wp.com/getplantlogic.com/wp-content/uploads/2021/06/Vegetable_Header.jpg?fit=2481%2C971&ssl=1'
    },
    {
      id:'universal',label:'Універсальні',subtitle:'Рішення для різних культур і технологій',titleSuffix:'',
      cultureImage:'https://i0.wp.com/getplantlogic.com/wp-content/uploads/2018/07/hydroponic-system-cover.png?resize=669%2C502'
    },
    {
      id:'accessories',label:'Аксесуари',subtitle:'Основи, кліпси, лізиметри та комплектуючі',titleSuffix:'',cultureImage:''
    }
  ];
  const plantlogicSectionsFor=p=>{
    const direct=Array.isArray(p?.plantlogic_sections)?p.plantlogic_sections.filter(Boolean):[];
    if(direct.length)return uniq(direct);
    const hidden=(Array.isArray(p?.characteristics)?p.characteristics:[])
      .find(row=>String(row?.label||'').trim()==='__plantlogic_sections');
    const explicit=String(hidden?.value||'').split('|').map(x=>x.trim()).filter(Boolean);
    return uniq(explicit);
  };
  const plantlogicSearchAliases={
    blueberry:'лохина лохини blueberry',
    rubus:'малина малини ожина ожини raspberry blackberry rubus',
    strawberry:'полуниця полуниці strawberry',
    vegetable:'овочі овочеві vegetable',
    universal:'конопля коноплі cannabis cannabis production універсальний універсальні universal',
    accessories:'аксесуари аксесуар accessories accessory анкер лізиметр жолоб основа мішок bag base'
  };
  const plantlogicSectionSearchText=p=>plantlogicSectionsFor(p).map(id=>{
    const section=plantlogicSectionOrder.find(x=>x.id===id);
    return `${section?.label||''} ${plantlogicSearchAliases[id]||''}`;
  }).join(' ');
  const cleanPlantlogicCatalogTitle=title=>String(title||'')
    .replace(/\s*[—-]\s*арт\.?\s*[A-ZА-ЯІЇЄ0-9-]+(?=\s*(?:[—-]|$))/giu,'')
    .replace(/\s{2,}/g,' ')
    .replace(/\s+[—-]\s*$/u,'')
    .trim();
  const plantlogicCardImage=p=>{
    const image=p?.image;
    if(typeof image==='string'&&image.trim())return image.trim();
    if(image&&typeof image==='object'){
      const value=String(image.local||image.url||image.src||'').trim();
      if(value)return value;
    }
    return String((Array.isArray(p?.gallery)?p.gallery:[]).find(Boolean)||'').trim();
  };
  const plantlogicCardForSection=(p,_section)=>({...p,name:cleanPlantlogicCatalogTitle(p.name)});
  const methodGroups=[
    {id:'fertigation',label:'Фертигація',hint:'крапельний полив'},
    {id:'foliar',label:'По листу',hint:'позакоренево'},
    {id:'root',label:'Під корінь',hint:'полив / коренево'}
  ];

  function metricFromUnit(value,unit){
    const n=Number(String(value??'').replace(',','.'));
    if(!Number.isFinite(n))return null;
    const u=norm(unit);
    if(u==='кг'||u==='kg'||u==='л'||u==='l')return n*1000;
    if(u==='г'||u==='гр'||u==='g'||u==='мл'||u==='ml')return n;
    return null;
  }

  function packageMetric(sku){
    const t=norm(sku?.variant||'').replace(',','.');
    const m=t.match(/(\d+(?:\.\d+)?)\s*(кг|kg|гр|г|мл|ml|л|l)(?=$|[\s,;)/])/i);
    if(m){
      const metric=metricFromUnit(m[1],m[2]);
      if(metric!==null)return metric;
    }
    const vw=sku?.volume_weight;
    if(vw&&vw.value!==null&&vw.value!==undefined){
      const metric=metricFromUnit(vw.value,vw.unit);
      if(metric!==null)return metric;
    }
    return null;
  }

  function packageGroupForSku(sku){
    const canonical=String(sku?.facets?.package_group||'').trim();
    if(canonical)return canonical;
    const n=packageMetric(sku);
    if(n===null)return '';
    if(n<=50)return 'small';
    if(n>=100&&n<=1000)return 'medium';
    if(n>=5000)return 'large';
    return '';
  }

  function matchingSkusForPackage(p,groups){
    const rows=productSkus(p);
    if(!groups?.length)return rows;
    return rows.filter(s=>groups.includes(packageGroupForSku(s)));
  }

  function hasSkuForPackage(p,groups){
    return !groups?.length||matchingSkusForPackage(p,groups).length>0;
  }

  function skuInStock(s){
    if(typeof s?.facets?.in_stock==='boolean')return s.facets.in_stock;
    return s?.availability==='in_stock'
      &&s?.enabled!==false
      &&s?.commercial_status!=='paused'
      &&s?.offer_status!=='draft';
  }

  function displaySkuForPackage(p,groups){
    if(!groups?.length)return null;
    const matching=matchingSkusForPackage(p,groups);
    const current=BB610.displaySku(p.id);
    return matching.find(s=>s.id===current?.id&&BB610.canBuySku(s))||
      matching.find(s=>BB610.canBuySku(s))||
      matching.find(s=>skuInStock(s)&&BB610.hasPrice(s))||
      matching.find(s=>BB610.hasPrice(s))||
      matching.find(s=>s.id===current?.id)||
      matching[0]||
      null;
  }

  function hasStockForPackage(p,groups){
    const rows=matchingSkusForPackage(p,groups);
    if(groups?.length&&!rows.length)return false;
    return rows.some(s=>skuInStock(s));
  }

  function displayPriceForPackage(p,groups){
    if(!groups?.length)return BB610.displaySku(p.id)?.price??p.price;
    const s=displaySkuForPackage(p,groups);
    return s?.price??null;
  }

  function methodGroupsForRaw(raw){
    const value=norm(raw);
    const out=[];
    const isFoliar=value.includes('позакорен')||value.includes('листков')||value.includes('foliar');
    if(value.includes('фертигац')||value.includes('крапель')||value.includes('drip'))out.push('fertigation');
    if(isFoliar)out.push('foliar');
    else if(value.includes('коренев')||value.includes('під корін')||value.includes('root'))out.push('root');
    return out;
  }

  function methodGroupsFor(p){
    const canonical=facetList(p,'application_methods');
    if(canonical.length)return canonical;
    const raw=[
      ...(Array.isArray(p.applicationMethods)?p.applicationMethods:[]),
      ...(Array.isArray(p.application_methods)?p.application_methods:[])
    ];
    if(!raw.length)raw.push(...applicationTexts(p));
    return uniq(raw.flatMap(methodGroupsForRaw));
  }

  const categories=BB610_DATA_SOURCE.categories().filter(c=>c.enabled&&!(BB610.categoryHidden&&BB610.categoryHidden(c.id))).sort((a,b)=>(a.order||0)-(b.order||0));
  const nonContainerSource=source.filter(p=>categoryFor(p)!=='containers');
  const brands=uniq(source.map(brandFor)).sort(natural);
  const cultures=uniq(nonContainerSource.flatMap(culturesFor).filter(x=>x!=='all')).sort(natural);

  function optionCount(group,value){
    return source.filter(p=>{
      if(group==='category')return categoryMatches(p,value);
      if(group==='brand')return brandFor(p)===value;
      if(group==='culture')return categoryFor(p)!=='containers'&&cultureMatches(p,value);
      if(group==='packageGroup')return categoryFor(p)!=='containers'&&hasSkuForPackage(p,[value]);
      if(group==='methodGroup')return categoryFor(p)!=='containers'&&methodGroupsFor(p).includes(value);
      return false;
    }).length;
  }

  function facetSection(group,title,values,{open=true,limit=6}={}){
    if(!values.length)return '';
    const options=values.map((value,i)=>{
      const label=group==='category'?categoryName(value):value;
      return `<label class="facet-option${i>=limit?' is-extra':''}"><input type="checkbox" data-facet="${h(group)}" value="${h(value)}"><span class="facet-label">${h(label)}</span><span class="facet-count">${optionCount(group,value)}</span></label>`;
    }).join('');
    const more=values.length>limit?`<button class="facet-more" type="button" data-facet-more>Показати ще (${values.length-limit})</button>`:'';
    return `<details class="facet-section" ${open?'open':''}><summary>${h(title)}</summary><div class="facet-body" data-expanded="false">${options}${more}</div></details>`;
  }

  function buttonFacetSection(group,title,items,{open=true}={}){
    const buttons=items.map(item=>`
      <label class="facet-pill-option">
        <input type="checkbox" data-facet="${h(group)}" value="${h(item.id)}">
        <span class="facet-pill-main">${h(item.label)}</span>
        <span class="facet-pill-hint">${h(item.hint)}</span>
        <span class="facet-pill-count">${optionCount(group,item.id)}</span>
      </label>`).join('');
    return `<details class="facet-section facet-button-section" ${open?'open':''}><summary>${h(title)}</summary><div class="facet-pill-grid">${buttons}</div></details>`;
  }

  const categorySection=fixedCategory?'':facetSection('category','Категорія',categories.map(c=>c.id),{limit:8});
  aside.innerHTML=`
    <div class="filters-head"><div class="facet-head-copy"><b>Фільтр</b><span>підбір товарів</span></div><button class="facet-close" type="button" aria-label="Закрити фільтр">×</button></div>
    <div class="facet-search-wrap"><input class="facet-search" id="facet-q" type="search" placeholder="Пошук у каталозі" autocomplete="off"></div>
    ${categorySection}
    <div data-non-container-facet>${buttonFacetSection('packageGroup','Фасовка',packageGroups)}</div>
    <div data-non-container-facet>${buttonFacetSection('methodGroup','Спосіб застосування',methodGroups)}</div>
    <div data-non-container-facet>${facetSection('culture','Культура',cultures,{limit:7})}</div>
    ${facetSection('brand','Виробник',brands,{limit:9})}
    <div class="facet-stock" data-non-container-facet><label class="facet-option"><input id="facet-stock" type="checkbox"><span class="facet-label">Є в наявності</span></label></div>
    <button class="filter-reset" id="reset-filters" type="button">Скинути фільтри</button>`;

  const backdrop=document.createElement('div');
  backdrop.className='facet-backdrop';
  document.body.appendChild(backdrop);

  const chips=document.createElement('div');
  chips.className='active-filters';
  grid.parentNode.insertBefore(chips,grid);

  const q=document.getElementById('facet-q');
  const stock=document.getElementById('facet-stock');
  q.value=params.get('q')||'';

  if(initialCategory&&!fixedCategory){
    const box=[...aside.querySelectorAll('[data-facet="category"]')].find(x=>x.value===initialCategory);
    if(box)box.checked=true;
  }

  function selected(group){
    return [...aside.querySelectorAll(`[data-facet="${group}"]:checked`)].map(x=>x.value);
  }
  function matchesMulti(p,values,test){return !values.length||values.some(v=>test(p,v))}

  function filterState(){
    return {
      qq:norm(q.value),
      category:fixedCategory?[fixedCategory]:selected('category'),
      packageGroup:selected('packageGroup'),
      methodGroup:selected('methodGroup'),
      culture:selected('culture'),
      brand:selected('brand'),
      stock:stock.checked
    };
  }

  function matchesState(p,state,skip=''){
    if(state.qq&&!matchesSearch(p,state.qq))return false;
    if(skip!=='category'&&!matchesMulti(p,state.category,(x,v)=>categoryMatches(x,v)))return false;
    if(skip!=='packageGroup'&&state.packageGroup.length&&!hasSkuForPackage(p,state.packageGroup))return false;
    if(skip!=='methodGroup'&&!matchesMulti(p,state.methodGroup,(x,v)=>methodGroupsFor(x).includes(v)))return false;
    if(skip!=='culture'&&!matchesMulti(p,state.culture,(x,v)=>cultureMatches(x,v)))return false;
    if(skip!=='brand'&&!matchesMulti(p,state.brand,(x,v)=>brandFor(x)===v))return false;
    if(
      (state.packageGroup.length||state.methodGroup.length||state.culture.length)
      &&categoryFor(p)==='containers'
    )return false;
    if(state.stock&&!hasStockForPackage(p,state.packageGroup))return false;
    return true;
  }

  function stateWithFacet(state,group,value){
    const probe={...state};
    if(group==='category')probe.category=[value];
    else if(group==='brand')probe.brand=[value];
    else if(group==='culture')probe.culture=[value];
    else if(group==='packageGroup')probe.packageGroup=[value];
    else if(group==='methodGroup')probe.methodGroup=[value];
    return probe;
  }

  function dynamicFacetCount(group,value){
    const probe=stateWithFacet(filterState(),group,value);
    return source.filter(p=>matchesState(p,probe)).length;
  }

  function applyFilters(list){
    const state=filterState();
    return list.filter(p=>matchesState(p,state));
  }

  function chipData(){
    const out=[];
    if(q.value.trim())out.push({group:'q',value:q.value,label:`Пошук: ${q.value}`});
    if(!fixedCategory)selected('category').forEach(v=>out.push({group:'category',value:v,label:categoryName(v)}));
    selected('packageGroup').forEach(v=>out.push({group:'packageGroup',value:v,label:'Фасовка: '+(packageGroups.find(x=>x.id===v)?.label||v)}));
    selected('methodGroup').forEach(v=>out.push({group:'methodGroup',value:v,label:(methodGroups.find(x=>x.id===v)?.label||v)}));
    selected('culture').forEach(v=>out.push({group:'culture',value:v,label:v}));
    selected('brand').forEach(v=>out.push({group:'brand',value:v,label:v}));
    if(stock.checked)out.push({group:'stock',value:'1',label:'Є в наявності'});
    return out;
  }

  function renderChips(){
    const data=chipData();
    chips.innerHTML=data.map(x=>`<button class="active-filter-chip" type="button" data-chip-group="${h(x.group)}" data-chip-value="${h(encodeURIComponent(x.value))}">${h(x.label)}</button>`).join('');
    chips.querySelectorAll('.active-filter-chip').forEach(btn=>btn.onclick=()=>{
      const group=btn.dataset.chipGroup,value=decodeURIComponent(btn.dataset.chipValue||'');
      if(group==='q')q.value='';
      else if(group==='stock')stock.checked=false;
      else [...aside.querySelectorAll(`[data-facet="${group}"]`)].forEach(x=>{if(x.value===value)x.checked=false});
      render();
    });
  }

  function syncContainerFacetMode(){
    const cats=filterState().category;
    const onlyContainers=cats.length===1&&cats[0]==='containers';
    aside.querySelectorAll('[data-non-container-facet]').forEach(x=>x.hidden=onlyContainers);

    if(onlyContainers){
      aside.querySelectorAll('[data-facet="culture"],[data-facet="packageGroup"],[data-facet="methodGroup"]').forEach(x=>x.checked=false);
      stock.checked=false;
    }

    const syncFacet=(group,rowSelector,badgeSelector)=>{
      aside.querySelectorAll(`[data-facet="${group}"]`).forEach(input=>{
        const n=dynamicFacetCount(group,input.value);
        const row=input.closest(rowSelector);
        const badge=row?.querySelector(badgeSelector);
        if(badge)badge.textContent=n;
        if(row)row.hidden=!input.checked&&n===0;
      });
    };

    if(!fixedCategory)syncFacet('category','.facet-option','.facet-count');
    syncFacet('brand','.facet-option','.facet-count');
    syncFacet('culture','.facet-option','.facet-count');
    syncFacet('packageGroup','.facet-pill-option','.facet-pill-count');
    syncFacet('methodGroup','.facet-pill-option','.facet-pill-count');
  }

  function containerVolume(p){
    const values=productSkus(p).map(s=>{
      const a=s?.attributes||{};
      const raw=Number(a.volume_l??s?.volume_weight?.value??s?.package_value);
      return Number.isFinite(raw)?raw:NaN;
    }).filter(Number.isFinite);
    if(values.length)return Math.min(...values);
    const m=String(p?.name||'').replace(',','.').match(/(\d+(?:\.\d+)?)\s*л\b/i);
    return m?Number(m[1]):Number.POSITIVE_INFINITY;
  }

  function containerFamilyKind(p){
    const name=norm(p?.name||'');
    // Support items must never interrupt the core growing-container sequence.
    if(
      name.includes('кліпс')||name.includes('анкер')||name.includes('лізиметр')||
      name.includes('скоб')||name.includes('заглушк')||name.includes('кришк')||
      name.includes('охолоджуваль')||name.includes('касет')
    )return 'support';
    if(name.includes('контейнер для транспортування')||name.includes('cold storage bin'))return 'logistics';
    if(name.includes('основа'))return 'base';
    if(name.includes('мішок'))return 'grow-bag';
    if(name.includes('жолоб'))return 'trough';
    if(name.includes('long-cane'))return 'long-cane';
    if(name.includes('збором дренажу'))return 'drainage';
    if(name.includes('zephyr'))return 'zephyr';
    if(name.includes('u-паз'))return name.includes('квадрат')?'square-u':'round-u';
    if(name.includes('квадрат'))return 'square-standard';
    if(name.includes('кругл'))return 'round-standard';
    if(name.includes('горщик'))return 'pot-other';
    return 'other';
  }

  function containerFamilyRank(p,sectionId=''){
    const kind=containerFamilyKind(p);
    const orders={
      blueberry:[
        'round-standard','round-u','square-standard','square-u','zephyr','drainage',
        'pot-other','long-cane','grow-bag','trough','base','logistics','support','other'
      ],
      rubus:[
        'square-standard','long-cane','drainage','pot-other',
        'logistics','grow-bag','base','support','other'
      ],
      strawberry:['trough','grow-bag','base','drainage','pot-other','support','other'],
      vegetable:['pot-other','drainage','grow-bag','base','trough','support','logistics','other'],
      universal:[
        'round-standard','square-standard','pot-other','drainage',
        'grow-bag','base','trough','support','logistics','other'
      ],
      accessories:['grow-bag','base','trough','support','logistics','drainage','other'],
    };
    const order=orders[sectionId]||orders.universal;
    const index=order.indexOf(kind);
    return index<0?order.length:index;
  }

  function containerLogicalSort(a,b,sectionId=''){
    const family=containerFamilyRank(a,sectionId)-containerFamilyRank(b,sectionId);
    if(family)return family;
    const volume=containerVolume(a)-containerVolume(b);
    if(Number.isFinite(volume)&&volume)return volume;
    return natural(String(a.name||''),String(b.name||''));
  }

  function renderCards(list,state){
    const isContainerView=state.category.length===1&&state.category[0]==='containers';
    const plantlogic=list.filter(p=>norm(brandFor(p))==='plantlogic');
    const withSections=plantlogic.filter(p=>plantlogicSectionsFor(p).length);
    if(!isContainerView||!withSections.length){
      grid.classList.remove('plantlogic-sectioned-grid');
      return list.map(p=>BB610.cardV2(p,displaySkuForPackage(p,state.packageGroup))).join('');
    }

    grid.classList.add('plantlogic-sectioned-grid');
    const chunks=[];
    const shown=new Set();
    plantlogicSectionOrder.forEach(section=>{
      const rows=list.filter(p=>norm(brandFor(p))==='plantlogic'&&plantlogicSectionsFor(p).includes(section.id)).sort((a,b)=>containerLogicalSort(a,b,section.id));
      if(!rows.length)return;
      rows.forEach(p=>shown.add(p.id));
      const sectionImage=rows.map(plantlogicCardImage).find(Boolean)||'';
      const cultureImage=String(section.cultureImage||'').trim();
      chunks.push(`<section class="plantlogic-catalog-block" data-plantlogic-section="${h(section.id)}">
        <div class="plantlogic-catalog-block-head">
          <div class="plantlogic-catalog-block-copy">
            <span class="plantlogic-catalog-block-kicker">${h(section.subtitle||'Plantlogic')}</span>
            <h2>${h(section.label)}</h2>
          </div>
          <div class="plantlogic-catalog-block-meta">${rows.length} ${rows.length===1?'модель':'моделей'}</div>
          ${(cultureImage||sectionImage)?`<div class="plantlogic-catalog-block-visual" aria-hidden="true">
            ${cultureImage?`<img class="plantlogic-catalog-culture-image" src="${h(cultureImage)}" alt="">`:''}
            ${sectionImage?`<img class="plantlogic-catalog-product-image" src="${h(sectionImage)}" alt="">`:''}
          </div>`:''}
        </div>
        <div class="products-grid plantlogic-products-grid">${rows.map(p=>BB610.cardV2(plantlogicCardForSection(p,section),displaySkuForPackage(p,state.packageGroup))).join('')}</div>
      </section>`);
    });

    const remainder=list.filter(p=>norm(brandFor(p))!=='plantlogic');
    if(remainder.length){
      chunks.push(`<section class="plantlogic-catalog-block plantlogic-catalog-other">
        <div class="plantlogic-catalog-block-head"><h2>Інші горщики</h2><span>${remainder.length} моделей</span></div>
        <div class="products-grid plantlogic-products-grid">${remainder.map(p=>BB610.cardV2(p,displaySkuForPackage(p,state.packageGroup))).join('')}</div>
      </section>`);
    }
    return chunks.join('');
  }

  function render(){
    syncContainerFacetMode();
    const state=filterState();
    let all=applyFilters([...source]);
    if(sort.value==='default')all.sort((a,b)=>{
      const diff=merchandisingScore(b,state)-merchandisingScore(a,state);
      return diff||natural(String(a.name||''),String(b.name||''));
    });
    if(sort.value==='price-asc')all.sort((a,b)=>{const ap=displayPriceForPackage(a,state.packageGroup),bp=displayPriceForPackage(b,state.packageGroup);return (ap==null?Infinity:ap)-(bp==null?Infinity:bp)});
    if(sort.value==='price-desc')all.sort((a,b)=>{const ap=displayPriceForPackage(a,state.packageGroup),bp=displayPriceForPackage(b,state.packageGroup);return (bp==null?-Infinity:bp)-(ap==null?-Infinity:ap)});
    if(sort.value==='name')all.sort((a,b)=>a.name.localeCompare(b.name,'uk'));
    const sectionedContainers=state.category.length===1&&state.category[0]==='containers'
      &&all.some(p=>norm(brandFor(p))==='plantlogic'&&plantlogicSectionsFor(p).length);
    const visibleCount=sectionedContainers
      ?all.filter(p=>norm(brandFor(p))!=='plantlogic'||plantlogicSectionsFor(p).length).length
      :all.length;
    count.textContent=`${visibleCount} товарів`;
    grid.innerHTML=renderCards(all,state);
    if(fixedCategoryProductLinks.size){
      grid.querySelectorAll('article[data-product-id][data-display-sku]').forEach(card=>{
        const path=fixedCategoryProductLinks.get(card.dataset.productId);
        if(!path)return;
        const sku=card.dataset.displaySku;
        const href=path+(sku?'?'+new URLSearchParams({sku}).toString():'');
        card.querySelectorAll('a[data-select-product]').forEach(a=>a.setAttribute('href',href));
      });
    }
    empty.style.display=visibleCount?'none':'block';
    BB610.bindCards(grid);
    renderChips();
    scheduleListTracking(all,state);
  }

  let listTrackTimer=null;
  function scheduleListTracking(list,state){
    clearTimeout(listTrackTimer);
    listTrackTimer=setTimeout(()=>{
      const listId=state.category.length===1?'category-'+state.category[0]:'catalog';
      const listName=state.category.length===1?categoryName(state.category[0]):'Каталог';
      BB610.trackList(list.slice(0,24),listId,listName);
    },300);
  }

  aside.querySelectorAll('[data-facet]').forEach(el=>el.addEventListener('change',render));
  q.addEventListener('input',render);
  stock.addEventListener('change',render);
  sort.addEventListener('change',render);

  aside.querySelectorAll('[data-facet-more]').forEach(btn=>btn.onclick=()=>{
    const body=btn.closest('.facet-body');
    const expanded=body.dataset.expanded==='true';
    body.dataset.expanded=expanded?'false':'true';
    btn.textContent=expanded?`Показати ще (${body.querySelectorAll('.is-extra').length})`:'Показати менше';
  });

  document.getElementById('reset-filters').onclick=()=>{
    q.value='';stock.checked=false;sort.value='default';
    aside.querySelectorAll('[data-facet]').forEach(x=>x.checked=false);
    if(!fixedCategory)history.replaceState(null,'',location.pathname.endsWith('catalog.html')?'catalog.html':location.pathname);
    render();
  };

  const mobileBtn=document.querySelector('[data-mobile-filter]');
  const closeBtn=aside.querySelector('.facet-close');
  const openMobile=()=>{aside.classList.add('open');backdrop.classList.add('show');document.body.classList.add('facets-open')};
  const closeMobile=()=>{aside.classList.remove('open');backdrop.classList.remove('show');document.body.classList.remove('facets-open')};
  if(mobileBtn)mobileBtn.onclick=openMobile;
  closeBtn.onclick=closeMobile;
  backdrop.onclick=closeMobile;
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMobile()});

  render();
});
