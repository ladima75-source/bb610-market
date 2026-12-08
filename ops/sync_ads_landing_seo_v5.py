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

def sync_nutrition_pk(data):
    # Existing product-family and exact SKU pages are projections of V5.
    # Update only metadata; never regenerate unrelated pages or commerce.
    from build_ai_sku_pages import route, sku_group_id, is_saleable
    products={p['product_id']:p for p in data['products']}
    targets={'haifa-mkp-0-52-34':'haifa-mkp-0-52-34',
             'pekacid-npk-0-60-20':'pekacid-0-60-20'}
    planned=[]
    for pid,slug in targets.items():
        p=products[pid]
        core=plain(p.get('seo_title'))
        desc=plain(p.get('seo_description'))
        if not core or not desc:
            raise RuntimeError('Missing canonical V5 SEO metadata: '+pid)
        routes=[(slug,'')]+[(route(p,s).strip('/').split('/')[-1],sku_label(s))
                            for s in p['skus'] if is_saleable(s)]
        for page_slug,pkg in routes:
            path=ROOT/'products'/page_slug/'index.html'
            body=path.read_text(encoding='utf-8')
            url=f'{SITE}/products/{page_slug}/'
            if f'<link rel="canonical" href="{url}"' not in body:
                raise RuntimeError('Unexpected canonical: '+page_slug)
            title=f'{core} {pkg} | BB610 Market' if pkg else f'{core} | BB610 Market'
            description=desc
            if pkg:
                description=desc.replace(':',f', {pkg}:',1)
                description=description.replace('?????????, ???? ?? ????????.','???? ?? ????????.')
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
            planned.append((path,body,title,description))
    if len(planned)!=8 or len({x[2] for x in planned})!=8 or len({x[3] for x in planned})!=8:
        raise RuntimeError('Unexpected scope or duplicate metadata')
    for path,body,title,description in planned:
        path.write_text(body,encoding='utf-8')
        print(path.relative_to(ROOT),len(title),len(description))
    print('PK SEO: PASS, 2 existing family pages + 6 existing SKU pages')


def main():
    import sys
    if sys.argv[1:]==["--nutrition-pk"]:
        sync_nutrition_pk(fetch())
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
