#!/usr/bin/env python3
from __future__ import annotations
import html, json, re, urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SITE='https://market.bb610.com.ua'
API='https://api.market.bb610.com.ua/api/v1/catalog/v5'
ROUTES={
 'kendal':'kendal',
 'plantafol-npk-10-54-10':'plantafol-10-54-10',
 'plantafol-npk-5-15-45':'plantafol-5-15-45',
 'brexil-mix':'brexil-mix',
 'pekacid-npk-0-60-20':'pekacid-0-60-20',
 'master-npk-20-20-20':'master-20-20-20',
 'viva':'viva',
 'master-npk-13-40-13':'master-13-40-13',
 'plantafol-npk-20-20-20':'plantafol-20-20-20',
 'megafol':'megafol',
 'radifarm':'radifarm',
 'kendal-te':'kendal-te',
}

def fetch():
    req=urllib.request.Request(API,headers={'User-Agent':'BB610-SEO-Sync/1.0'})
    with urllib.request.urlopen(req,timeout=30) as r:
        return json.load(r)

def plain(v):
    s=re.sub(r'<[^>]+>',' ',str(v or ''))
    return re.sub(r'\s+',' ',html.unescape(s)).strip()

def trim_words(text,limit):
    text=plain(text)
    if len(text)<=limit:return text
    cut=text[:limit+1]
    if ' ' in cut:cut=cut.rsplit(' ',1)[0]
    return cut.rstrip(' ,;:—–-|')

def compact_name(p):
    raw=plain(p.get('seo_title') or p.get('name'))
    core=re.split(r'\s+[—–]\s+|,\s*',raw,maxsplit=1)[0].strip()
    brand=plain(p.get('brand'))
    if brand and brand.casefold() not in core.casefold():
        candidate=f'{core} {brand}'
        if len(candidate)<=46:core=candidate
    return trim_words(core,46)

def title_for(p):
    return f'{compact_name(p)} | BB610 Market'

def desc_for(p):
    d=plain(p.get('seo_description') or p.get('short_description') or p.get('description') or p.get('manufacturer_use'))
    if not d:
        d=f'{compact_name(p)}. Характеристики, фасування, актуальна ціна та доставка по Україні у BB610 Market.'
    elif compact_name(p).casefold() not in d[:80].casefold():
        d=f'{compact_name(p)}. {d}'
    return trim_words(d,160)

def abs_url(path):
    path=str(path or '').strip()
    if not path:return ''
    if path.startswith(('http://','https://')):return path
    return SITE+'/'+path.lstrip('/')

def product_images(p):
    out=[]
    for m in p.get('media') or []:
        u=abs_url(m.get('path') or m.get('url'))
        if u and u not in out:out.append(u)
    if not out:
        for s in p.get('skus') or []:
            for m in s.get('media') or []:
                u=abs_url(m.get('path') or m.get('url'))
                if u and u not in out:out.append(u)
    return out[:8]

def active_skus(p):
    return [s for s in (p.get('skus') or [])
            if s.get('commerce_enabled') in (1,True)
            and s.get('price') is not None
            and s.get('availability') not in (None,'unknown')]

def aggregate_offer(p,url):
    rows=active_skus(p)
    if not rows:return None
    prices=[float(s['price']) for s in rows]
    currencies=[str(s.get('currency') or 'UAH') for s in rows]
    currency=currencies[0] if len(set(currencies))==1 else 'UAH'
    return {'@type':'AggregateOffer','priceCurrency':currency,
            'lowPrice':f'{min(prices):g}','highPrice':f'{max(prices):g}',
            'offerCount':len(prices),'url':url}


def money_ua(v):
    try:v=float(v)
    except Exception:return ''
    if v.is_integer():s=f'{int(v):,}'.replace(',',' ')
    else:s=f'{v:,.2f}'.replace(',',' ').replace('.',',')
    return s+' грн'

def sku_label(s):
    for key in ('variant','package','package_label','label','display_name'):
        v=plain(s.get(key))
        if v:return v
    vw=s.get('volume_weight')
    if isinstance(vw,dict):
        value=plain(vw.get('value'));unit=plain(vw.get('unit'))
        if value:return (value+' '+unit).strip()
    value=plain(s.get('package_value'));unit=plain(s.get('package_unit'))
    if value:return (value+' '+unit).strip()
    return ''

def static_price(p):
    rows=active_skus(p)
    if not rows:return 'Ціна уточнюється'
    prices=[float(s['price']) for s in rows]
    lo=min(prices);hi=max(prices)
    return money_ua(lo) if lo==hi else 'від '+money_ua(lo)

def static_stock(p):
    rows=active_skus(p)
    states={str(s.get('availability') or '').lower() for s in rows}
    if states & {'in_stock','instock','in stock'}:return 'В наявності'
    if states & {'preorder','backorder','pre_order'}:return 'Під замовлення'
    return 'Наявність уточнюється'

def sku_sort_value(s):
    value=s.get('package_value');unit=plain(s.get('package_unit')).lower()
    if value is None and isinstance(s.get('volume_weight'),dict):
        value=s['volume_weight'].get('value');unit=plain(s['volume_weight'].get('unit')).lower()
    try:value=float(value)
    except Exception:return (float('inf'),sku_label(s))
    factor={'g':1,'kg':1000,'ml':1,'l':1000,'pcs':1,'шт':1}.get(unit,1)
    return (value*factor,sku_label(s))

def static_packages(p):
    labels=[]
    for s in sorted(active_skus(p),key=sku_sort_value):
        label=sku_label(s)
        if label and label not in labels:labels.append(label)
    if not labels:return ''
    return '<div class="product-pack-label">Фасування</div><div class="pack-grid">'+''.join(
        '<span class="pack"><b>'+html.escape(x)+'</b></span>' for x in labels[:8]
    )+'</div>'

def patch_static_fallback(text,p,desc,images):
    price=html.escape(static_price(p))
    stock=html.escape(static_stock(p))
    packages=static_packages(p)
    short=trim_words(p.get('short_description') or p.get('description') or p.get('manufacturer_use') or desc,260)
    text=re.sub(r'<div class="selected-variant">.*?(?=<div class="price">)',
                '<div class="selected-variant">'+packages+'</div>',text,count=1,flags=re.I|re.S)
    text=re.sub(r'<div class="price">.*?</div>',
                '<div class="price">'+price+'</div>',text,count=1,flags=re.I|re.S)
    text=re.sub(r'<div class="stock">.*?</div>',
                '<div class="stock">'+stock+'</div>',text,count=1,flags=re.I|re.S)
    text=re.sub(r'(<div class="stock">.*?</div>)\s*<p>.*?</p>',
                r'\1<p>'+html.escape(short)+'</p>',text,count=1,flags=re.I|re.S)
    if images:
        text=re.sub(r'(<div class="product-gallery">\s*<img\s+src=")[^"]+(")',
                    r'\1'+html.escape(images[0],quote=True)+r'\2',text,count=1,flags=re.I|re.S)
    return text

def replace_meta(text,selector,value,attr='name'):
    patt=rf'<meta(?=[^>]*\b{attr}=["\']{re.escape(selector)}["\'])[^>]*>'
    tag=f'<meta {attr}="{html.escape(selector,quote=True)}" content="{html.escape(value,quote=True)}">'
    if re.search(patt,text,re.I):
        return re.sub(patt,tag,text,count=1,flags=re.I)
    return text.replace('</head>',tag+'</head>',1)

def patch_product_schema(text,p,url,desc,images):
    pat=re.compile(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',re.I|re.S)
    found=False
    def repl(m):
        nonlocal found
        raw=m.group(1)
        try:obj=json.loads(raw)
        except Exception:return m.group(0)
        if found or obj.get('@type')!='Product':return m.group(0)
        found=True
        obj.update({
          '@context':'https://schema.org','@type':'Product',
          'name':plain(p.get('name')),'description':desc,'url':url,
          'image':images or obj.get('image') or [],
          'brand':{'@type':'Brand','name':plain(p.get('brand'))} if p.get('brand') else obj.get('brand'),
          'manufacturer':{'@type':'Organization','name':plain(p.get('manufacturer'))} if p.get('manufacturer') else obj.get('manufacturer'),
        })
        offer=aggregate_offer(p,url)
        if offer:obj['offers']=offer
        elif 'offers' in obj:obj.pop('offers',None)
        return '<script type="application/ld+json">'+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'</script>'
    text=pat.sub(repl,text)
    if not found:raise RuntimeError('Product JSON-LD not found')
    return text

def nutrition_family_page(p, slug):
    from build_ai_sku_pages import page, is_saleable, family_patch, family_assert, replace_div, esc
    active=[s for s in p['skus'] if is_saleable(s)]
    if not active: raise RuntimeError('No saleable variants')
    body,sku_url=page((ROOT/'product.html').read_text(encoding='utf-8'),p,active[0])
    url=f'{SITE}/products/{slug}/'
    body=body.replace(f'<link rel="canonical" href="{sku_url}">',f'<link rel="canonical" href="{url}">')
    body=replace_meta(body,'og:url',url,'property')
    body=re.sub(r'window.BB610_SKU_ID=[^;]+;', 'window.BB610_SKU_ID=null;',body,count=1)
    body=replace_div(body,'selected-variant','')
    def schema_repl(m):
        obj=json.loads(m.group(1))
        if obj.get('@type')=='Product':
            for key in ('sku','size','gtin','mpn','inProductGroupWithID','isVariantOf'):
                obj.pop(key,None)
            obj.update(name=plain(p['name']),url=url)
        elif obj.get('@type')=='BreadcrumbList':
            obj['itemListElement']=obj['itemListElement'][:2]
        elif obj.get('@type')=='ProductGroup':
            return ''
        return '<script type="application/ld+json">'+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'</script>'
    body=re.sub(r'<script type="application/ld\+json">(.*?)</script>',schema_repl,body,flags=re.S)
    body=family_patch(body,p)
    family_assert(body,p)
    return body


def sync_nutrition_pk(data, include_sulfates=False, valagro_npk=False, valagro_micro=False, icl_kemira=False, valagro_bio=False, remaining=False):
    # Existing product-family and exact SKU pages are projections of V5.
    # Update only metadata; never regenerate unrelated pages or commerce.
    from build_ai_sku_pages import route, is_saleable, page, family_patch, family_assert
    products={p['product_id']:p for p in data['products']}
    targets={'haifa-mkp-0-52-34':'haifa-mkp-0-52-34',
             'pekacid-npk-0-60-20':'pekacid-0-60-20'}
    if include_sulfates:
        targets.update({'solupotasse-sulfat-kaliyu':'solupotasse','sulfat-mahniyu':'sulfat-mahniyu'})
    if valagro_npk:
        targets={pid:p['slug'] for pid,p in products.items()
                 if pid.startswith(('master-npk-','plantafol-npk-'))}
        if len(targets)!=11:
            raise RuntimeError('Expected 11 verified Valagro NPK formulas')
    if valagro_micro:
        targets={pid:products[pid]['slug'] for pid in ['boroplus', 'brexil-ca', 'brexil-combi', 'brexil-duo', 'brexil-fe', 'brexil-mix', 'brexil-mn', 'brexil-multi', 'brexil-nutre', 'brexil-zn', 'ferrilene-4-8-orto-orto', 'valagro-edta-5sg', 'valagro-edta-fe-13', 'ferrilen-trium']}
    if icl_kemira:
        targets={pid:products[pid]['slug'] for pid in ["agroblen-granula-max-14-20-5-te-56m","osmocote-decor-16-8-12-56m","osmocote-bloom-12-7-18-23m","osmocote-granula-max-14-8-11-te-56m","osmocote-landscape-16-9-12-34m","osmocote-potassium-12-8-19-34m","osmocote-quick-start-22-5-6-45m","osmocote-start-11-11-17-1-5m","kemira-npk-12-46-8","kemira-npk-18-18-18","kemira-zav-yaz","kemira-lyuks-npk-14-11-25","kemira-dlya-hazonu-npk-12-11-18","kemira-grunt-kropker-npk-11-11-21"]}
        # Existing indexed family URLs stay canonical; do not create alias duplicates.
        targets.update({
            'osmocote-bloom-12-7-18-23m':'osmocote-flowering-12-7-18',
            'osmocote-landscape-16-9-12-34m':'osmocote-landscape-16-9-12',
            'osmocote-potassium-12-8-19-34m':'osmocote-potassium-12-8-19',
            'osmocote-quick-start-22-5-6-45m':'osmocote-quick-start-22-5-6',
        })
    if valagro_bio:
        targets={pid:products[pid]['slug'] for pid in ["actiwave","actiwin-20-5-10","benefit-pz","blackjak","kendal","kendal-root","kendal-te","maxicrop-cream","maxicrop-extra","maxicrop-set-maksikrop-zav-yaz","megafol","micro-np","radifarm","sweet","viva"]}
    if remaining:
        targets={pid:products[pid]['slug'] for pid in ['agriflex-amino-aminokysloty-50', 'agriflex-aminovix', 'agriflex-bio', 'agriflex-fulvix-fulvokysloty-60', 'agriflex-humic-humat-kaliyu', 'agriflex-zn', 'max-600-seasailer', 'eraiz', 'neocore', 'neoflora', 'neovivo', 'kemira-balans-nitrate-balancer', 'kemira-ukorinyuvach', 'spidfol-amino-vehetatsiya', 'terra-sorb', 'neoterra-aqua', 'neoterra-organic-c', 'sprei-eid']}
        targets['kemira-ukorinyuvach']='kemira-rooter'
    planned=[]
    for pid,slug in targets.items():
        p=products[pid]
        core=plain(p.get('seo_title'))
        desc=plain(p.get('seo_description'))
        if not core or not desc or not re.search(r'[\u0400-\u04ff]',core) or not re.search(r'[\u0400-\u04ff]',desc) or '??' in core+desc:
            raise RuntimeError('Missing canonical V5 SEO metadata: '+pid)
        routes=[(slug,'')]+[(route(p,s).strip('/').split('/')[-1],sku_label(s))
                            for s in p['skus'] if is_saleable(s)]
        for page_slug,pkg in routes:
            path=ROOT/'products'/page_slug/'index.html'
            if not path.is_file() and (icl_kemira or valagro_bio or remaining or pid in ('sulfat-mahniyu','master-npk-17-6-18','master-npk-18-18-18','brexil-duo','brexil-mn','brexil-multi','brexil-nutre','ferrilene-4-8-orto-orto','valagro-edta-5sg','valagro-edta-fe-13','ferrilen-trium')) and not pkg:
                body=nutrition_family_page(p, slug)
            else:
                body=path.read_text(encoding='utf-8')
            url=f'{SITE}/products/{page_slug}/'
            if f'<link rel="canonical" href="{url}"' not in body:
                raise RuntimeError('Unexpected canonical: '+page_slug)
            title=f'{core} {pkg} | BB610 Market' if pkg else f'{core} | BB610 Market'
            description=desc
            if pkg:
                description=desc.replace(':',f', {pkg}:',1)
                description=description.replace('Фасування, ціна та доставка.','Ціна та доставка.')
            if len(title)>75 or len(description)>170:
                raise RuntimeError('SEO metadata too long: '+page_slug)
            body=re.sub(r'<title>.*?</title>',lambda _:f'<title>{html.escape(title)}</title>',body,count=1,flags=re.I|re.S)
            for key,val,attr in [('description',description,'name'),('og:title',title,'property'),
                                 ('og:description',description,'property'),('twitter:title',title,'name'),
                                 ('twitter:description',description,'name')]:
                body=replace_meta(body,key,val,attr)
            # Preserve exact offers and all other schema fields.
            from build_ai_sku_pages import patch_product_schema
            body=patch_product_schema(body,lambda obj:obj.update(description=description))
            if pkg and slug!=p.get('slug'):
                old=f"{SITE}/products/{p['slug']}/"
                new=f"{SITE}/products/{slug}/"
                body=body.replace(old,new)
            planned.append((path,body,title,description))
    expected=54 if remaining else (53 if valagro_bio else (42 if icl_kemira else (51 if valagro_micro else (52 if valagro_npk else (16 if include_sulfates else 8)))))
    if len(planned)!=expected or len({x[2] for x in planned})!=expected or len({x[3] for x in planned})!=expected:
        raise RuntimeError('Unexpected scope or duplicate metadata')
    for path,body,title,description in planned:
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(body,encoding='utf-8')
        print(path.relative_to(ROOT),len(title),len(description))
    if include_sulfates or valagro_npk or valagro_micro or icl_kemira or valagro_bio or remaining:
        sitemap=ROOT/'sitemap.xml'
        xml=sitemap.read_text(encoding='utf-8')
        from datetime import date
        for path,body,_,_ in planned:
            url=SITE+'/'+path.parent.relative_to(ROOT).as_posix()+'/'
            if '<loc>'+url+'</loc>' not in xml:
                xml=xml.replace('</urlset>', '  <url><loc>'+url+'</loc><lastmod>'+date.today().isoformat()+'</lastmod></url>\n</urlset>')
        sitemap.write_text(xml,encoding='utf-8')
    print('Nutrition SEO PASS:',expected,'canonical pages')



def sync_nutrition_categories(data):
    # Generate only the already-existing category HTML projections from public V5.
    # The live storefront continues to use its existing data source and filters.
    import xml.etree.ElementTree as ET
    aliases={
        'pekacid-npk-0-60-20':'pekacid-0-60-20',
        'solupotasse-sulfat-kaliyu':'solupotasse',
        'osmocote-bloom-12-7-18-23m':'osmocote-flowering-12-7-18',
        'osmocote-landscape-16-9-12-34m':'osmocote-landscape-16-9-12',
        'osmocote-potassium-12-8-19-34m':'osmocote-potassium-12-8-19',
        'osmocote-quick-start-22-5-6-45m':'osmocote-quick-start-22-5-6',
        'kemira-ukorinyuvach':'kemira-rooter',
    }
    ns='{http://www.sitemaps.org/schemas/sitemap/0.9}'
    sitemap={e.text for e in ET.parse(ROOT/'sitemap.xml').getroot().iter(ns+'loc')}
    config={
        'nutrition':(
            '\u0414\u043e\u0431\u0440\u0438\u0432\u0430 \u0434\u043b\u044f \u0440\u043e\u0441\u043b\u0438\u043d',
            '\u041a\u0443\u043f\u0438\u0442\u0438 \u0434\u043e\u0431\u0440\u0438\u0432\u0430 \u0434\u043b\u044f \u0440\u043e\u0441\u043b\u0438\u043d | BB610 Market',
            '\u0412\u043e\u0434\u043e\u0440\u043e\u0437\u0447\u0438\u043d\u043d\u0456 \u0434\u043e\u0431\u0440\u0438\u0432\u0430, \u043c\u0456\u043a\u0440\u043e\u0435\u043b\u0435\u043c\u0435\u043d\u0442\u0438, MASTER, PLANTAFOL, BREXIL, Osmocote. \u0426\u0456\u043d\u0438, \u0444\u0430\u0441\u0443\u0432\u0430\u043d\u043d\u044f \u0442\u0430 \u0434\u043e\u0441\u0442\u0430\u0432\u043a\u0430 \u043f\u043e \u0423\u043a\u0440\u0430\u0457\u043d\u0456.'),
        'biostimulation':(
            '\u0411\u0456\u043e\u0441\u0442\u0438\u043c\u0443\u043b\u044f\u0442\u043e\u0440\u0438 \u0434\u043b\u044f \u0440\u043e\u0441\u043b\u0438\u043d',
            '\u041a\u0443\u043f\u0438\u0442\u0438 \u0431\u0456\u043e\u0441\u0442\u0438\u043c\u0443\u043b\u044f\u0442\u043e\u0440\u0438 \u0434\u043b\u044f \u0440\u043e\u0441\u043b\u0438\u043d | BB610 Market',
            '\u0411\u0456\u043e\u0441\u0442\u0438\u043c\u0443\u043b\u044f\u0442\u043e\u0440\u0438, \u0443\u043a\u043e\u0440\u0456\u043d\u044e\u0432\u0430\u0447\u0456, \u0430\u043d\u0442\u0438\u0441\u0442\u0440\u0435\u0441\u0430\u043d\u0442\u0438: Megafol, Radifarm, Kendal, Agriflex, Neova. \u0426\u0456\u043d\u0438, \u0444\u0430\u0441\u0443\u0432\u0430\u043d\u043d\u044f \u0442\u0430 \u0434\u043e\u0441\u0442\u0430\u0432\u043a\u0430 \u043f\u043e \u0423\u043a\u0440\u0430\u0457\u043d\u0456.'),
    }
    # Work only with the existing category grid; keep its template and scripts.
    for cat,(h1,title,desc) in config.items():
        path=ROOT/'categories'/cat/'index.html'
        body=path.read_text(encoding='utf8')
        products=[p for p in data['products'] if p['category_id']==cat]
        assert products
        rows=[]
        seen=set()
        # Preserve the order of existing canonical links; append newly covered products in V5 order.
        grid=re.compile(r'(<div id="catalog-grid" class="products-grid seo-static-list">).*?(</div><div id="catalog-empty")',re.S)
        match=grid.search(body)
        assert match,cat
        old_slugs=re.findall(r'href="(?:/)?products/([^/"]+)/',match.group(0))
        order={slug:i for i,slug in enumerate(old_slugs)}
        products.sort(key=lambda p:order.get(aliases.get(p['product_id'],p['slug']),len(order)))
        for p in products:
            slug=aliases.get(p['product_id'],p['slug'])
            route=f'/products/{slug}/'
            assert route not in seen,route
            seen.add(route)
            assert SITE+route in sitemap,route
            target=(ROOT/route.strip('/')/'index.html').read_text(encoding='utf8')
            assert f'<link rel="canonical" href="{SITE+route}"' in target,route
            assert 'noindex' not in re.search(r'<meta name="robots" content="([^"]+)"',target).group(1),route
            name=plain(p.get('name'))
            brand=plain(p.get('brand'))
            assert name and '?' not in name
            rows.append(f'<article data-product-id="{html.escape(p["product_id"])}"><a href="{html.escape(route)}"><strong>{html.escape(name)}</strong></a><div>{html.escape(brand)}</div></article>')
        body=grid.sub(lambda m:m.group(1)+''.join(rows)+m.group(2),body,count=1)
        body=re.sub(r'<title>.*?</title>',lambda _:f'<title>{html.escape(title)}</title>',body,count=1,flags=re.S)
        body=re.sub(r'<h1>.*?</h1>',lambda _:f'<h1>{html.escape(h1)}</h1>',body,count=1,flags=re.S)
        for key,value,attr in [('description',desc,'name'),('og:title',title,'property'),('og:description',desc,'property')]:
            body=replace_meta(body,key,value,attr)
        assert f'<link rel="canonical" href="{SITE}/categories/{cat}/"' in body
        assert f'window.BB610_CATEGORY_ID="{cat}"' in body
        path.write_text(body,encoding='utf8')
        print(cat,'public V5 products linked',len(rows))


def main():
    import sys
    if sys.argv[1:]==["--nutrition-categories"]:
        sync_nutrition_categories(fetch())
        return
    if sys.argv[1:] in (["--nutrition-pk"],["--nutrition-sulfates"],["--nutrition-valagro-npk"],["--nutrition-valagro-micro"],["--nutrition-icl-kemira"],["--nutrition-valagro-bio"],["--nutrition-remaining"]):
        sync_nutrition_pk(fetch(),sys.argv[1:]==["--nutrition-sulfates"],sys.argv[1:]==["--nutrition-valagro-npk"],sys.argv[1:]==["--nutrition-valagro-micro"],sys.argv[1:]==["--nutrition-icl-kemira"],sys.argv[1:]==["--nutrition-valagro-bio"],sys.argv[1:]==["--nutrition-remaining"])
        return
    if sys.argv[1:]:
        raise SystemExit("Unsupported arguments")
    data=fetch()
    products={p.get('product_id'):p for p in data.get('products') or []}
    report=[]
    for pid,slug in ROUTES.items():
        p=products.get(pid)
        if not p:raise RuntimeError(f'missing V5 product: {pid}')
        path=ROOT/'products'/slug/'index.html'
        text=path.read_text(encoding='utf-8')
        title=title_for(p);desc=desc_for(p);url=f'{SITE}/products/{slug}/';images=product_images(p)
        text=re.sub(r'<title>.*?</title>',f'<title>{html.escape(title)}</title>',text,count=1,flags=re.I|re.S)
        text=replace_meta(text,'description',desc)
        text=replace_meta(text,'og:title',title,'property')
        text=replace_meta(text,'og:description',desc,'property')
        text=replace_meta(text,'og:url',url,'property')
        if images:text=replace_meta(text,'og:image',images[0],'property')
        text=replace_meta(text,'twitter:title',title)
        text=replace_meta(text,'twitter:description',desc)
        if images:text=replace_meta(text,'twitter:image',images[0])
        text=patch_product_schema(text,p,url,desc,images)
        text=patch_static_fallback(text,p,desc,images)
        path.write_text(text,encoding='utf-8')
        report.append({'id':pid,'slug':slug,'title_len':len(title),'description_len':len(desc),
                       'images':len(images),'active_skus':len(active_skus(p)),
                       'has_aggregate_offer':bool(aggregate_offer(p,url))})
    print(json.dumps({'status':'PASS','products':report},ensure_ascii=False,indent=2))

if __name__=='__main__':
    main()
