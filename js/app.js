const BB610 = (() => {
  const LS={cart:'bb610_market_cart_v2',fav:'bb610_market_fav',compare:'bb610_market_compare'};
  const C=()=>BB610_DATA_SOURCE.catalog();
  const money=n=>n!==null&&n!==undefined&&Number.isFinite(Number(n))?new Intl.NumberFormat('uk-UA').format(Number(n))+' грн':'Ціна уточнюється';
  const get=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}};
  const set=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  const HIDDEN_STOREFRONT_CATEGORIES=new Set(['protection']);
  const categoryHidden=id=>HIDDEN_STOREFRONT_CATEGORIES.has(String(id||'').trim().toLowerCase());
  const v5Mode=()=>String(window.BB610_DATA_SOURCE?.mode||'').startsWith('bb610-product-master-v5');
  const v5Requested=()=>true;
  const rawProducts=()=>BB610_DATA_SOURCE.products().filter(p=>!categoryHidden(p.category_id||p.category));
  const storefrontName=p=>{
    const name=String(p?.name||'').replace(/\s+/g,' ').trim();
    return (p?.category_id||p?.category)==='containers'
      ?name.replace(/\s*[—-]\s*арт\.?\s*\d+\s*$/i,'').trim()
      :name;
  };
  const fallbackImage=category=>category==='containers'
    ?'assets/img/product-container.svg'
    :(category==='biostimulation'?'assets/img/product-biostim.svg':'assets/img/product-npk.svg');
  const GENERIC_PRODUCT_IMAGES=new Set([
    'assets/img/product-npk.svg',
    'assets/img/product-master.svg',
    'assets/img/product-plantafol.svg',
    'assets/img/product-megafol.svg',
    'assets/img/product-biostim.svg',
    'assets/img/product-container.svg',
    'assets/img/product-container45.svg',
    'assets/img/product-protection.svg',
  ]);
  const imageValue=image=>{
    if(typeof image==='string')return image.trim();
    if(image&&typeof image==='object')return String(image.local||image.url||image.src||'').trim();
    return '';
  };
  const normalizedImagePath=image=>imageValue(image)
    .replace(/^https?:\/\/[^/]+\//i,'')
    .split(/[?#]/,1)[0]
    .replace(/^\/+/, '');
  const isFallbackImage=image=>GENERIC_PRODUCT_IMAGES.has(normalizedImagePath(image));
  const mediaPackKey=value=>{
    let s=String(value||'').toLowerCase().replace(',','.').trim();
    s=s.replace(/літрів|літра|літр|литров|литра|литр/g,'л')
      .replace(/мілілітрів|мілілітра|мілілітр|миллилитров|миллилитра|миллилитр/g,'мл')
      .replace(/кілограмів|кілограма|кілограм|килограммов|килограмма|килограмм/g,'кг')
      .replace(/грамів|грама|грам|граммов|грамма/g,'г')
      .replace(/\bml\b/g,'мл').replace(/\bkg\b/g,'кг').replace(/\bl\b/g,'л').replace(/\bg\b/g,'г')
      .replace(/\s+/g,'');
    return s.replace(/[^0-9a-zа-яіїєґ.+-]/g,'');
  };
  const mediaPackMetric=value=>{
    const s=String(value||'').toLowerCase().replace(',','.').replace(/\s+/g,' ');
    const m=s.match(/(\d+(?:\.\d+)?)\s*(кг|kg|г|гр|g|л|l|мл|ml)\b/i);
    if(!m)return '';
    const n=Number(m[1]);
    if(!Number.isFinite(n))return '';
    const u=m[2].toLowerCase();
    if(u==='кг'||u==='kg')return 'm:'+String(Math.round(n*1000000)/1000);
    if(u==='г'||u==='гр'||u==='g')return 'm:'+String(Math.round(n*1000)/1000);
    if(u==='л'||u==='l')return 'v:'+String(Math.round(n*1000000)/1000);
    if(u==='мл'||u==='ml')return 'v:'+String(Math.round(n*1000)/1000);
    return '';
  };
  const approvedSkuImage=(p,s=null)=>{
    if(v5Mode())return '';
    const rows=[];
    const canonical=BB610_DATA_SOURCE.staticProductMedia?.(p?.id)||null;
    [p,canonical].filter(Boolean).forEach(source=>{
      if(Array.isArray(source?.variants))rows.push(...source.variants.filter(x=>x&&typeof x==='object'));
      if(Array.isArray(source?.sku_photo))rows.push(...source.sku_photo.filter(x=>x&&typeof x==='object'));
      if(Array.isArray(source?.product_card_v2?.sku_photo))rows.push(...source.product_card_v2.sku_photo.filter(x=>x&&typeof x==='object'));
    });
    const usable=row=>{
      const src=imageValue(row?.image||row?.image_url);
      return src&&!isFallbackImage(src)?src:'';
    };
    const sid=String(s?.id||s?.sku||'').trim();
    if(sid){
      const exact=rows.find(row=>[row?.sku,row?.id].some(v=>String(v||'').trim()===sid)&&usable(row));
      if(exact)return usable(exact);
    }
    const rawPack=s?.variant||s?.package||s?.label;
    const wanted=mediaPackKey(rawPack);
    if(wanted){
      const matched=rows.find(row=>mediaPackKey(row?.label||row?.variant||row?.package)===wanted&&usable(row));
      if(matched)return usable(matched);
    }
    const wantedMetric=mediaPackMetric(rawPack);
    if(wantedMetric){
      const metricMatched=rows.find(row=>mediaPackMetric(row?.label||row?.variant||row?.package)===wantedMetric&&usable(row));
      if(metricMatched)return usable(metricMatched);
    }
    return '';
  };
  const packageMediaRequired=(p,s=null)=>{
    if(v5Mode())return false;
    if(!s)return false;
    const canonical=BB610_DATA_SOURCE.staticProductMedia?.(p?.id)||null;
    const rows=[];
    [p,canonical].filter(Boolean).forEach(source=>{
      if(Array.isArray(source?.variants))rows.push(...source.variants.filter(x=>x&&typeof x==='object'));
      if(Array.isArray(source?.sku_photo))rows.push(...source.sku_photo.filter(x=>x&&typeof x==='object'));
      if(Array.isArray(source?.product_card_v2?.sku_photo))rows.push(...source.product_card_v2.sku_photo.filter(x=>x&&typeof x==='object'));
    });
    const packs=new Set(rows.map(row=>{
      const raw=row?.label||row?.variant||row?.package;
      return mediaPackMetric(raw)||mediaPackKey(raw);
    }).filter(Boolean));
    return packs.size>1;
  };
  const firstRealImage=list=>(Array.isArray(list)?list:[]).map(imageValue).find(src=>src&&!isFallbackImage(src))||'';
  const productImage=(p,s=null)=>{
    const categoryId=p?.category_id||p?.category||'';
    if(v5Mode()){
      const skuImage=imageValue(s?.image);
      if(skuImage&&!isFallbackImage(skuImage))return skuImage;
      const skuGallery=firstRealImage(s?.gallery);
      if(skuGallery)return skuGallery;
      const baseImage=imageValue(p?.image);
      if(baseImage&&!isFallbackImage(baseImage))return baseImage;
      const galleryImage=firstRealImage(p?.gallery);
      if(galleryImage)return galleryImage;
      return fallbackImage(categoryId);
    }
    const selectedPack=s?.variant||s?.package||s?.label;
    const approved=approvedSkuImage(p,s);
    if(approved)return approved;
    const packageImage=imageForPackage(p?.id,selectedPack);
    if(packageImage)return packageImage;
    const skuImage=imageValue(s?.image);
    if(skuImage&&!isFallbackImage(skuImage))return skuImage;
    const skuGallery=firstRealImage(s?.gallery);
    if(skuGallery)return skuGallery;
    const path=String(globalThis.location?.pathname||'').toLowerCase();
    const strictPackageContext=/\/product\.html$/.test(path)||/\/products\/[^/]+\/?$/.test(path);
    if(strictPackageContext&&packageMediaRequired(p,s))return fallbackImage(categoryId);
    const baseImage=imageValue(p?.image);
    if(baseImage&&!isFallbackImage(baseImage))return baseImage;
    const galleryImage=firstRealImage(p?.gallery);
    if(galleryImage)return galleryImage;
    const canonical=BB610_DATA_SOURCE.staticProductMedia?.(p?.id)||null;
    const canonicalImage=imageValue(canonical?.image);
    if(canonicalImage&&!isFallbackImage(canonicalImage))return canonicalImage;
    const canonicalGallery=firstRealImage(canonical?.gallery);
    if(canonicalGallery)return canonicalGallery;
    return fallbackImage(categoryId);
  };
  const compactText=v=>String(v||'').replace(/\s+/g,' ').trim();
  const skuName=(p,s=null)=>{
    const explicit=compactText(s?.canonical_title||s?.attributes?.canonical_title);
    if(explicit)return explicit;
    const base=compactText(storefrontName(p));
    if(!v5Mode())return base;
    const pack=compactText(s?.variant||s?.package||s?.label);
    if(!pack)return base;
    return base.endsWith(`, ${pack}`)?base:`${base}, ${pack}`;
  };
  const cardTitle=(p,s=null)=>v5Mode()
    ?skuName(p,s)
    :(compactText(p.name).split(/,\s+/)[0]||compactText(p.name));
  const cardSummary=p=>{
    const candidates=[p.shortDescription,p.productType,p.manufacturerUse,(p.purposes||[]).join(' · ')];
    const name=compactText(p.name).toLowerCase();
    return candidates.map(compactText).find(x=>x&&x.toLowerCase()!==name)||'';
  };
  const sku=id=>BB610_DATA_SOURCE.sku(id);
  const defaultSku=id=>BB610_DATA_SOURCE.defaultSku(id);
  const productSkus=id=>BB610_DATA_SOURCE.skusForProduct(id)||[];
  const skuPackValues=s=>{
    const out=[s?.variant,s?.package,s?.label].map(x=>String(x||'').trim()).filter(Boolean);
    const vw=s?.volume_weight;
    if(vw&&vw.value!==null&&vw.value!==undefined&&String(vw.unit||'').trim())out.push(String(vw.value)+' '+String(vw.unit));
    return [...new Set(out)];
  };
  const sameSkuPackage=(wanted,s)=>{
    const wk=mediaPackKey(wanted),wm=mediaPackMetric(wanted);
    if(!wk&&!wm)return false;
    return skuPackValues(s).some(raw=>(wk&&mediaPackKey(raw)===wk)||(wm&&mediaPackMetric(raw)===wm));
  };
  const hasPrice=s=>!!s&&s.price!==null&&s.price!==undefined&&Number.isFinite(Number(s.price));
  const isCommercialActive=s=>!!s&&(s.commercial_status==='active'||s.offer_status==='active');
  const isPriceRequestSku=s=>!!s&&(s.price_request===true||s.commercial_status==='request-price'||s.offer_status==='request-price');
  const canBuySku=s=>!!s&&hasPrice(s)&&!isPriceRequestSku(s)&&s.availability!=='out_of_stock';
  const priceTiers=s=>(Array.isArray(s?.price_tiers)?s.price_tiers:[])
    .map(x=>({min_qty:Math.max(1,Number(x?.min_qty||1)),max_qty:x?.max_qty===null||x?.max_qty===undefined?null:Number(x.max_qty),unit_price:Number(x?.unit_price),currency:x?.currency||s?.currency||'UAH'}))
    .filter(x=>Number.isFinite(x.unit_price)&&Number.isFinite(x.min_qty))
    .sort((a,b)=>a.min_qty-b.min_qty);
  function priceForQty(s,quantity=1){
    if(!s)return null;
    const qty=Math.max(1,Math.floor(Number(quantity)||1));
    const tiers=priceTiers(s);
    const tier=[...tiers].reverse().find(x=>qty>=x.min_qty&&(x.max_qty===null||qty<=x.max_qty));
    if(tier)return tier.unit_price;
    return s.price===null||s.price===undefined||!Number.isFinite(Number(s.price))?null:Number(s.price);
  }
  function lowestTierPrice(s){
    const values=priceTiers(s).map(x=>x.unit_price).filter(Number.isFinite);
    return values.length?Math.min(...values):priceForQty(s,1);
  }
  function skuForPackage(productId,wanted,preferredId=''){
    const rows=productSkus(productId).filter(s=>sameSkuPackage(wanted,s));
    if(!rows.length)return null;
    const preferred=String(preferredId||'').trim();
    return rows.find(s=>preferred&&String(s?.id||s?.sku||'')===preferred&&canBuySku(s))||
      rows.find(s=>canBuySku(s))||
      rows.find(s=>hasPrice(s)&&isCommercialActive(s))||
      rows.find(s=>hasPrice(s))||
      rows.find(s=>s?.organic_planet_photo&&imageValue(s?.image))||
      rows.find(s=>imageValue(s?.image))||
      rows.find(s=>preferred&&String(s?.id||s?.sku||'')===preferred)||
      rows[0]||
      null;
  }
  function imageForPackage(productId,wanted){
    const rows=productSkus(productId).filter(s=>sameSkuPackage(wanted,s));
    if(!rows.length)return '';
    const real=s=>{
      const src=imageValue(s?.image);
      return src&&!isFallbackImage(src)?src:'';
    };
    const approved=rows.find(s=>s?.organic_planet_photo&&real(s));
    if(approved)return real(approved);
    const images=[...new Set(rows.map(real).filter(Boolean))];
    if(images.length===1)return images[0];
    const active=rows.find(s=>isCommercialActive(s)&&real(s));
    if(active)return real(active);
    return images[0]||'';
  }
  function displaySku(productId){
    const d=defaultSku(productId);
    if(hasPrice(d))return d;
    const all=productSkus(productId);
    return all.find(s=>hasPrice(s)&&isCommercialActive(s))||
      all.find(s=>hasPrice(s))||
      d||
      all[0]||
      null;
  }
  function publicStockLabel(s){
    if(!s)return '';
    if(s.availability==='in_stock')return 'В наявності';
    if(s.availability==='out_of_stock')return 'Немає в наявності';
    if(s.availability==='preorder')return 'Передзамовлення';
    if(s.availability==='backorder')return 'Під замовлення';
    const label=String(s.stock_label||'').trim();
    if(!label||/уточню|невідом|unknown|bb610/i.test(label))return '';
    return label;
  }
  const view=p=>{const s=displaySku(p.id),categoryId=p.category_id||p.category||'';return {...p,name:storefrontName(p),officialName:p.official_name,category:categoryId,categoryLabel:C().categories.find(c=>c.id===categoryId)?.short_name||categoryId||'Каталог',manufacturer:p.manufacturer,country:p.country,npk:p.npk,activeIngredient:p.active_ingredient,composition:p.composition||[],cultures:p.cultures||[],purposes:p.purposes||[],manufacturerUse:p.manufacturer_use,application:p.application,rate:p.rate,restrictions:p.restrictions,target:p.target,waitingPeriod:p.waiting_period,hazardClass:p.hazard_class,registration:p.registration,factoryPacks:p.factory_packs||[],documents:p.documents||[],instruction:(p.documents&&p.documents[0]?.title)||'Джерело технічних даних',source:p.source?.title||'',sourceUrl:p.source?.url||'',verifiedAt:p.verification?.verifiedAt||'',verified:!!p.verification,shortDescription:p.short_description||'',productType:p.product_type||'',image:productImage(p,s),gallery:p.gallery||[],sku:s?.id||null,pack:s?.variant||'',price:s?.price??null,currency:s?.currency||'UAH',unit:s?.volume_weight?.unit||'шт',unitQty:s?.volume_weight?.value||1,stockStatus:s?.availability||'unknown',stockLabel:publicStockLabel(s),shipping:s?.shipping||[],supplier:s?.supplier||'',importer:s?.importer||'',packer:s?.packer||'',sizes:productSkus(p.id).map(x=>({id:x.id,label:x.variant,price:x.price,qty:x.volume_weight?.value,unit:x.volume_weight?.unit,status:x.offer_status,commercialStatus:x.commercial_status||'not-configured',priceRequest:isPriceRequestSku(x),marketTest:!!x.market_test,stockLabel:publicStockLabel(x),availability:x.availability||'unknown',packSourceStatus:x.pack_source_status||'unknown',attributes:x.attributes||{}}))}};
  const products=()=>rawProducts().map(view);
  const byId=id=>{const p=BB610_DATA_SOURCE.product(id);if(p)return categoryHidden(p.category_id||p.category)?null:view(p);const s=sku(id);if(!s)return null;const owner=BB610_DATA_SOURCE.product(s.product_id);return owner&&!categoryHidden(owner.category_id||owner.category)?view(owner):null};
  function commerceItem(s,quantity=1){if(!s)return null;const p=BB610_DATA_SOURCE.product(s.product_id);const categoryId=p?.category_id||p?.category||'';const qty=Math.max(1,Number(quantity)||1);const item={item_id:s.id,item_name:skuName(p,s)||p?.name||s.product_id||s.id,item_brand:p?.brand||'',item_category:C().categories.find(c=>c.id===categoryId)?.name||categoryId,item_variant:s.variant,quantity:qty,currency:s.currency||'UAH'};const unit=priceForQty(s,qty);if(unit!==null)item.price=unit;return item}
  function pushEvent(event,payload={}){if(window.BB610Analytics?.push)return window.BB610Analytics.push(event,payload);window.dataLayer=window.dataLayer||[];if(payload.ecommerce)window.dataLayer.push({ecommerce:null});const data={event,...payload};window.dataLayer.push(data);document.dispatchEvent(new CustomEvent('bb610:ecommerce',{detail:data}));return null;}
  function trackList(list,listId='catalog',listName='Каталог'){const items=list.map((p,i)=>{const s=displaySku(p.id);return s?{...commerceItem(s,1),index:i+1,item_list_id:listId,item_list_name:listName}:null}).filter(Boolean);if(items.length)pushEvent('view_item_list',{ecommerce:{item_list_id:listId,item_list_name:listName,items}})}
  function trackSelect(productId,listId='catalog',listName='Каталог',skuId=null){const s=(skuId&&sku(skuId))||displaySku(productId);if(s)pushEvent('select_item',{ecommerce:{item_list_id:listId,item_list_name:listName,items:[commerceItem(s,1)]}})}
  function unitPrice(p,price=p.price,qty=p.unitQty){if(price==null||!Number.isFinite(Number(price))||!qty)return '';const val=Number(price)/qty;return `${money(Math.round(val))} / ${p.unit}`}
  function cartNotice(){
    const cart=get(LS.cart,[]),items=cart.map(x=>({row:x,sku:sku(x.sku)})).filter(x=>x.sku);
    const count=items.reduce((n,x)=>n+Number(x.row.qty||0),0);
    const allPriced=items.length&&items.every(x=>priceForQty(x.sku,x.row.qty)!=null);
    const total=items.reduce((sum,x)=>{const unit=priceForQty(x.sku,x.row.qty);return sum+(unit==null?0:unit*Number(x.row.qty||0))},0);
    let box=document.querySelector('.cart-added-notice');
    if(!box){box=document.createElement('div');box.className='cart-added-notice';Object.assign(box.style,{position:'fixed',right:'16px',bottom:'16px',width:'min(390px,calc(100vw - 32px))',background:'#171d21',color:'#fff',padding:'16px',borderRadius:'14px',zIndex:120,boxShadow:'0 18px 48px #0008',border:'1px solid #30383e'});document.body.appendChild(box)}
    box.innerHTML=`<div style="display:flex;gap:12px;align-items:flex-start;justify-content:space-between"><div><b style="display:block;font-size:17px;margin-bottom:4px">Додано до кошика</b><span style="color:#c8d0d5">${count} ${count===1?'товар':'товари'} · ${allPriced?money(total):'сума уточнюється'}</span></div><button type="button" data-cart-close aria-label="Закрити" style="border:0;background:transparent;color:#fff;font-size:24px;line-height:1;cursor:pointer">×</button></div><a href="checkout.html" class="btn" style="display:block;text-align:center;margin-top:14px">ОФОРМИТИ ЗАМОВЛЕННЯ</a><div style="display:flex;justify-content:space-between;gap:12px;margin-top:10px"><a href="cart.html" style="color:#f0b24c;font-weight:700">Переглянути кошик</a><button type="button" data-cart-close style="border:0;background:transparent;color:#c8d0d5;cursor:pointer;padding:0">Продовжити покупки</button></div>`;
    box.querySelectorAll('[data-cart-close]').forEach(x=>x.onclick=()=>box.remove());
    clearTimeout(box._x);box._x=setTimeout(()=>box.remove(),10000);
  }
  function addCart(id,qty=1){let s=sku(id);if(!s){const p=BB610_DATA_SOURCE.product(id);s=p?displaySku(p.id):null}if(!s||!canBuySku(s)){toast('Цей варіант зараз недоступний для замовлення');return false}const cart=get(LS.cart,[]);const row=cart.find(x=>x.sku===s.id);if(row)row.qty+=qty;else cart.push({sku:s.id,qty});set(LS.cart,cart);updateBadges();pushEvent('add_to_cart',{ecommerce:{currency:s.currency||'UAH',items:[commerceItem(s,qty)]}});cartNotice();return true}
  function toggleArray(key,id,max){let arr=get(key,[]);arr=arr.includes(id)?arr.filter(x=>x!==id):[...arr,id];if(max&&arr.length>max){toast(`Максимум ${max} товари`);return false}set(key,arr);updateBadges();updateCompareBar();return arr.includes(id)}
  const toggleFav=id=>toggleArray(LS.fav,id); const toggleCompare=id=>toggleArray(LS.compare,id,4);
  function updateBadges(){const cart=get(LS.cart,[]).reduce((s,x)=>s+x.qty,0),fav=get(LS.fav,[]).length,cmp=get(LS.compare,[]).length;document.querySelectorAll('[data-count=cart]').forEach(e=>e.textContent=cart);document.querySelectorAll('[data-count=fav]').forEach(e=>e.textContent=fav);document.querySelectorAll('[data-count=compare]').forEach(e=>e.textContent=cmp)}
  function toast(msg){let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';Object.assign(t.style,{position:'fixed',right:'18px',bottom:'18px',background:'#f0b24c',color:'#111',padding:'12px 16px',borderRadius:'10px',fontWeight:'800',zIndex:100,boxShadow:'0 10px 30px #0008'});document.body.appendChild(t)}t.textContent=msg;t.style.display='block';clearTimeout(t._x);t._x=setTimeout(()=>t.style.display='none',1800)}
  function productUrl(p,s=null){
    const productId=String(p?.id||s?.product_id||'').trim();
    const skuId=String(s?.id||s?.sku||'').trim();
    if(!productId)return 'catalog.html';
    // Verified canonical PlantLogic product pages only; preserve existing URLs for all other products and unknown SKUs.
    const potSeoRoutes={"plantlogic-blueberry-square-20l-1309020":{"path":"/products/plantlogic-blueberry-square-20l-1309020/","skus":["PL-BB-1309020-BK"]},"plantlogic-blueberry-round-20l-1308020":{"path":"/products/plantlogic-blueberry-round-20l-1308020/","skus":["PL-BB-1308020-BK"]},"plantlogic-blueberry-zephyr-v2-25l-1301144":{"path":"/products/plantlogic-blueberry-zephyr-v2-25l-1301144/","skus":["PL-BB-1301144-BK"]},"plantlogic-blueberry-square-25l-u-grooves-1309026":{"path":"/products/plantlogic-blueberry-square-25l-u-grooves-1309026/","skus":["PL-BB-1309026-BK"]},"plantlogic-blueberry-square-25l-1309025":{"path":"/products/plantlogic-blueberry-square-25l-1309025/","skus":["PL-BB-1309025-BK"]},"plantlogic-blueberry-round-25l-u-grooves-1308026":{"path":"/products/plantlogic-blueberry-round-25l-u-grooves-1308026/","skus":["PL-BB-1308026-BK"]},"plantlogic-25l-round-drainage-1304125":{"path":"/products/plantlogic-25l-round-drainage-1304125/","skus":["PL-1304125-BK","PL-1304125-WH","PL-1304125-TC"]},"plantlogic-blueberry-round-25l-drainage-short-legs-1303125":{"path":"/products/plantlogic-blueberry-round-25l-drainage-short-legs-1303125/","skus":["PL-BB-1303125-BK"]},"blueberry-round-short-legs-pot":{"path":"/products/blueberry-round-short-legs-pot/","skus":["PL-BB-1303025-BK"]},"plantlogic-blueberry-round-25l-1308025":{"path":"/products/plantlogic-blueberry-round-25l-1308025/","skus":["PL-BB-1308025-BK"]},"plantlogic-25-round-1308125":{"path":"/products/plantlogic-25l-1308125/","skus":["PL-BB-1308125-BK"]},"plantlogic-blueberry-zephyr-v2-30l-1301153":{"path":"/products/plantlogic-blueberry-zephyr-v2-30l-1301153/","skus":["PL-BB-1301153-BK"]},"plantlogic-blueberry-square-30l-1309030":{"path":"/products/plantlogic-blueberry-square-30l-1309030/","skus":["PL-BB-1309030-BK"]},"plantlogic-blueberry-round-30l-u-grooves-1308303":{"path":"/products/plantlogic-blueberry-round-30l-u-grooves-1308303/","skus":["PL-BB-1308303-BK"]},"plantlogic-blueberry-round-30l-v-ribs-1308031":{"path":"/products/plantlogic-blueberry-round-30l-v-ribs-1308031/","skus":["PL-BB-1308031-BK"]},"plantlogic-blueberry-round-30l-parallel-u-grooves-1308305":{"path":"/products/plantlogic-blueberry-round-30l-parallel-u-grooves-1308305/","skus":["PL-BB-1308305-BK"]},"plantlogic-blueberry-square-35l-u-grooves-13090350":{"path":"/products/plantlogic-blueberry-square-35l-u-grooves-13090350/","skus":["PL-BB-13090350-BK"]},"plantlogic-blueberry-round-35l-u-grooves-13080350":{"path":"/products/plantlogic-blueberry-round-35l-u-grooves-13080350/","skus":["PL-BB-13080350-BK"]},"plantlogic-blueberry-zephyr-v2-40l-1301143":{"path":"/products/plantlogic-blueberry-zephyr-v2-40l-1301143/","skus":["PL-BB-1301143-BK"]},"plantlogic-blueberry-square-40l-u-grooves-side-holes-16mm-13090400":{"path":"/products/plantlogic-blueberry-square-40l-u-grooves-side-holes-16mm-13090400/","skus":["PL-BB-13090400-TC"]},"plantlogic-blueberry-square-40l-u-grooves-side-holes-20mm-13090440":{"path":"/products/plantlogic-blueberry-square-40l-u-grooves-side-holes-20mm-13090440/","skus":["PL-BB-13090440-TC"]},"plantlogic-blueberry-round-40l-u-grooves-1308041":{"path":"/products/plantlogic-40l-1308041/","skus":["PL-BB-1308041-TC"]},"plantlogic-blueberry-round-40l-1308040":{"path":"/products/plantlogic-blueberry-round-40l-1308040/","skus":["PL-BB-1308040-TC"]},"plantlogic-blueberry-cooling-cover":{"path":"/products/plantlogic-blueberry-cooling-cover/","skus":["PL-BB-COOLING-COVER"]},"plantlogic-pot-anchor":{"path":"/products/plantlogic-pot-anchor/","skus":["PL-1700020","PL-1700034","PL-1700041"]},"plantlogic-hose-clip-12050010":{"path":"/products/plantlogic-hose-clip-12050010/","skus":["PL-12050010"]},"plantlogic-cold-storage-bin-1702000":{"path":"/products/plantlogic-cold-storage-bin-1702000/","skus":["PL-1702000"]},"plantlogic-lysimeter-kit":{"path":"/products/plantlogic-lysimeter-kit/","skus":["PL-1301010","PL-1301030"]},"plantlogic-metal-hose-clip-1205012":{"path":"/products/plantlogic-metal-hose-clip-1205012/","skus":["PL-1205012"]},"plantlogic-metal-stakes-gutter":{"path":"/products/plantlogic-metal-stakes-gutter/","skus":["PL-1700146","PL-1700147"]},"plantlogic-culti-base":{"path":"/products/plantlogic-culti-base/","skus":["PL-13079250","PL-13079300"]},"plantlogic-rivus-slab-base":{"path":"/products/plantlogic-rivus-slab-base/","skus":["PL-13020500","PL-13020502"]},"plantlogic-vf-bag-base-12010300":{"path":"/products/plantlogic-vf-bag-base-12010300/","skus":["PL-12010300","PL-12010400"]},"plantlogic-bag-base-edge-drainage-1307030":{"path":"/products/plantlogic-bag-base-edge-drainage-1307030/","skus":["PL-1307030"]},"plantlogic-vf-bag-base-hose-fix-12010320":{"path":"/products/plantlogic-vf-bag-base-hose-fix-12010320/","skus":["PL-12010320"]},"plantlogic-bag-base-drainage-1301036":{"path":"/products/plantlogic-bag-base-drainage-1301036/","skus":["PL-1301036"]},"plantlogic-slab-base-bags-slabs-1302809":{"path":"/products/plantlogic-slab-base-bags-slabs-1302809/","skus":["PL-1302809"]},"plantlogic-kratos-slab-base-1301081":{"path":"/products/plantlogic-kratos-slab-base-1301081/","skus":["PL-1301081"]},"plantlogic-plastic-gutter-drainage":{"path":"/products/plantlogic-plastic-gutter-drainage/","skus":["PL-1200021","PL-1300010","PL-1300011"]},"plantlogic-steel-lysimeter":{"path":"/products/plantlogic-steel-lysimeter/","skus":["PL-13046025","PL-13046026","PL-13046031","PL-13046041"]},"plantlogic-rivus-end-cap":{"path":"/products/plantlogic-rivus-end-cap/","skus":["PL-13020510","PL-13020512"]},"plantlogic-universal-round-30l-1308030":{"path":"/products/plantlogic-universal-round-30l-1308030/","skus":["PL-1308030-BK"]},"plantlogic-30l-drainage-1307133":{"path":"/products/plantlogic-30l-drainage-1307133/","skus":["PL-1307133-BK","PL-1307133-WH","PL-1307133-TC"]},"plantlogic-universal-round-5l-1308005":{"path":"/products/plantlogic-universal-round-5l-1308005/","skus":["PL-1308005-BK"]},"plantlogic-10l-drainage-1307110":{"path":"/products/plantlogic-10l-drainage-1307110/","skus":["PL-1307110-BK","PL-1307110-WH","PL-1307110-TC"]},"plantlogic-10l-square-1306010":{"path":"/products/plantlogic-10l-square-1306010/","skus":["PL-1306010-BK","PL-1306010-WH","PL-1306010-TC"]},"plantlogic-rubus-square-10l-legacy-1309010":{"path":"/products/plantlogic-rubus-square-10l-legacy-1309010/","skus":["PL-1309010-BK"]},"plantlogic-15l-square-1309015":{"path":"/products/plantlogic-15l-square-1309015/","skus":["PL-1309015-BK","PL-1309015-WH","PL-1309015-TC"]},"plantlogic-15l-round-drainage-1304015":{"path":"/products/plantlogic-15l-round-drainage-1304015/","skus":["PL-1304015-BK","PL-1304015-WH","PL-1304015-TC"]},"plantlogic-3l-square-1306003":{"path":"/products/plantlogic-3l-square-1306003/","skus":["PL-1306003-BK","PL-1306003-WH","PL-1306003-TC"]},"plantlogic-4-7l-square-cold-storage-13050040":{"path":"/products/plantlogic-4-7l-square-cold-storage-13050040/","skus":["PL-13050040-BK","PL-13050040-WH","PL-13050040-TC"]},"plantlogic-5l-drainage-1305005":{"path":"/products/plantlogic-5l-drainage-1305005/","skus":["PL-1305005-BK","PL-1305005-WH","PL-1305005-TC"]},"plantlogic-5l-square-short-1306051":{"path":"/products/plantlogic-5l-square-short-1306051/","skus":["PL-1306051-BK","PL-1306051-WH","PL-1306051-TC"]},"plantlogic-7l-square-1306007":{"path":"/products/plantlogic-7l-square-1306007/","skus":["PL-1306007-BK","PL-1306007-WH","PL-1306007-TC"]},"plantlogic-7l-square-cold-storage-1305071":{"path":"/products/plantlogic-7l-square-cold-storage-1305071/","skus":["PL-1305071-BK","PL-1305071-WH","PL-1305071-TC"]},"plantlogic-7l-drainage-1307107":{"path":"/products/plantlogic-7l-drainage-1307107/","skus":["PL-1307107-BK","PL-1307107-WH","PL-1307107-TC"]},"plantlogic-8l-square-1309008":{"path":"/products/plantlogic-8l-square-1309008/","skus":["PL-1309008-BK","PL-1309008-WH","PL-1309008-TC"]},"plantlogic-17l-drainage-1305117":{"path":"/products/plantlogic-17l-drainage-1305117/","skus":["PL-1305117-BK","PL-1305117-WH","PL-1305117-TC"]},"plantlogic-kratos-rivus-grow-bag-8l-1500010":{"path":"/products/plantlogic-kratos-rivus-grow-bag-8l-1500010/","skus":["PL-1500010"]},"plantlogic-18l-strawberry-trough-1305909":{"path":"/products/plantlogic-18l-strawberry-trough-1305909/","skus":["PL-1305909"]},"plantlogic-8l-strawberry-trough-big-handle-1305082":{"path":"/products/plantlogic-8l-strawberry-trough-big-handle-1305082/","skus":["PL-1305082"]},"plantlogic-strawberry-trough-8l-short-legs-1305081":{"path":"/products/plantlogic-strawberry-trough-8l-short-legs-1305081/","skus":["PL-1305081"]},"plantlogic-strawberry-trough-9l-1305109":{"path":"/products/plantlogic-strawberry-trough-9l-1305109/","skus":["PL-1305109"]},"plantlogic-9l-strawberry-trough-truss-1305209":{"path":"/products/plantlogic-9l-strawberry-trough-truss-1305209/","skus":["PL-1305209"]},"plantlogic-trough-cover":{"path":"/products/plantlogic-trough-cover/","skus":["PL-30020034","PL-C30020034","PL-30020037","PL-C30020037","PL-30020012","PL-C30020012","PL-30020036","PL-C30020036","PL-30020040","PL-C30020040","PL-30020041","PL-C30020041"]}};
    const route=Object.prototype.hasOwnProperty.call(potSeoRoutes,productId)?potSeoRoutes[productId]:null;
    if(route&&(!skuId||route.skus.includes(skuId))){
      return route.path+(skuId&&route.skus.length>1?'?'+new URLSearchParams({sku:skuId}).toString():'');
    }
    const qs=new URLSearchParams({id:productId});
    if(skuId)qs.set('sku',skuId);
    return 'product.html?'+qs.toString();
  }
  const potVariantSummary=p=>{
    if(p.category!=='containers')return '';
    const rows=p.sizes||[];
    const volumes=[...new Set(rows.map(x=>compactText(x.attributes?.volume_label)).filter(Boolean))];
    const colors=[...new Set(rows.map(x=>compactText(x.attributes?.color_label)).filter(Boolean))];
    if(!volumes.length)return '';
    const colorWord=colors.length===1?'колір':colors.length<5?'кольори':'кольорів';
    const modelsByVolume=new Map();
    rows.forEach(x=>{
      const volume=compactText(x.attributes?.volume_label);
      const model=compactText(x.attributes?.manufacturer_product_no);
      if(!volume||!model)return;
      if(!modelsByVolume.has(volume))modelsByVolume.set(volume,new Set());
      modelsByVolume.get(volume).add(model);
    });
    const duplicated=[...modelsByVolume.entries()].filter(([,set])=>set.size>1).map(([volume,set])=>volume+' — '+set.size+' виконання');
    return volumes.join(' / ')+(colors.length?' · '+colors.length+' '+colorWord:'')+(duplicated.length?' · '+duplicated.join(', '):'');
  };
  function cardV2(p,skuOverride=null){
    const fav=get(LS.fav,[]).includes(p.id),cmp=get(LS.compare,[]).includes(p.id),s=skuOverride||displaySku(p.id);
    const keyMeta=potVariantSummary(p)||(p.npk&&p.npk!=='—'?`NPK ${p.npk}`:(p.form||p.categoryLabel||''));
    const title=cardTitle(p,s);
    const summary=cardSummary(p);
    const fallback=fallbackImage(p.category);
    const image=productImage(p,s)||fallback;
    const cardPrice=s?.price??p.price;
    const hasVisiblePrice=cardPrice!==null&&cardPrice!==undefined&&Number.isFinite(Number(cardPrice));
    const stock=publicStockLabel(s)||p.stockLabel||'';
    const explicitRequest=isPriceRequestSku(s);
    const priceRequest=explicitRequest||(!hasVisiblePrice&&(s?.availability==='preorder'||s?.availability==='backorder'||p.category==='containers'));
    const unit='';
    const displayStock=priceRequest?'Під замовлення':stock;
    const buyEnabled=!priceRequest&&hasVisiblePrice&&s?.availability!=='out_of_stock';
    const href=productUrl(p,s);
    return `<article class="product-card product-card-v2" data-product-id="${p.id}" data-display-sku="${s?.id||''}">
      <a class="product-media" href="${href}" data-select-product="${p.id}"><img loading="lazy" src="${image}" data-fallback="${fallback}" alt="${title}"></a>
      <div class="product-body">
        <div class="product-card-main">
          <div class="product-brand">${p.brand}</div>
          <a class="product-name" href="${href}" data-select-product="${p.id}" title="${title}">${title}</a>
          ${summary?`<div class="product-summary">${summary}</div>`:''}
          <div class="product-spec">${keyMeta}</div>
        </div>
        <div class="product-card-commerce">
          <div class="stock">${displayStock}</div>
          <div class="price-row"><div><div class="price">${priceRequest?'Ціна за запитом':money(cardPrice)}</div>${!priceRequest&&priceTiers(s).length>1?`<div class="price-tier-teaser">Опт від ${money(lowestTierPrice(s))} / шт.</div>`:''}</div></div>
          <div class="card-actions">
            ${priceRequest?`<button class="btn buy-btn price-request-btn" data-request-price="${s?.id||''}">ЗАПРОСИТИ ЦІНУ</button>`:`<button class="btn buy-btn" data-add="${s?.id||p.id}" ${buyEnabled?'':'disabled'}>КУПИТИ</button>`}
            <button class="btn ghost fav-toggle" data-fav="${p.id}" aria-label="Додати в обране">${fav?'♥':'♡'}</button>
            <button class="btn ghost compare-toggle" data-compare="${p.id}" aria-label="Додати до порівняння">${cmp?'✓':'⇄'}</button>
          </div>
        </div>
      </div>
    </article>`;
  }
  const card=cardV2;
  const PHOTO_IMAGE_SELECTOR='.product-card-v2 .product-media img,.product-main-photo img,.gallery-thumb img,.pot-main-stage>img,.pot-thumb img,.compare-product-image img,.cart-thumb img';
  function photoStageFor(img){
    return img.closest('.product-media,.product-main-photo,.gallery-thumb,.pot-main-stage,.pot-thumb,.compare-product-image,.cart-thumb');
  }
  function sampledPhotoEdgeColor(img){
    if(!img?.complete||!img.naturalWidth||!img.naturalHeight)return null;
    try{
      const size=24,canvas=document.createElement('canvas');
      canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if(!ctx)return null;
      ctx.drawImage(img,0,0,size,size);
      const data=ctx.getImageData(0,0,size,size).data;
      const buckets=new Map();
      let valid=0;
      const add=(x,y)=>{
        const i=(y*size+x)*4,a=data[i+3];
        if(a<96)return;
        const r=data[i],g=data[i+1],b=data[i+2];
        const key=((r>>4)<<8)|((g>>4)<<4)|(b>>4);
        const row=buckets.get(key)||{n:0,r:0,g:0,b:0};
        row.n++;row.r+=r;row.g+=g;row.b+=b;buckets.set(key,row);valid++;
      };
      for(let x=0;x<size;x++){add(x,0);add(x,size-1)}
      for(let y=1;y<size-1;y++){add(0,y);add(size-1,y)}
      if(valid<12)return null;
      let best=null;
      for(const row of buckets.values())if(!best||row.n>best.n)best=row;
      if(!best||best.n<Math.max(6,Math.round(valid*.16)))return null;
      const r=Math.round(best.r/best.n),g=Math.round(best.g/best.n),b=Math.round(best.b/best.n);
      return `rgb(${r} ${g} ${b})`;
    }catch(_){
      return null;
    }
  }
  function harmonizePhotoBackground(img){
    if(!(img instanceof HTMLImageElement)||!img.matches(PHOTO_IMAGE_SELECTOR))return;
    const stage=photoStageFor(img);
    if(!stage||stage.classList.contains('is-fallback'))return;
    const color=sampledPhotoEdgeColor(img)||'#e9e8e2';
    stage.style.setProperty('--bb610-photo-bg',color);
    stage.style.setProperty('background',color,'important');
    img.style.setProperty('background',color,'important');
  }
  function harmonizeMediaBackgrounds(scope=document){
    const root=scope?.querySelectorAll?scope:document;
    root.querySelectorAll(PHOTO_IMAGE_SELECTOR).forEach(img=>{
      if(img.complete&&img.naturalWidth)harmonizePhotoBackground(img);
      if(img.dataset.bb610PhotoBgBound!=='1'){
        img.dataset.bb610PhotoBgBound='1';
        img.addEventListener('load',()=>harmonizePhotoBackground(img));
      }
    });
  }
  function bindCards(scope=document){scope.querySelectorAll('.product-media img[data-fallback]').forEach(img=>img.onerror=()=>{img.onerror=null;img.src=img.dataset.fallback||'assets/img/product-npk.svg';img.closest('.product-media')?.classList.add('is-fallback')});harmonizeMediaBackgrounds(scope);scope.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addCart(b.dataset.add));scope.querySelectorAll('[data-request-price]').forEach(b=>b.onclick=()=>openPriceRequest(b.dataset.requestPrice));scope.querySelectorAll('[data-fav]').forEach(b=>b.onclick=()=>{const on=toggleFav(b.dataset.fav);b.textContent=on?'♥':'♡'});scope.querySelectorAll('[data-compare]').forEach(b=>b.onclick=()=>{const on=toggleCompare(b.dataset.compare);if(on!==false)b.textContent=on?'✓':'⇄'});scope.querySelectorAll('[data-select-product]').forEach(a=>a.addEventListener('click',()=>{const card=a.closest('[data-display-sku]');trackSelect(a.dataset.selectProduct,a.closest('#home-products')?'home-popular':'catalog',a.closest('#home-products')?'Популярні товари':'Каталог',card?.dataset.displaySku||null)}))}
  function updateCompareBar(){const arr=get(LS.compare,[]),bar=document.querySelector('.compare-bar');if(!bar)return;bar.classList.toggle('show',arr.length>0);bar.querySelector('[data-compare-bar-count]').textContent=arr.length}
  function searchSubmit(form){const q=form.querySelector('input').value.trim();pushEvent('search',{search_term:q});const qs=new URLSearchParams({q});location.href='catalog.html?'+qs.toString();return false}
  function renderCategoryNav(){document.querySelectorAll('.nav .container').forEach(nav=>{nav.querySelectorAll('a[href*="#verified"]').forEach(a=>a.remove());const catLinks=[...nav.querySelectorAll('a[href*="category="]')];if(!catLinks.length)return;const first=catLinks[0];const visibleCategories=C().categories.filter(c=>c.enabled&&!categoryHidden(c.id)).sort((a,b)=>(a.order||0)-(b.order||0));visibleCategories.forEach((c,i)=>{let a=catLinks[i];if(!a){a=document.createElement('a');first.parentNode.insertBefore(a,catLinks[catLinks.length-1]?.nextSibling||null)}{const qs=new URLSearchParams({category:c.id});a.href='catalog.html?'+qs.toString()}a.textContent=c.id==='containers'?'Горщики':(c.short_name||c.name)});catLinks.slice(visibleCategories.length).forEach(a=>a.remove())})}
  function migrateLegacyCart(){if(localStorage.getItem(LS.cart))return;const legacy=get('bb610_market_cart',[]);const migrated=[];legacy.forEach(x=>{const s=displaySku(x.id);if(s&&canBuySku(s))migrated.push({sku:s.id,qty:x.qty||1})});if(migrated.length)set(LS.cart,migrated)}
  function ensureStorefrontCardCss(){if(document.querySelector('link[data-bb610-storefront-cards]'))return;const link=document.createElement('link');link.rel='stylesheet';link.href='/assets/css/storefront-product-cards.css?v=20261102-qty-pricing-1';link.dataset.bb610StorefrontCards='1';document.head.appendChild(link)}
  function init(){ensureStorefrontCardCss();migrateLegacyCart();renderCategoryNav();document.querySelectorAll('.footer-seller-static').forEach(x=>x.remove());updateBadges();updateCompareBar();harmonizeMediaBackgrounds(document);document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)harmonizePhotoBackground(e.target)},true);document.querySelectorAll('[data-search-form]').forEach(f=>f.onsubmit=e=>{e.preventDefault();searchSubmit(f)});document.querySelectorAll('[data-mobile-filter]').forEach(b=>b.onclick=()=>document.querySelector('.filters')?.classList.toggle('open'))}
  function openPriceRequest(skuId,initialQty=1){
    const s=sku(skuId);
    if(!s||!isPriceRequestSku(s)){toast('Запит ціни для цього варіанта недоступний');return false}
    const p=BB610_DATA_SOURCE.product(s.product_id);
    if(!p){toast('Товар не знайдено');return false}
    let d=document.getElementById('bb610-price-request');
    if(!d){
      d=document.createElement('dialog');
      d.id='bb610-price-request';
      d.className='bb610-price-request';
      d.innerHTML='<form class="price-request-card" id="bb610-price-request-form">'+
        '<button class="price-request-close" type="button" aria-label="Закрити">×</button>'+
        '<div class="eyebrow">BB610 MARKET</div>'+
        '<h2>Запросити ціну</h2>'+
        '<p class="price-request-product" data-pr-product></p>'+
        '<p class="price-request-note">Ціна залежить від моделі, кількості та умов постачання. Надішліть запит — ми уточнимо актуальні умови.</p>'+
        '<label>Кількість, шт.<input name="quantity" type="number" min="1" max="100000" value="1" required></label>'+
        '<label>Ваше ім’я<input name="customer_name" type="text" minlength="2" maxlength="160" autocomplete="name" required></label>'+
        '<label>Телефон<input name="contact" type="tel" minlength="10" maxlength="20" autocomplete="tel" inputmode="tel" placeholder="+380…" required></label>'+
        '<label>Коментар<textarea name="comment" maxlength="2000" rows="3" placeholder="Наприклад: 610 шт., доставка у Київ"></textarea></label>'+
        '<p class="price-request-consent">Надсилаючи запит, Ви погоджуєтесь отримати сервісне повідомлення від BB610 Market у Viber; якщо Viber недоступний — SMS.</p>'+
        '<button class="btn price-request-submit" type="submit">НАДІСЛАТИ ЗАПИТ</button>'+
        '<div class="price-request-status" data-pr-status></div>'+
        '</form>';
      document.body.appendChild(d);
      d.querySelector('.price-request-close').onclick=()=>d.close();
      d.addEventListener('click',e=>{if(e.target===d)d.close()});
      d.querySelector('form').addEventListener('submit',async e=>{
        e.preventDefault();
        const form=e.currentTarget,status=d.querySelector('[data-pr-status]'),submit=form.querySelector('.price-request-submit');
        const currentSku=sku(d.dataset.sku);
        const currentProduct=currentSku?BB610_DATA_SOURCE.product(currentSku.product_id):null;
        if(!currentSku||!currentProduct){status.textContent='Не вдалося визначити товар.';return}
        const fd=new FormData(form);
        const payload={
          product_id:currentProduct.id,
          sku:currentSku.id,
          product_name:currentProduct.name,
          variant:currentSku.variant||'',
          quantity:Math.max(1,Number(fd.get('quantity')||1)),
          customer_name:String(fd.get('customer_name')||'').trim(),
          contact:String(fd.get('contact')||'').trim(),
          comment:String(fd.get('comment')||'').trim(),
          source_url:location.href
        };
        submit.disabled=true;
        status.textContent='Надсилаємо запит…';
        try{
          const base=window.BB610_COMMERCE_CONFIG?.apiBaseUrl||'https://api.market.bb610.com.ua';
          const r=await fetch(base.replace(/\/$/,'')+'/api/v1/price-requests',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)});
          const result=await r.json().catch(()=>({}));
          if(!r.ok)throw new Error(result.detail||('HTTP '+r.status));
          const customerStatus=result.customer_notification?.status||'';
          status.textContent=(customerStatus==='accepted'||customerStatus==='sent')
            ?'Запит '+result.request_code+' прийнято. Підтвердження відправлено на Ваш номер у Viber або SMS. Відповідь щодо ціни та доставки отримаєте там же.'
            :'Запит '+result.request_code+' прийнято. Ми зв’яжемося з Вами за вказаним номером.';
          pushEvent('request_price',{sku:currentSku.id,product_id:currentProduct.id,quantity:payload.quantity,request_code:result.request_code});
          submit.textContent='ЗАПИТ НАДІСЛАНО';
          form.querySelectorAll('input,textarea').forEach(x=>x.disabled=true);
        }catch(err){
          status.textContent=err?.message||'Не вдалося надіслати запит. Перевірте номер телефону та спробуйте ще раз.';
          submit.disabled=false;
        }
      });
    }
    d.dataset.sku=s.id;
    const form=d.querySelector('form');
    form.reset();
    form.querySelectorAll('input,textarea').forEach(x=>x.disabled=false);
    form.querySelector('[name=quantity]').value=Math.max(1,Number(initialQty)||1);
    form.querySelector('.price-request-submit').disabled=false;
    form.querySelector('.price-request-submit').textContent='НАДІСЛАТИ ЗАПИТ';
    d.querySelector('[data-pr-status]').textContent='';
    d.querySelector('[data-pr-product]').textContent=p.name+(s.variant?' · '+s.variant:'');
    pushEvent('request_price_open',{sku:s.id,product_id:p.id});
    if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
    return true;
  }

  function openPhoto(src,alt='Фото товару'){
    if(!src)return;
    let d=document.getElementById('bb610-photo-lightbox');
    if(!d){
      d=document.createElement('dialog');d.id='bb610-photo-lightbox';d.className='bb610-photo-lightbox';
      d.innerHTML='<button class="photo-lightbox-close" type="button" aria-label="Закрити">×</button><div class="photo-lightbox-stage"><img alt=""></div>';
      document.body.appendChild(d);
      d.querySelector('.photo-lightbox-close').onclick=()=>d.close();
      d.addEventListener('click',e=>{if(e.target===d)d.close()});
    }
    const im=d.querySelector('img');im.src=src;im.alt=alt||'Фото товару';
    if(typeof d.showModal==='function')d.showModal();
  }
  return {LS,money,get,set,products,byId,sku,defaultSku,displaySku,skuForPackage,sameSkuPackage,imageForPackage,hasPrice,isPriceRequestSku,canBuySku,priceTiers,priceForQty,lowestTierPrice,categoryHidden,fallbackImage,isFallbackImage,approvedSkuImage,packageMediaRequired,productImage,skuName,commerceItem,pushEvent,trackList,trackSelect,unitPrice,addCart,openPriceRequest,toggleFav,toggleCompare,updateBadges,toast,productUrl,card,cardV2,bindCards,harmonizeMediaBackgrounds,updateCompareBar,openPhoto,init};
})(); document.addEventListener('DOMContentLoaded',BB610.init);

function bb610LoadProductCardV3Enhancements(){
  if(!document.body?.classList.contains('product-v2'))return;
  try{if(new URLSearchParams(location.search).get('v5')==='1')return}catch(_){}
  if(window.BB610_STOREFRONT_V5===true)return;
  if(document.querySelector('script[src*="product-card-v3-enhancements.js"]'))return;
  const script=document.createElement('script');
  script.src='/assets/js/product-card-v3-enhancements.js?v=20j';
  script.async=true;
  document.head.appendChild(script);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bb610LoadProductCardV3Enhancements);
else bb610LoadProductCardV3Enhancements();

/* BB610 Market public contacts: preserve main phone and add second direct-dial number. */
(() => {
  const SECOND_HREF = 'tel:+380972920104';
  const SECOND_LABEL = '+380 (97) 292-01-04';
  const syncPublicPhones = () => {
    document.querySelectorAll('a[href="tel:+380770179770"]').forEach(primary => {
      if (primary.dataset.secondaryPhoneReady === '1') return;
      primary.dataset.secondaryPhoneReady = '1';
      const box = primary.parentElement;
      if (!box || box.querySelector('a[href="' + SECOND_HREF + '"]')) return;
      const second = document.createElement('a');
      second.href = SECOND_HREF;
      second.textContent = SECOND_LABEL;
      second.className = 'bb610-secondary-phone';
      if (primary.classList.contains('footer-phone')) {
        second.classList.add('footer-phone');
        second.style.display = 'block';
        second.style.marginTop = '5px';
        primary.after(second);
      } else if (primary.closest('.seller-grid')) {
        primary.after(document.createElement('br'), second);
      } else {
        primary.after(document.createTextNode(' · '), second);
      }
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncPublicPhones, {once:true});
  } else {
    syncPublicPhones();
  }
})();
