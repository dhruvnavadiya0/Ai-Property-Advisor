import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, BedDouble, Check, CircleHelp, MapPin, Maximize2, TrainFront, Car, Dumbbell, Trees, ShieldCheck, Waves, Building2, Zap, DoorOpen, Fence } from 'lucide-react';
import { Navbar } from '@/components/ui/Navbar';
import { PropertyDetailActions } from '@/components/properties/PropertyDetailActions';
import { propertyPhotos } from '@/components/properties/PropertyIllustration';
import { PhotoGallery } from '@/components/properties/PhotoGallery';
import { Calculator, ShareTools, VisitPlanner } from '@/components/properties/PropertyTools';
import { getCurrentConversation } from '@/lib/domain/conversations';
import { getListingById, searchListings } from '@/lib/domain/search';
import { NEAR_STATION_THRESHOLD_M, type Preferences, type SupportedAmenity } from '@/lib/domain/preferences';
import { getActiveSessionFromCookie } from '@/lib/session/session';
import { formatAmenityLabel, formatPaiseClient } from '@/lib/utils/format';
import { compareHomes, pricePerFoot, rupees } from '@/lib/utils/property';
import './details.css';

export const dynamic = 'force-dynamic';

const facilities: Record<SupportedAmenity, [typeof Car, string]> = {
  parking: [Car, 'Check the assigned parking space and any separate charge.'],
  lift: [DoorOpen, 'Check lift access from the parking level and the backup supply.'],
  balcony: [Fence, 'Measure balcony depth and check privacy from nearby windows.'],
  gym: [Dumbbell, 'Ask about gym hours and membership costs.'],
  security: [ShieldCheck, 'Ask how visitors and deliveries enter the building.'],
  garden: [Trees, 'Check garden access and opening hours.'],
  pool: [Waves, 'Ask when the pool is open and who can use it.'],
  clubhouse: [Building2, 'Confirm clubhouse booking rules and fees.'],
  power_backup: [Zap, 'Check which rooms and appliances have backup power.'],
};

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [home, session] = await Promise.all([getListingById(id), getActiveSessionFromCookie()]);
  if (!home) notFound();

  const [conv, inventory] = await Promise.all([
    session ? getCurrentConversation(session.sessionId) : null,
    searchListings({ area: home.area as Preferences['area'], bhk: home.bhk,
      propertyType: home.property_type }, { limit: 1000 }).catch(error => {
        console.error('Comparable listings unavailable', error);
        return null;
      }),
  ]);
  const prefs = conv?.preferences ?? {};
  const { count, median, closest } = compareHomes(home, inventory ?? []);
  const type = formatAmenityLabel(home.property_type);
  const price = home.price_paise / 100;
  const rate = pricePerFoot(home);
  const distance = home.distance_to_station_m;
  const delta = median ? (rate / median - 1) * 100 : 0;
  const location = home.locality + ', ' + home.area;
  const photos = propertyPhotos({ id, title: home.title, propertyType: home.property_type, imageUrl: home.image_url });

  const matches: [boolean, string][] = [];
  if (prefs.area) matches.push([home.area === prefs.area, prefs.area]);
  if (prefs.bhk) matches.push([home.bhk === prefs.bhk, prefs.bhk + ' BHK']);
  if (prefs.propertyType) matches.push([home.property_type === prefs.propertyType, formatAmenityLabel(prefs.propertyType)]);
  if (prefs.budgetMaxInr) {
    const gap = prefs.budgetMaxInr - price;
    matches.push([gap >= 0, gap === 0 ? 'At your budget limit' :
      rupees(Math.abs(gap)) + (gap > 0 ? ' below' : ' above') + ' your budget limit']);
  }
  if (prefs.budgetMinInr) matches.push([price >= prefs.budgetMinInr, 'Minimum ' + rupees(prefs.budgetMinInr)]);
  if (prefs.nearStation) matches.push([distance !== null && distance <= NEAR_STATION_THRESHOLD_M, 'Within 1 km of a station']);
  for (const item of new Set([...(prefs.requiredAmenities ?? []), ...(prefs.preferredAmenities ?? [])])) {
    matches.push([home.amenities.includes(item), formatAmenityLabel(item)]);
  }
  const questions = [
    'Confirm the floor, facing direction, bathroom count and furnishing.',
    'Check the floor plan against the listed ' + home.carpet_sqft + ' sq ft of carpet area.',
    'Test water pressure, natural light, ventilation and street noise.',
    'Ask for an itemised quote including maintenance, deposits and one-time charges.',
    'Confirm the handover date and ask which documents are available to review.',
    'Check the actual route to the station during your usual travel hours.',
    ...home.amenities.flatMap(a => {
      const detail = facilities[a as SupportedAmenity];
      return detail ? [detail[1]] : [];
    }),
  ];

  return <>
    <Navbar/>
    <main className="property-page container-width">
      <div className="detail-tools">
        <Link href="/"><ArrowLeft size={16}/>Back to all listings</Link>
        <ShareTools/>
      </div>
      <div className="detail-layout">
        <div className="min-w-0">
          <PhotoGallery photos={photos} title={home.title}/>
          <p className="fine">Illustrative photos for a fictional Oakline Realty listing. Rooms and finishes may differ.</p>
        </div>
        <aside className="sheet purchase">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="eyebrow">For sale · {type}</span>
            <span className="availability">{home.available ? 'Available' : 'Unavailable'}</span>
          </div>
          <h1>{home.title}</h1>
          <p className="flex gap-1.5 items-start"><MapPin size={16} className="mt-0.5 shrink-0"/>{location}</p>
          <div className="price-line">
            <strong>{formatPaiseClient(home.price_paise)}</strong>
            <span>{rupees(rate)} / sq ft</span>
          </div>
          <dl>
            <div><dt><BedDouble/>Configuration</dt><dd>{home.bhk} BHK</dd></div>
            <div><dt><Maximize2/>Carpet area</dt><dd>{home.carpet_sqft.toLocaleString('en-IN')} sq ft</dd></div>
            <div><dt><TrainFront/>Railway station</dt><dd>{distance === null ? 'Unlisted' : distance.toLocaleString('en-IN') + ' m'}</dd></div>
          </dl>
          <PropertyDetailActions listing={home} conversationId={conv?.conversationId ?? null}/>
          <a className="loan-link" href="#finance">Calculate monthly EMI <ArrowUpRight size={15}/></a>
        </aside>
        <div className="readout min-w-0">
          <nav aria-label="Property sections">
            {['Overview','Compare','Finance','Visit'].map(label => <a key={label} href={'#'+label.toLowerCase()}>{label}</a>)}
          </nav>
          <section className="sheet" id="overview">
            <h2>About this home</h2>
            <p>{home.description}</p>
            <dl className="facts">
              <div><dt>Property type</dt><dd>{type}</dd></div>
              <div><dt>Sale price</dt><dd>{rupees(price)}</dd></div>
              <div><dt>Carpet area</dt><dd>{home.carpet_sqft} sq ft · {(home.carpet_sqft * 0.09290304).toFixed(1)} m²</dd></div>
              <div><dt>Area</dt><dd>{home.area}</dd></div>
            </dl>
            {matches.length > 0 && <>
              <h3>Your search preferences</h3>
              <div className="features">{matches.map(([ok,label]) =>
                <span key={label} className={ok ? 'met' : 'review'}>
                  {ok ? <Check/> : <CircleHelp/>}{ok ? label : 'Review · ' + label}
                </span>)}</div>
            </>}
            <h3>Listed amenities</h3>
            <div className="features">
              {!home.amenities.length && <p>No amenities specified.</p>}
              {home.amenities.map(a => {
                const Icon = facilities[a as SupportedAmenity]?.[0] ?? Check;
                return <span key={a}><Icon/>{formatAmenityLabel(a)}</span>;
              })}
            </div>
            <h3>Location &amp; connectivity</h3>
            <div className="location-block">
              <div><b>{location}</b>
                <p>{distance === null ? 'Station distance is not listed.' :
                  `Station distance of ${distance.toLocaleString('en-IN')} m. Roughly ${Math.ceil(distance / 80)} minutes on foot at 80 m/min, assuming a walkable route.`}</p>
              </div>
              <a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location + ', Maharashtra, India')} target="_blank" rel="noopener noreferrer">View locality <ArrowUpRight size={16}/></a>
            </div>
            <p className="fine">The map shows the locality. Exact building coordinates and walking routes are unavailable.</p>
          </section>
          <section className="sheet" id="compare">
            <h2>Compare similar homes</h2>
            {median ? <>
              <p>Compared with {count} other available {home.bhk} BHK {home.property_type}{count === 1 ? '' : 's'} in {home.area}, this home is <b>{Math.abs(delta) < .05 ? 'at the median' : Math.abs(delta).toFixed(1) + '% ' + (delta < 0 ? 'below' : 'above') + ' the median'}</b> per sq ft of carpet area.</p>
              <div className="benchmark">
                <div>This home<strong>{rupees(rate)} / sq ft</strong></div>
                <div>Demo median<strong>{rupees(median)} / sq ft</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table>
                  <caption>Closest matches by price and carpet area</caption>
                  <thead><tr><th>Home</th><th>Price</th><th>Carpet</th><th>Per sq ft</th><th>Station</th></tr></thead>
                  <tbody>{[home,...closest].map(item => <tr key={item.id}>
                    <th scope="row">{item.id === id ? home.title : <Link href={'/properties/'+item.id}>{item.title} <ArrowUpRight size={14}/></Link>}</th>
                    <td>{formatPaiseClient(item.price_paise)}</td>
                    <td>{item.carpet_sqft} sq ft</td>
                    <td>{rupees(pricePerFoot(item))}</td>
                    <td>{item.distance_to_station_m === null ? 'Unlisted' : item.distance_to_station_m + ' m'}</td>
                  </tr>)}</tbody>
                </table>
              </div>
              <p className="fine">Based on fictional asking prices in this demo. Actual market values may differ.</p>
            </> : <p>{inventory ? 'No other available homes share this area, property type and bedroom count.' : 'Comparison data is temporarily unavailable.'}</p>}
          </section>
          <Calculator key={id} price={price}/>
          <VisitPlanner key={'visit-'+id} id={id} questions={questions}/>
        </div>
      </div>
    </main>
  </>;
}
